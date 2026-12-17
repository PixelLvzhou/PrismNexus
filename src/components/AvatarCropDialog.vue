<template>
  <div v-if="visible" class="crop-overlay">
    <div class="crop-dialog">
      <div class="crop-header">
        <span class="crop-title">调整头像</span>
        <span class="crop-hint">拖动图片调整位置，滚轮或双指缩放</span>
      </div>

      <div
        ref="frameRef"
        class="crop-frame"
        :class="{ 'is-dragging': isDragging }"
        :style="{ width: `${frameSize}px`, height: `${frameSize}px` }"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
      >
        <img
          v-if="source"
          class="crop-image"
          :src="source"
          :style="imageStyle"
          alt="待裁剪头像"
          draggable="false"
        />
        <div class="crop-grid"></div>
        <div v-if="!ready" class="crop-loading">加载中...</div>
      </div>

      <div class="crop-controls">
        <div class="crop-preview">
          <img
            v-if="source"
            :src="source"
            :style="previewImageStyle"
            alt="头像预览"
            draggable="false"
          />
        </div>
        <div class="zoom-control">
          <button class="zoom-btn" type="button" aria-label="缩小" @click="zoomAtCenter(1 / 1.15)">−</button>
          <input
            class="zoom-slider"
            type="range"
            min="1"
            :max="MAX_ZOOM"
            step="0.01"
            :value="zoom"
            aria-label="缩放比例"
            @input="handleSliderInput"
          />
          <button class="zoom-btn" type="button" aria-label="放大" @click="zoomAtCenter(1.15)">+</button>
        </div>
      </div>

      <div class="crop-actions">
        <button class="crop-btn cancel" type="button" @click="handleCancel">取消</button>
        <button class="crop-btn confirm" type="button" :disabled="!ready" @click="handleConfirm">确认</button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
// 裁剪参数：坐标为原图像素坐标系，裁剪框固定为正方形
export interface AvatarCropParams {
  x: number;
  y: number;
  size: number;
  source_width: number;
  source_height: number;
  output_size: number;
}
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useTheme } from '@/composables/useTheme';
import { soundManager } from '@/utils/soundManager';

interface Props {
  visible: boolean;
  source: string | null;
}

interface Point {
  x: number;
  y: number;
}

const props = defineProps<Props>();
const { themeColors } = useTheme();

const emit = defineEmits<{
  (e: 'confirm', payload: { dataUrl: string; crop: AvatarCropParams }): void;
  (e: 'cancel'): void;
}>();

// 裁剪框最长边（px），最终头像输出尺寸（px），最大放大倍数
const FRAME_MAX = 320;
const OUTPUT_SIZE = 512;
const PREVIEW_SIZE = 56;
const MAX_ZOOM = 4;

const frameRef = ref<HTMLDivElement | null>(null);
const frameSize = ref(FRAME_MAX);
const ready = ref(false);
const isDragging = ref(false);

const imgW = ref(0);
const imgH = ref(0);
// scale：显示像素 / 原图像素；tx、ty：图片中心相对裁剪框中心的偏移
const scale = ref(1);
const tx = ref(0);
const ty = ref(0);

let loadedImage: HTMLImageElement | null = null;
let pointers = new Map<number, Point>();
let dragStart: { point: Point; tx: number; ty: number } | null = null;
let pinchStart: { dist: number; mid: Point; scale: number; tx: number; ty: number } | null = null;

// 裁剪框恰好覆盖整张图片时的缩放比例
const coverScale = computed(() => {
  if (!imgW.value || !imgH.value) return 1;
  return frameSize.value / Math.min(imgW.value, imgH.value);
});
const maxScale = computed(() => coverScale.value * MAX_ZOOM);
const zoom = computed(() => (coverScale.value ? scale.value / coverScale.value : 1));

const imageStyle = computed(() => {
  const width = imgW.value * scale.value;
  const height = imgH.value * scale.value;
  return {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate3d(${(frameSize.value - width) / 2 + tx.value}px, ${(frameSize.value - height) / 2 + ty.value}px, 0)`
  };
});

const previewImageStyle = computed(() => {
  const factor = PREVIEW_SIZE / frameSize.value;
  const width = imgW.value * scale.value * factor;
  const height = imgH.value * scale.value * factor;
  return {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate3d(${(PREVIEW_SIZE - width) / 2 + tx.value * factor}px, ${(PREVIEW_SIZE - height) / 2 + ty.value * factor}px, 0)`
  };
});

// 图片始终铺满裁剪框，不允许露出空白
const clampOffset = () => {
  const maxX = Math.max(0, (imgW.value * scale.value - frameSize.value) / 2);
  const maxY = Math.max(0, (imgH.value * scale.value - frameSize.value) / 2);
  tx.value = Math.min(maxX, Math.max(-maxX, tx.value));
  ty.value = Math.min(maxY, Math.max(-maxY, ty.value));
};

const clampScale = (value: number) =>
  Math.min(maxScale.value, Math.max(coverScale.value, value));

// 以裁剪框内的指定锚点为中心缩放，保证锚点处的图像内容不位移
const applyZoom = (nextScale: number, anchor: Point) => {
  const clamped = clampScale(nextScale);
  if (clamped === scale.value) return;
  const ratio = clamped / scale.value;
  const center = frameSize.value / 2;
  tx.value = (anchor.x - center) * (1 - ratio) + tx.value * ratio;
  ty.value = (anchor.y - center) * (1 - ratio) + ty.value * ratio;
  scale.value = clamped;
  clampOffset();
};

const zoomAtCenter = (factor: number) => {
  applyZoom(scale.value * factor, { x: frameSize.value / 2, y: frameSize.value / 2 });
};

const handleSliderInput = (event: Event) => {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  applyZoom(coverScale.value * value, { x: frameSize.value / 2, y: frameSize.value / 2 });
};

const updateFrameSize = () => {
  const byWidth = window.innerWidth - 96;
  const byHeight = window.innerHeight - 300;
  frameSize.value = Math.max(160, Math.floor(Math.min(FRAME_MAX, byWidth, byHeight)));
};

const resetTransform = () => {
  scale.value = coverScale.value;
  tx.value = 0;
  ty.value = 0;
  clampOffset();
};

const getLocalPoint = (event: PointerEvent | WheelEvent): Point => {
  const rect = frameRef.value?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
};

const handleWheel = (event: WheelEvent) => {
  if (!ready.value) return;
  event.preventDefault();
  applyZoom(scale.value * Math.exp(-event.deltaY * 0.0015), getLocalPoint(event));
};

// 读取当前两个触点，用于双指缩放
const readTwoPointers = (): { first: Point; second: Point } | null => {
  const values = Array.from(pointers.values());
  const first = values[0];
  const second = values[1];
  return first && second ? { first, second } : null;
};

const handlePointerDown = (event: PointerEvent) => {
  if (!ready.value) return;
  const frame = frameRef.value;
  if (!frame) return;
  frame.setPointerCapture?.(event.pointerId);
  pointers.set(event.pointerId, getLocalPoint(event));

  if (pointers.size === 1) {
    isDragging.value = true;
    dragStart = {
      point: getLocalPoint(event),
      tx: tx.value,
      ty: ty.value
    };
    pinchStart = null;
    return;
  }

  const pair = readTwoPointers();
  if (pair && pointers.size === 2) {
    const { first, second } = pair;
    pinchStart = {
      dist: Math.hypot(second.x - first.x, second.y - first.y),
      mid: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      scale: scale.value,
      tx: tx.value,
      ty: ty.value
    };
    dragStart = null;
  }
};

const handlePointerMove = (event: PointerEvent) => {
  if (!pointers.has(event.pointerId)) return;
  const point = getLocalPoint(event);
  pointers.set(event.pointerId, point);

  if (pointers.size === 1 && dragStart) {
    tx.value = dragStart.tx + (point.x - dragStart.point.x);
    ty.value = dragStart.ty + (point.y - dragStart.point.y);
    clampOffset();
    return;
  }

  const pair = readTwoPointers();
  if (pair && pinchStart) {
    const { first, second } = pair;
    const dist = Math.hypot(second.x - first.x, second.y - first.y);
    const mid = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    if (pinchStart.dist <= 0) return;

    const nextScale = clampScale(pinchStart.scale * (dist / pinchStart.dist));
    const ratio = nextScale / pinchStart.scale;
    const center = frameSize.value / 2;
    tx.value = (pinchStart.mid.x - center) * (1 - ratio) + pinchStart.tx * ratio + (mid.x - pinchStart.mid.x);
    ty.value = (pinchStart.mid.y - center) * (1 - ratio) + pinchStart.ty * ratio + (mid.y - pinchStart.mid.y);
    scale.value = nextScale;
    clampOffset();
  }
};

const handlePointerUp = (event: PointerEvent) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.delete(event.pointerId);

  const pair = readTwoPointers();
  if (pair) {
    const { first, second } = pair;
    pinchStart = {
      dist: Math.hypot(second.x - first.x, second.y - first.y),
      mid: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      scale: scale.value,
      tx: tx.value,
      ty: ty.value
    };
    dragStart = null;
    return;
  }

  pinchStart = null;
  const remaining = Array.from(pointers.values())[0];
  if (remaining) {
    dragStart = { point: remaining, tx: tx.value, ty: ty.value };
    return;
  }

  dragStart = null;
  isDragging.value = false;
};

const handleResize = () => {
  if (!ready.value) return;
  updateFrameSize();
  clampOffset();
};

const loadSource = async () => {
  ready.value = false;
  loadedImage = null;
  imgW.value = 0;
  imgH.value = 0;

  const source = props.source;
  if (!source) return;

  const image = await new Promise<HTMLImageElement | null>((resolve) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => resolve(null);
    element.src = source;
  });

  if (!image) return;

  loadedImage = image;
  imgW.value = image.naturalWidth;
  imgH.value = image.naturalHeight;
  updateFrameSize();
  resetTransform();
  ready.value = true;
};

// 依据当前变换计算原图坐标系中的正方形裁剪区域
const computeCrop = (): AvatarCropParams => {
  const cropSide = frameSize.value / scale.value;
  const size = Math.min(Math.round(cropSide), imgW.value, imgH.value);
  const left = Math.round(imgW.value / 2 - cropSide / 2 - tx.value / scale.value);
  const top = Math.round(imgH.value / 2 - cropSide / 2 - ty.value / scale.value);

  return {
    x: Math.min(Math.max(left, 0), imgW.value - size),
    y: Math.min(Math.max(top, 0), imgH.value - size),
    size,
    source_width: imgW.value,
    source_height: imgH.value,
    output_size: OUTPUT_SIZE
  };
};

// 使用与后端一致的裁剪区域生成预览图
const renderPreview = (crop: AvatarCropParams): string => {
  const canvas = document.createElement('canvas');
  canvas.width = crop.output_size;
  canvas.height = crop.output_size;
  const ctx = canvas.getContext('2d');
  if (!ctx || !loadedImage) return props.source || '';

  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    loadedImage,
    crop.x,
    crop.y,
    crop.size,
    crop.size,
    0,
    0,
    crop.output_size,
    crop.output_size
  );
  return canvas.toDataURL('image/png');
};

const handleConfirm = () => {
  if (!ready.value) return;
  soundManager.playClickSound();
  const crop = computeCrop();
  emit('confirm', { dataUrl: renderPreview(crop), crop });
};

const handleCancel = () => {
  soundManager.playClickSound();
  emit('cancel');
};

watch(
  () => [props.visible, props.source] as const,
  async ([visible]) => {
    if (visible) {
      updateFrameSize();
      await loadSource();
      await nextTick();
      frameRef.value?.addEventListener('wheel', handleWheel, { passive: false });
      window.addEventListener('resize', handleResize);
      return;
    }

    frameRef.value?.removeEventListener('wheel', handleWheel);
    window.removeEventListener('resize', handleResize);
    pointers = new Map<number, Point>();
    dragStart = null;
    pinchStart = null;
    isDragging.value = false;
    ready.value = false;
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  frameRef.value?.removeEventListener('wheel', handleWheel);
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
.crop-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--theme-overlay);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 1000;
}

.crop-dialog {
  width: min(420px, 100%);
  background: var(--theme-surface-glass);
  border-top: 1px solid var(--theme-border);
  border-bottom: 1px solid var(--theme-border);
  box-shadow: var(--theme-shadow);
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.crop-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}

.crop-title {
  color: v-bind('themeColors.primaryText');
  font-family: 'Rajdhani', sans-serif;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 2px;
}

.crop-hint {
  color: var(--theme-text-muted);
  font-family: 'Rajdhani', sans-serif;
  font-size: 11px;
}

.crop-frame {
  position: relative;
  overflow: hidden;
  background: #000;
  border: 1px solid v-bind('themeColors.primary');
  cursor: grab;
  touch-action: none;
  user-select: none;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.45), 0 0 12px rgba(0, 0, 0, 0.35);
}

.crop-frame.is-dragging {
  cursor: grabbing;
}

.crop-image {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
  will-change: transform;
}

.crop-grid {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.28) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.28) 1px, transparent 1px);
  background-size: 33.334% 33.334%;
  background-position: -1px -1px;
}

.crop-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--theme-text-muted);
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
}

.crop-controls {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
}

.crop-preview {
  position: relative;
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: 50%;
  overflow: hidden;
  border: 1px solid v-bind('themeColors.primary');
  background: #000;
}

.crop-preview img {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  pointer-events: none;
  -webkit-user-drag: none;
  will-change: transform;
}

.zoom-control {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}

.zoom-btn {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--theme-border);
  color: var(--theme-text);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: border-color var(--theme-transition-fast, 180ms) ease, color var(--theme-transition-fast, 180ms) ease;
}

.zoom-btn:hover {
  border-color: v-bind('themeColors.primary');
  color: v-bind('themeColors.primaryText');
}

.zoom-slider {
  flex: 1;
  height: 2px;
  min-width: 0;
  accent-color: v-bind('themeColors.primary');
  cursor: pointer;
}

.crop-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  width: 100%;
}

.crop-btn {
  flex: 1;
  max-width: 160px;
  height: 42px;
  border: none;
  border-radius: 0;
  font-family: 'Rajdhani', sans-serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 6px;
  text-indent: 6px;
  cursor: pointer;
  transition: all var(--theme-transition-normal, 260ms) ease;
}

.crop-btn.cancel {
  background: var(--theme-surface-muted);
  color: var(--theme-secondary);
  box-shadow: inset 0 0 0 0.5px var(--theme-secondary), 0 3px 0 0 var(--theme-secondary);
}

.crop-btn.confirm {
  background: var(--theme-surface-muted);
  color: v-bind('themeColors.primaryText');
  box-shadow: inset 0 0 0 0.5px v-bind('themeColors.primary'), 0 3px 0 0 v-bind('themeColors.primary');
}

.crop-btn.cancel:hover:not(:disabled) {
  background: var(--theme-secondary);
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
}

.crop-btn.confirm:hover:not(:disabled) {
  background: v-bind('themeColors.primary');
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
}

.crop-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .crop-dialog {
    padding: 16px 12px;
    gap: 12px;
  }

  .crop-btn {
    letter-spacing: 4px;
    text-indent: 4px;
  }
}
</style>
