<template>
  <div ref="wrapper" class="pdf-page-canvas">
    <canvas ref="canvasEl"></canvas>
    <div v-if="!rendered" class="page-skeleton">
      <span class="skeleton-label">{{ pageNumber }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

const props = defineProps<{
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
}>();

const wrapper = ref<HTMLDivElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
const rendered = ref(false);

let observer: IntersectionObserver | null = null;
let renderTask: RenderTask | null = null;
let renderToken = 0;
let visible = false;

const cancelRender = () => {
  if (renderTask) {
    try {
      renderTask.cancel();
    } catch {
      // 忽略取消失败
    }
    renderTask = null;
  }
};

const render = async () => {
  if (!visible || !canvasEl.value) return;

  const token = ++renderToken;
  cancelRender();
  rendered.value = false;

  try {
    const page = await props.pdfDoc.getPage(props.pageNumber);
    if (token !== renderToken) return;

    const viewport = page.getViewport({ scale: props.scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = canvasEl.value;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;

    canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr));

    renderTask = page.render({
      canvasContext: context,
      viewport,
      transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
    });

    await renderTask.promise;
    if (token === renderToken) {
      rendered.value = true;
    }
  } catch (error: any) {
    if (error?.name !== 'RenderingCancelledException') {
      console.error('[PdfPageCanvas] 渲染失败', props.pageNumber, error);
    }
  } finally {
    renderTask = null;
  }
};

watch(
  () => [props.pageNumber, props.scale, props.pdfDoc] as const,
  () => {
    void render();
  }
);

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    visible = true;
    void render();
    return;
  }

  // 只渲染进入视口附近的页面，避免大文档一次性渲染导致卡死
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible = true;
          void render();
        } else {
          visible = false;
          cancelRender();
        }
      }
    },
    { rootMargin: '800px 0px', threshold: 0 }
  );

  if (wrapper.value) observer.observe(wrapper.value);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  renderToken += 1;
  cancelRender();
});
</script>

<style scoped>
.pdf-page-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  background: #ffffff;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.page-skeleton {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: linear-gradient(110deg, #f3f6f4 8%, #e8eeea 18%, #f3f6f4 33%);
  background-size: 220% 100%;
  animation: shimmer 1.6s linear infinite;
}

.skeleton-label {
  font-family: 'Rajdhani', sans-serif;
  font-size: 13px;
  letter-spacing: 1px;
  color: #9aa8a0;
}

@keyframes shimmer {
  0% {
    background-position: 120% 0;
  }
  100% {
    background-position: -20% 0;
  }
}
</style>
