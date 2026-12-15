import { handleAuthFailure } from '@/utils/request';

/**
 * PDF 服务（Python + PyMuPDF）接口封装。
 * 走 Vite 代理 /pdf-api → http://127.0.0.1:8000
 */
const PDF_API_BASE = '/pdf-api/api/pdf';

export interface PdfPageInfo {
  index: number;
  width: number;
  height: number;
  rotation: number;
}

export interface PdfDocInfo {
  docId: string;
  filename: string;
  version: number;
  pageCount: number;
  pages: PdfPageInfo[];
  metadata: Record<string, string>;
  bookmarkCount: number;
  hasForms: boolean;
  canUndo: boolean;
  canRedo: boolean;
  notes: string[];
  sizeBytes: number;
  expiresIn: number;
}

export interface SplitPart {
  docId: string;
  filename: string;
  pageCount: number;
  range: string;
}

/** 标注类型：与后端 annotations.py 的 ANNOT_TYPES 一一对应 */
export type AnnotationKind =
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'ink'
  | 'text'
  | 'image';

/**
 * 一条标注。
 * rect / points 都是「规范页面坐标」：CropBox 左上角为原点、y 向下、单位 pt、不含页面旋转。
 * 前端通过 PDF.js viewport 换算，后端 PyMuPDF 的 page 坐标与之等价。
 */
export interface PdfAnnotation {
  id: string;
  type: AnnotationKind;
  page: number;
  rect?: [number, number, number, number];
  points?: [number, number][];
  color: string;
  strokeWidth: number;
  opacity: number;
  text?: string;
  fontSize?: number;
  imageId?: string;
  createdAt: number;
}

export interface AnnotationImageInfo {
  imageId: string;
  width: number;
  height: number;
}

export interface ExportStats {
  rendered: number;
  skipped: number;
  flatten: boolean;
  notes: string[];
}

// ------------------------------------------------------------ 元素层

/** 页面上的一个可选元素（规范页面坐标） */
export interface PageElementText {
  kind: 'text';
  text: string;
  rect: [number, number, number, number];
  font: string;
  fontSize: number;
  color: string;
  subset: boolean;
  origin: [number, number];
  /** 原行宽，改写超出时按它折行 */
  width: number;
  /** 行高（优先取与下一行的实际间距） */
  lineHeight: number;
}

export interface PageElementImage {
  kind: 'image';
  xref: number;
  rect: [number, number, number, number];
  width: number;
  height: number;
}

/** 页面上的矢量色块（简历灰底条、卡片底、分隔块等） */
export interface PageElementShape {
  kind: 'shape';
  rect: [number, number, number, number];
  fill: string;
  stroke: string;
  filled: boolean;
  strokeWidth: number;
}

export type PageElement = PageElementText | PageElementImage | PageElementShape;

export interface PageElementsResult {
  page: number;
  rotation: number;
  cropBox: number[];
  elements: PageElement[];
  textCount: number;
  imageCount: number;
  shapeCount?: number;
}

export interface ElementEditResult {
  mode?: 'inplace' | 'mask';
  notes: string[];
  font?: string;
  fontSubset?: boolean;
  fontReused?: boolean;
  fontSize?: number;
  color?: string;
  family?: string;
  width?: number;
  height?: number;
  /** 实际排布的行数与行高 */
  lines?: number;
  lineHeight?: number;
  autoWrapped?: boolean;
}

export type EdgeMode = 'auto' | 'inplace' | 'mask';

export interface ElementTextPayload {
  page: number;
  rect: [number, number, number, number];
  text: string;
  fontSize?: number;
  color?: string;
  mode?: EdgeMode;
  fontFamily?: string;
  autoWrap?: boolean;
  lineHeight?: number;
  /** 文字倾斜角度（度），正数向右斜，0 为不倾斜 */
  skew?: number;
}

export class PdfApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'PdfApiError';
    this.status = status;
    this.code = code;
  }
}

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const readError = async (response: Response): Promise<PdfApiError> => {
  let message = `请求失败 (${response.status})`;
  let code: string | undefined;

  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') {
      message = data.detail;
    } else if (data?.detail && typeof data.detail === 'object') {
      message = data.detail.message || message;
      code = data.detail.code;
    } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      message = data.detail[0].msg;
    } else if (data?.message) {
      message = data.message;
    }
  } catch {
    // 响应不是 JSON，保留默认文案
  }

  if (response.status === 401) {
    handleAuthFailure(code === 'SESSION_EXPIRED' ? '登录状态已失效，请重新登录' : null);
  }

  return new PdfApiError(message, response.status, code);
};

const postJson = async <T = PdfDocInfo>(path: string, body: unknown): Promise<T> => {
  const response = await fetch(`${PDF_API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as T;
};

/** 上传并规范化 PDF，支持进度回调；加密文档返回 PASSWORD_REQUIRED */
export const uploadPdf = (
  file: File,
  password?: string,
  onProgress?: (percent: number) => void
): Promise<PdfDocInfo> => {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    if (password) form.append('password', password);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${PDF_API_BASE}/documents`);
    const token = localStorage.getItem('token');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let payload: any = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as PdfDocInfo);
        return;
      }

      if (xhr.status === 401) {
        handleAuthFailure(null);
      }

      const detail = payload?.detail;
      const message =
        (typeof detail === 'string' && detail) ||
        (detail && typeof detail === 'object' && detail.message) ||
        `上传失败 (${xhr.status})`;
      const code = detail && typeof detail === 'object' ? detail.code : undefined;
      reject(new PdfApiError(message, xhr.status, code));
    };

    xhr.onerror = () => reject(new PdfApiError('无法连接 PDF 服务，请确认 8000 端口已启动', 0, 'NETWORK_ERROR'));
    xhr.send(form);
  });
};

export const getPdfInfo = async (docId: string): Promise<PdfDocInfo> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}`, { headers: authHeaders() });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as PdfDocInfo;
};

/** 取当前版本的字节流（禁缓存），交给 PDF.js 渲染 */
export const fetchPdfBytes = async (docId: string): Promise<ArrayBuffer> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/file?v=${Date.now()}`, {
    headers: authHeaders(),
    cache: 'no-store',
  });
  if (!response.ok) throw await readError(response);
  return await response.arrayBuffer();
};

export const rotatePages = (docId: string, pages: number[], degrees: number) =>
  postJson(`/documents/${docId}/pages/rotate`, { pages, degrees });

export const deletePages = (docId: string, pages: number[]) =>
  postJson(`/documents/${docId}/pages/delete`, { pages });

export const movePage = (docId: string, fromPage: number, toPage: number) =>
  postJson(`/documents/${docId}/pages/move`, { fromPage, toPage });

export const undoChange = (docId: string) => postJson(`/documents/${docId}/undo`, {});

export const redoChange = (docId: string) => postJson(`/documents/${docId}/redo`, {});

export const splitPdf = (docId: string, ranges: string) =>
  postJson<{ parts: SplitPart[] }>(`/documents/${docId}/split`, { ranges });

export const mergePdf = async (
  docId: string,
  file: File,
  password?: string,
  onProgress?: (percent: number) => void
): Promise<PdfDocInfo> => {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    if (password) form.append('password', password);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${PDF_API_BASE}/documents/${docId}/merge`);
    const token = localStorage.getItem('token');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let payload: any = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as PdfDocInfo);
        return;
      }

      const detail = payload?.detail;
      const message =
        (typeof detail === 'string' && detail) ||
        (detail && typeof detail === 'object' && detail.message) ||
        `合并失败 (${xhr.status})`;
      const code = detail && typeof detail === 'object' ? detail.code : undefined;
      reject(new PdfApiError(message, xhr.status, code));
    };

    xhr.onerror = () => reject(new PdfApiError('无法连接 PDF 服务，请确认 8000 端口已启动', 0, 'NETWORK_ERROR'));
    xhr.send(form);
  });
};

export const deleteDocument = async (docId: string): Promise<void> => {  const response = await fetch(`${PDF_API_BASE}/documents/${docId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!response.ok) throw await readError(response);
};

/** 下载导出文件到本地 */
export const downloadPdf = async (docId: string, filename: string): Promise<void> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/download?name=${encodeURIComponent(filename)}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw await readError(response);

  const blob = await response.blob();
  saveBlob(blob, filename);
};

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

// ------------------------------------------------------------ 标注层

/** 读取标注层（页面操作后需要重新拉取，后端会重映射页码） */
export const getAnnotations = async (docId: string): Promise<PdfAnnotation[]> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/annotations`, { headers: authHeaders() });
  if (!response.ok) throw await readError(response);
  const data = await response.json();
  return Array.isArray(data?.annotations) ? (data.annotations as PdfAnnotation[]) : [];
};

/** 整表覆盖保存；后端会过滤越界与非法项，返回规范化后的结果 */
export const saveAnnotations = async (docId: string, annotations: PdfAnnotation[]): Promise<PdfAnnotation[]> => {
  const data = await putJson<{ annotations: PdfAnnotation[] }>(`/documents/${docId}/annotations`, { annotations });
  return Array.isArray(data?.annotations) ? data.annotations : [];
};

const putJson = async <T>(path: string, body: unknown): Promise<T> => {
  const response = await fetch(`${PDF_API_BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as T;
};

/** 上传标注图片（服务端统一转 PNG），返回图片标识与原始像素尺寸 */
export const uploadAnnotationImage = async (docId: string, file: File): Promise<AnnotationImageInfo> => {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/images`, {
    method: 'POST',
    body: form,
    headers: authHeaders(),
  });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as AnnotationImageInfo;
};

/** 拉取标注图片字节，用于画布内 <img> 展示（接口需要鉴权，不能直接作为 src） */
export const fetchAnnotationImage = async (docId: string, imageId: string): Promise<Blob> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/images/${imageId}`, { headers: authHeaders() });
  if (!response.ok) throw await readError(response);
  return await response.blob();
};

/** 导出：flatten=true 烧录进页面内容，false 生成可编辑的 PDF 注释对象 */
export const exportPdf = async (
  docId: string,
  flatten: boolean,
  annotations: PdfAnnotation[]
): Promise<{ blob: Blob; stats: ExportStats | null }> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ flatten, annotations }),
  });
  if (!response.ok) throw await readError(response);

  let stats: ExportStats | null = null;
  const raw = response.headers.get('X-Pdf-Export');
  if (raw) {
    try {
      stats = JSON.parse(decodeURIComponent(raw)) as ExportStats;
    } catch {
      stats = null;
    }
  }
  return { blob: await response.blob(), stats };
};

export const savePdfBlob = saveBlob;

// ------------------------------------------------------------ 元素编辑

export const getPageElements = async (docId: string, page: number): Promise<PageElementsResult> => {
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/pages/${page}/elements`, { headers: authHeaders() });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as PageElementsResult;
};

/** 改写文本块；后端会自动判定原地改写还是遮罩降级 */
export const editElementText = async (
  docId: string,
  payload: ElementTextPayload
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult }>(`/documents/${docId}/elements/text`, payload);
  return { info: data, edit: data.edit };
};

/** 新增真实文本内容（不是注释，可被其他工具选中） */
export const insertElementText = async (
  docId: string,
  payload: ElementTextPayload
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult }>(`/documents/${docId}/elements/textbox`, payload);
  return { info: data, edit: data.edit };
};

/** 删除一个或多个文本元素（擦除文字、保留底图）；shiftUp=true 时下方行自动上移收拢 */
export const deleteElementText = async (
  docId: string,
  page: number,
  rects: [number, number, number, number][],
  shiftUp = true
): Promise<{ info: PdfDocInfo; edit: ElementEditResult & { deleted?: number; shifted?: number } }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult & { deleted?: number; shifted?: number } }>(
    `/documents/${docId}/elements/text/delete`,
    { page, rects, shiftUp }
  );
  return { info: data, edit: data.edit };
};

/** 删除矢量色块：只移除被选框完全覆盖的图形，文字与图片不动 */
export const deleteElementShape = async (
  docId: string,
  page: number,
  rects: [number, number, number, number][]
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult }>(`/documents/${docId}/elements/shape/delete`, {
    page,
    rects,
  });
  return { info: data, edit: data.edit };
};

/** 修改色块填充色（在其下层重绘，不会盖住上面的文字） */
export const fillElementShape = async (
  docId: string,
  page: number,
  rect: [number, number, number, number],
  color: string
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult }>(`/documents/${docId}/elements/shape/fill`, {
    page,
    rect,
    color,
  });
  return { info: data, edit: data.edit };
};

export const deleteElementImage = async (  docId: string,
  page: number,
  xref: number
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const data = await postJson<PdfDocInfo & { edit: ElementEditResult }>(`/documents/${docId}/elements/image/delete`, { page, xref });
  return { info: data, edit: data.edit };
};

export const replaceElementImage = async (
  docId: string,
  page: number,
  xref: number,
  file: File
): Promise<{ info: PdfDocInfo; edit: ElementEditResult }> => {
  const form = new FormData();
  form.append('page', String(page));
  form.append('xref', String(xref));
  form.append('file', file);
  const response = await fetch(`${PDF_API_BASE}/documents/${docId}/elements/image/replace`, {
    method: 'POST',
    body: form,
    headers: authHeaders(),
  });
  if (!response.ok) throw await readError(response);
  const data = (await response.json()) as PdfDocInfo & { edit: ElementEditResult };
  return { info: data, edit: data.edit };
};
