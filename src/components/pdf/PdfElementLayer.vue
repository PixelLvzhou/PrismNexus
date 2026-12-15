<template>
  <div class="element-layer" :class="{ interactive, placing: tool === 'textbox' }">
    <svg
      v-if="matrix"
      class="element-svg"
      :viewBox="`0 0 ${displayWidth} ${displayHeight}`"
      preserveAspectRatio="none"
    >
      <g :transform="`matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`">
        <rect
          v-for="(element, index) in elements"
          v-show="showBoxes || selectedIndex === index || selectedIndices.includes(index)"
          :key="`${element.kind}-${index}-${element.kind === 'text' ? element.rect[0] : element.xref}`"
          :x="element.rect[0]"
          :y="element.rect[1]"
          :width="Math.max(1, element.rect[2] - element.rect[0])"
          :height="Math.max(1, element.rect[3] - element.rect[1])"
          class="element-box"
          :class="{ selected: selectedIndex === index, multi: selectedIndex !== index && selectedIndices.includes(index), image: element.kind === 'image', shape: element.kind === 'shape' }"
          vector-effect="non-scaling-stroke"
        />
        <rect
          v-if="pendingRect"
          :x="pendingRect[0]"
          :y="pendingRect[1]"
          :width="Math.max(2, pendingRect[2] - pendingRect[0])"
          :height="Math.max(2, pendingRect[3] - pendingRect[1])"
          class="element-pending"
          vector-effect="non-scaling-stroke"
        />
        <!-- 框选拖动中的选框（规范坐标，随页面矩阵一起变换） -->
        <rect
          v-if="dragRect"
          :x="dragRect[0]"
          :y="dragRect[1]"
          :width="dragRect[2] - dragRect[0]"
          :height="dragRect[3] - dragRect[1]"
          class="element-dragbox"
          vector-effect="non-scaling-stroke"
        />
      </g>
    </svg>

    <!-- 整页取点层：点击任意位置就近选中元素，或确定新文本框位置 -->
    <div
      v-if="interactive"
      ref="hitEl"
      class="hit-catcher"
      :class="{ placing: tool === 'textbox', boxing: tool === 'box' }"
      @mousedown.stop="handlePointer"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PageElement } from '@/api/pdf';
import { buildPageMatrix, displayToCanonical, type Affine } from '@/utils/pdfAnnot';

const props = withDefaults(
  defineProps<{
    pdfDoc: PDFDocumentProxy;
    pageNumber: number;
    displayWidth: number;
    displayHeight: number;
    scale: number;
    elements: PageElement[];
    selectedIndex: number | null;
    /** 框选命中的元素索引集合，用于多选高亮 */
    selectedIndices?: number[];
    showBoxes: boolean;
    interactive: boolean;
    tool: 'select' | 'textbox' | 'box';
    /** 新文本框将要写入的区域（规范坐标），用来给用户一个可见落点 */
    pendingRect?: [number, number, number, number] | null;
  }>(),
  { selectedIndices: () => [] }
);

const emit = defineEmits<{
  (event: 'select', index: number | null): void;
  (event: 'request-textbox', point: [number, number]): void;
  (event: 'box-select', indices: number[]): void;
}>();

/** 点击位置离元素多远仍算命中（pt）：行间空隙很窄，留一点容错更顺手 */
const PICK_TOLERANCE = 8;

const matrix = ref<Affine | null>(null);
const hitEl = ref<HTMLElement | null>(null);

const syncMatrix = async () => {
  try {
    matrix.value = await buildPageMatrix(props.pdfDoc, props.pageNumber);
  } catch {
    matrix.value = null;
  }
};

const toCanonicalPoint = (event: MouseEvent): [number, number] | null => {
  if (!matrix.value || !hitEl.value) return null;
  const host = hitEl.value.getBoundingClientRect();
  // 屏幕像素 → 展示坐标（pt）→ 规范坐标
  const x = (event.clientX - host.left) / props.scale;
  const y = (event.clientY - host.top) / props.scale;
  return displayToCanonical(matrix.value, x, y);
};

/** 就近命中：优先包含点击点的元素，其次允许 8pt 容差；同距离取面积更小的（文本行优于背景图） */
const pickElement = (point: [number, number]): number | null => {
  let best: number | null = null;
  let bestDistance = Infinity;
  let bestArea = Infinity;

  props.elements.forEach((element, index) => {
    const [x0, y0, x1, y1] = element.rect;
    const dx = Math.max(x0 - point[0], 0, point[0] - x1);
    const dy = Math.max(y0 - point[1], 0, point[1] - y1);
    const distance = Math.hypot(dx, dy);
    if (distance > PICK_TOLERANCE) return;
    const area = Math.max(1, (x1 - x0) * (y1 - y0));
    if (distance < bestDistance || (distance === bestDistance && area < bestArea)) {
      best = index;
      bestDistance = distance;
      bestArea = area;
    }
  });

  return best;
};

// ------------------------------------------------------------ 框选（多元素批量选择）

const dragRect = ref<[number, number, number, number] | null>(null);
let dragStart: [number, number] | null = null;
let dragCurrent: [number, number] | null = null;

const updateDragRect = () => {
  if (!dragStart || !dragCurrent) {
    dragRect.value = null;
    return;
  }
  dragRect.value = [
    Math.min(dragStart[0], dragCurrent[0]),
    Math.min(dragStart[1], dragCurrent[1]),
    Math.max(dragStart[0], dragCurrent[0]),
    Math.max(dragStart[1], dragCurrent[1]),
  ];
};

const handleBoxMove = (event: MouseEvent) => {
  const point = toCanonicalPoint(event);
  if (!point) return;
  dragCurrent = point;
  updateDragRect();
};

const stopBoxListeners = () => {
  window.removeEventListener('mousemove', handleBoxMove);
  window.removeEventListener('mouseup', handleBoxUp);
};

const handleBoxUp = () => {
  stopBoxListeners();
  const rect = dragRect.value;
  dragRect.value = null;
  dragStart = null;
  dragCurrent = null;
  // 小于 2pt 视为误触点击，不触发选择
  if (!rect || rect[2] - rect[0] < 2 || rect[3] - rect[1] < 2) return;

  const indices: number[] = [];
  props.elements.forEach((element, index) => {
    const [x0, y0, x1, y1] = element.rect;
    const overlapW = Math.min(x1, rect[2]) - Math.max(x0, rect[0]);
    const overlapH = Math.min(y1, rect[3]) - Math.max(y0, rect[1]);
    if (overlapW > 0 && overlapH > 0) indices.push(index);
  });
  emit('box-select', indices);
};

const startBoxSelect = (point: [number, number]) => {
  dragStart = point;
  dragCurrent = point;
  updateDragRect();
  window.addEventListener('mousemove', handleBoxMove);
  window.addEventListener('mouseup', handleBoxUp);
};

const handlePointer = (event: MouseEvent) => {
  if (!props.interactive) return;
  const point = toCanonicalPoint(event);
  if (!point) return;
  if (props.tool === 'textbox') {
    emit('request-textbox', point);
    return;
  }
  if (props.tool === 'box') {
    startBoxSelect(point);
    return;
  }
  emit('select', pickElement(point));
};

onBeforeUnmount(stopBoxListeners);

onMounted(() => {
  void syncMatrix();
});

watch(() => [props.pdfDoc, props.pageNumber], () => void syncMatrix());
</script>

<style scoped>
.element-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.element-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.element-box {
  fill: transparent;
  stroke: rgba(14, 166, 107, 0.55);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  pointer-events: none;
  transition: fill 0.15s ease, stroke 0.15s ease;
}

.element-layer:not(.interactive) .element-box {
  stroke: rgba(14, 166, 107, 0.22);
}

.element-box.image {
  stroke: rgba(0, 102, 255, 0.5);
}

.element-box.shape {
  stroke: rgba(214, 138, 20, 0.55);
}

.element-box.selected {
  fill: rgba(14, 166, 107, 0.12);
  stroke: var(--theme-primary);
  stroke-width: 1.6;
  stroke-dasharray: none;
}

.element-box.multi {
  fill: rgba(14, 166, 107, 0.1);
  stroke: var(--theme-primary);
  stroke-width: 1.4;
  stroke-dasharray: none;
}

.element-dragbox {
  fill: rgba(14, 166, 107, 0.08);
  stroke: var(--theme-primary);
  stroke-width: 1.2;
  stroke-dasharray: 5 3;
  pointer-events: none;
}

.element-pending {
  fill: rgba(14, 166, 107, 0.1);
  stroke: var(--theme-primary);
  stroke-width: 1.4;
  stroke-dasharray: 4 3;
  pointer-events: none;
}

.hit-catcher {
  position: absolute;
  inset: 0;
  cursor: pointer;
  pointer-events: all;
}

.hit-catcher.placing,
.hit-catcher.boxing {
  cursor: crosshair;
}
</style>
