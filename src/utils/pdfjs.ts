import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export type { PDFDocumentProxy } from 'pdfjs-dist';

/**
 * 用字节流加载 PDF，避免把鉴权信息塞进 URL。
 * 注意：PDF.js 会接管（detach）传入的 buffer，因此必须传副本。
 */
export const loadPdfDocument = async (bytes: ArrayBuffer) => {
  return pdfjsLib.getDocument({
    data: bytes.slice(0),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
};

export interface PageSize {
  width: number;
  height: number;
}

/** 读取每一页在 scale=1 时的尺寸（已包含页面旋转），用于占位与缩放计算 */
export const readPageSizes = async (doc: pdfjsLib.PDFDocumentProxy, onProgress?: (done: number, total: number) => void) => {
  const sizes: PageSize[] = [];
  const total = doc.numPages;
  const batch = 10;

  for (let start = 1; start <= total; start += batch) {
    const end = Math.min(start + batch - 1, total);
    const pages = await Promise.all(
      Array.from({ length: end - start + 1 }, (_, idx) => doc.getPage(start + idx))
    );
    for (const page of pages) {
      const viewport = page.getViewport({ scale: 1 });
      sizes.push({ width: viewport.width, height: viewport.height });
    }
    onProgress?.(end, total);
  }

  return sizes;
};
