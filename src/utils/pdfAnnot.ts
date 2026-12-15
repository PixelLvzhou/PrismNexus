import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { AnnotationKind, PdfAnnotation } from '@/api/pdf';

/** 工具：select 为选择/移动，其余与标注类型同名 */
export type AnnotTool = 'select' | AnnotationKind;

export type Point = [number, number];

/** 规范坐标 → 展示坐标的仿射矩阵（含页面旋转），单位 pt */
export interface Affine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/**
 * 规范坐标（CropBox 左上角、y 向下、不旋转）→ 展示坐标（含页面旋转）。
 * 用 PDF.js 自己的 viewport 推导，避免手写旋转公式与阅读器不一致。
 */
export const buildPageMatrix = async (pdfDoc: PDFDocumentProxy, pageNumber: number): Promise<Affine> => {
  const page = await pdfDoc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1, rotation: 0 });
  const shown = page.getViewport({ scale: 1 });
  const project = (x: number, y: number): [number, number] => {
    const pdfPoint = base.convertToPdfPoint(x, y);
    return shown.convertToViewportPoint(pdfPoint[0], pdfPoint[1]);
  };
  const origin = project(0, 0);
  const unitX = project(1, 0);
  const unitY = project(0, 1);
  return {
    a: unitX[0] - origin[0],
    b: unitX[1] - origin[1],
    c: unitY[0] - origin[0],
    d: unitY[1] - origin[1],
    e: origin[0],
    f: origin[1],
  };
};

/** 展示坐标（pt，未乘 scale）→ 规范坐标 */
export const displayToCanonical = (matrix: Affine, x: number, y: number): Point => {
  const inverse = new DOMMatrix([matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]).inverse();
  const point = inverse.transformPoint(new DOMPoint(x, y));
  return [point.x, point.y];
};

/** 规范坐标矩形 → 展示坐标下的轴对齐包围盒（旋转页也能正确落框） */
export const canonicalRectToDisplay = (
  matrix: Affine,
  rect: [number, number, number, number]
): { x: number; y: number; width: number; height: number } => {
  const [x0, y0, x1, y1] = rect;
  const corners: Point[] = [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ].map(([px, py]) => [matrix.a * px + matrix.c * py + matrix.e, matrix.b * px + matrix.d * py + matrix.f] as Point);
  const xs = corners.map((point) => point[0]);
  const ys = corners.map((point) => point[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(1, Math.max(...xs) - left), height: Math.max(1, Math.max(...ys) - top) };
};

/** 当前生效的样式（新建标注时写入） */
export interface AnnotStyle {
  color: string;
  strokeWidth: number;
  opacity: number;
  fontSize: number;
}

export const ANNOT_TOOLS: { key: AnnotTool; label: string }[] = [
  { key: 'select', label: '选择' },
  { key: 'highlight', label: '高亮' },
  { key: 'underline', label: '下划线' },
  { key: 'strikeout', label: '删除线' },
  { key: 'rect', label: '矩形' },
  { key: 'circle', label: '圆形' },
  { key: 'arrow', label: '箭头' },
  { key: 'line', label: '直线' },
  { key: 'ink', label: '自由线' },
  { key: 'text', label: '文字' },
  { key: 'image', label: '图片' },
];

/** 标注里可点选的类型，与后端一致 */
export const isAnnotKind = (value: string): value is AnnotationKind =>
  ['highlight', 'underline', 'strikeout', 'rect', 'circle', 'arrow', 'line', 'ink', 'text', 'image'].includes(value);

/** 生成一个前端临时 id（服务端会保留） */
export const newAnnotId = (): string => {
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID().replace(/-/g, '').slice(0, 24);
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
};

/** 取某页的标注 */
export const annotationsOfPage = (items: PdfAnnotation[], page: number): PdfAnnotation[] =>
  items.filter((item) => item.page === page);
