<template>
  <div ref="wrapper" class="annot-layer" :class="{ interactive, drawing: interactive && tool !== 'select' }">
    <div ref="host" class="annot-host"></div>

    <!-- 文字批注输入框：跟随点击位置浮出 -->
    <div v-if="textDraft" class="text-draft" :style="textDraft.style">
      <textarea
        ref="textInputEl"
        v-model="textDraft.value"
        rows="2"
        spellcheck="false"
        placeholder="输入批注文字 · Enter 确认 / Shift+Enter 换行 / Esc 取消"
        @keydown="onTextKeydown"
        @blur="onTextBlur"
      ></textarea>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Konva from 'konva';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { AnnotationKind, PdfAnnotation } from '@/api/pdf';
import { buildPageMatrix, type Affine, type AnnotStyle, type AnnotTool, type Point } from '@/utils/pdfAnnot';

const props = defineProps<{
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  displayWidth: number;
  displayHeight: number;
  scale: number;
  annotations: PdfAnnotation[];
  tool: AnnotTool;
  style: AnnotStyle;
  interactive: boolean;
  selectedId: string | null;
  imageUrls: Record<string, string>;
  /** 文字行（规范坐标），用于高亮/下划线/删除线的吸附 */
  snapLines?: { rect: [number, number, number, number] }[];
}>();

const emit = defineEmits<{
  (event: 'create', payload: Omit<PdfAnnotation, 'id' | 'createdAt'>): void;
  (event: 'update', id: string, patch: Partial<PdfAnnotation>): void;
  (event: 'select', id: string | null): void;
  (event: 'request-image', point: Point): void;
}>();

const wrapper = ref<HTMLDivElement | null>(null);
const host = ref<HTMLDivElement | null>(null);
const textInputEl = ref<HTMLTextAreaElement | null>(null);
const textDraft = ref<{ value: string; point: Point; token: number; style: Record<string, string> } | null>(null);
let draftToken = 0;

const TRANSFORMABLE = new Set(['rect', 'circle', 'highlight', 'underline', 'strikeout', 'text']);
const POINT_BASED = new Set(['line', 'arrow', 'ink']);

let stage: Konva.Stage | null = null;
let layer: Konva.Layer | null = null;
let group: Konva.Group | null = null;
let transformer: Konva.Transformer | null = null;
let preview: Konva.Shape | null = null;

const nodeMap = new Map<string, Konva.Shape>();
const imageCache = new Map<string, HTMLImageElement>();

const matrix = ref<Affine | null>(null);
let visible = false;
let drawing: { start: Point; points: Point[]; shape: Konva.Shape | null } | null = null;
let observer: IntersectionObserver | null = null;

const interactive = computed(() => props.interactive);

// ------------------------------------------------------------ 坐标换算

const displayScale = computed(() => Math.hypot(matrix.value?.a ?? 1, matrix.value?.b ?? 1) * props.scale);

const buildMatrix = async () => {
  matrix.value = await buildPageMatrix(props.pdfDoc, props.pageNumber);
};

/** Konva 只支持「平移 + 旋转 + 缩放」，正好覆盖 PDF 的 0/90/180/270 旋转 */
const applyTransform = () => {
  const m = matrix.value;
  if (!stage || !group || !m) return;
  stage.width(props.displayWidth * props.scale);
  stage.height(props.displayHeight * props.scale);
  group.position({ x: m.e * props.scale, y: m.f * props.scale });
  group.rotation((Math.atan2(m.b, m.a) * 180) / Math.PI);
  const size = displayScale.value;
  group.scale({ x: size, y: size });
  layer?.batchDraw();
};

/** 指针位置（stage 像素）→ 规范坐标 */
const toCanonical = (position: { x: number; y: number }): Point => {
  if (!group) return [position.x, position.y];
  const point = group.getAbsoluteTransform().copy().invert().point(position);
  return [point.x, point.y];
};

// ------------------------------------------------------------ 形状构建

const rectOf = (item: PdfAnnotation): [number, number, number, number] =>
  item.rect ?? [0, 0, 0, 0];

const buildNode = (item: PdfAnnotation): Konva.Shape | null => {
  const base = {
    id: item.id,
    listening: props.interactive && props.tool === 'select',
    draggable: props.interactive && props.tool === 'select',
  };
  const [x, y, w, h] = rectOf(item);

  switch (item.type) {
    case 'highlight':
      return new Konva.Rect({
        ...base,
        x,
        y,
        width: w,
        height: h,
        fill: item.color,
        opacity: Math.min(0.65, Math.max(0.08, item.opacity * 0.45)),
      });
    case 'underline':
      return new Konva.Line({
        ...base,
        points: [x, y + h, x + w, y + h],
        stroke: item.color,
        strokeWidth: Math.max(1, item.strokeWidth),
        opacity: item.opacity,
        hitStrokeWidth: 12,
      });
    case 'strikeout':
      return new Konva.Line({
        ...base,
        points: [x, y + h / 2, x + w, y + h / 2],
        stroke: item.color,
        strokeWidth: Math.max(1, item.strokeWidth),
        opacity: item.opacity,
        hitStrokeWidth: 12,
      });
    case 'rect':
      return new Konva.Rect({
        ...base,
        x,
        y,
        width: w,
        height: h,
        stroke: item.color,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity,
      });
    case 'circle':
      return new Konva.Ellipse({
        ...base,
        x: x + w / 2,
        y: y + h / 2,
        radiusX: Math.max(0.5, w / 2),
        radiusY: Math.max(0.5, h / 2),
        stroke: item.color,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity,
      });
    case 'line':
    case 'arrow': {
      const points = item.points ?? [[x, y], [x + w, y + h]];
      const flat = points.flat();
      if (item.type === 'arrow') {
        return new Konva.Arrow({
          ...base,
          points: flat,
          stroke: item.color,
          fill: item.color,
          strokeWidth: item.strokeWidth,
          opacity: item.opacity,
          pointerLength: Math.max(6, item.strokeWidth * 4),
          pointerWidth: Math.max(6, item.strokeWidth * 4),
          hitStrokeWidth: 14,
        });
      }
      return new Konva.Line({
        ...base,
        points: flat,
        stroke: item.color,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity,
        hitStrokeWidth: 14,
      });
    }
    case 'ink':
      return new Konva.Line({
        ...base,
        points: (item.points ?? []).flat(),
        stroke: item.color,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity,
        lineCap: 'round',
        lineJoin: 'round',
        tension: 0.2,
        hitStrokeWidth: 14,
      });
    case 'text':
      return new Konva.Text({
        ...base,
        x,
        y,
        width: Math.max(20, w),
        height: Math.max(10, h),
        text: item.text ?? '',
        fontSize: item.fontSize ?? 14,
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fill: item.color,
        opacity: item.opacity,
      });
    case 'image': {
      const url = item.imageId ? props.imageUrls[item.imageId] : undefined;
      const node = new Konva.Image({
        ...base,
        x,
        y,
        width: w,
        height: h,
        image: url ? imageCache.get(url) : undefined,
        stroke: url ? undefined : '#9aa8a0',
        dash: url ? undefined : [4, 3],
        strokeWidth: url ? 0 : 1,
      });
      if (url && !imageCache.has(url)) {
        const el = new Image();
        el.onload = () => {
          imageCache.set(url, el);
          node.image(el);
          layer?.batchDraw();
        };
        el.src = url;
      }
      return node;
    }
    default:
      return null;
  }
};

const attachBehavior = (node: Konva.Shape) => {
  if (!props.interactive || props.tool !== 'select') return;

  node.on('click tap', (event) => {
    event.cancelBubble = true;
    emit('select', node.id());
    attachTransformer(node);
  });

  node.on('dragend', () => {
    const item = props.annotations.find((entry) => entry.id === node.id());
    if (!item) return;
    if (POINT_BASED.has(item.type)) {
      const dx = node.x();
      const dy = node.y();
      const points = (item.points ?? []).map(([px, py]) => [px + dx, py + dy] as Point);
      node.position({ x: 0, y: 0 });
      emit('update', item.id, { points });
      return;
    }
    const [, , rw, rh] = rectOf(item);
    // 圆/椭圆节点的坐标是圆心，需要换算回矩形左上角
    const nextRect: [number, number, number, number] =
      item.type === 'circle' ? [node.x() - rw / 2, node.y() - rh / 2, rw, rh] : [node.x(), node.y(), rw, rh];
    emit('update', item.id, { rect: nextRect });
  });

  const item = props.annotations.find((entry) => entry.id === node.id());
  if (item && TRANSFORMABLE.has(item.type)) {
    node.on('transformend', () => {
      if (!group) return;
      const box = node.getClientRect({ relativeTo: group, skipStroke: true });
      node.scale({ x: 1, y: 1 });
      emit('update', item.id, {
        rect: [box.x, box.y, Math.max(2, box.width), Math.max(2, box.height)],
      });
    });
  }
};

const attachTransformer = (node: Konva.Shape) => {
  if (!transformer || !group) return;
  const item = props.annotations.find((entry) => entry.id === node.id());
  if (!item || !TRANSFORMABLE.has(item.type)) {
    transformer.nodes([]);
    layer?.batchDraw();
    return;
  }
  transformer.nodes([node]);
  transformer.moveToTop();
  layer?.batchDraw();
};

const rebuild = () => {
  if (!stage || !group || !layer) return;
  nodeMap.clear();
  group.destroyChildren();
  if (transformer) transformer.nodes([]);

  for (const item of props.annotations) {
    const node = buildNode(item);
    if (!node) continue;
    node.id(item.id);
    group.add(node);
    nodeMap.set(item.id, node);
    attachBehavior(node);
  }

  const selected = props.selectedId ? nodeMap.get(props.selectedId) : null;
  if (selected && props.interactive) attachTransformer(selected);

  layer.batchDraw();
};

/**
 * 高亮/下划线/删除线吸附到文字行：
 * 垂直方向取重叠最大的行，水平方向只保留与该行相交的部分，避免压到相邻列。
 */
const snapToTextLine = (target: [number, number, number, number]): [number, number, number, number] => {
  const lines = props.snapLines ?? [];
  if (!lines.length) return target;

  const [x0, y0, x1, y1] = target;
  let best: [number, number, number, number] | null = null;
  let bestOverlap = 0;

  for (const line of lines) {
    const [lx0, ly0, lx1, ly1] = line.rect;
    const vertical = Math.min(y1, ly1) - Math.max(y0, ly0);
    if (vertical <= 0) continue;
    const horizontal = Math.min(x1, lx1) - Math.max(x0, lx0);
    const score = vertical * Math.max(1, horizontal);
    if (score > bestOverlap) {
      bestOverlap = score;
      best = line.rect;
    }
  }

  if (!best) return target;
  const [lx0, ly0, lx1, ly1] = best;
  const nx0 = Math.max(lx0, Math.min(x0, lx1));
  const nx1 = Math.min(lx1, Math.max(x1, lx0));
  return [nx0, ly0, Math.max(nx1, nx0 + 2), ly1];
};

// ------------------------------------------------------------ 绘制手势

const previewShapeFor = (tool: AnnotTool): Konva.Shape | null => {
  const style = {
    stroke: props.style.color,
    strokeWidth: props.style.strokeWidth,
    opacity: props.style.opacity,
    listening: false,
  };
  switch (tool) {
    case 'highlight':
      return new Konva.Rect({ ...style, fill: props.style.color, opacity: 0.4, stroke: undefined, strokeWidth: 0 });
    case 'rect':
      return new Konva.Rect({ ...style, width: 1, height: 1 });
    case 'circle':
      return new Konva.Ellipse({ ...style, radiusX: 1, radiusY: 1 });
    case 'arrow':
      return new Konva.Arrow({ ...style, points: [0, 0, 1, 1], fill: props.style.color });
    case 'line':
    case 'ink':
      return new Konva.Line({ ...style, points: [0, 0], lineCap: 'round', lineJoin: 'round' });
    case 'underline':
    case 'strikeout':
      return new Konva.Line({ ...style, points: [0, 0, 1, 1] });
    default:
      return null;
  }
};

const onPointerDown = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
  if (!props.interactive || !stage || !group) return;
  const position = stage.getPointerPosition();
  if (!position) return;
  const point = toCanonical(position);

  if (props.tool === 'select') {
    // 只有点在空白处才取消选中，否则点中形状会立刻被清空选中而无法拖动
    if (event.target === stage) {
      emit('select', null);
      transformer?.nodes([]);
      layer?.batchDraw();
    }
    return;
  }
  if (props.tool === 'text') {
    // 阻止默认行为：否则浏览器会把焦点从刚打开的输入框上夺走，输入框会"闪一下就消失"
    event.evt?.preventDefault?.();
    openTextDraft(point, position);
    return;
  }
  if (props.tool === 'image') {
    emit('request-image', point);
    return;
  }

  const shape = previewShapeFor(props.tool);
  if (!shape) return;
  preview = shape;
  group.add(shape);
  drawing = { start: point, points: [point], shape };
  updatePreview(point);
};

const updatePreview = (point: Point) => {
  if (!drawing?.shape) return;
  const shape = drawing.shape;
  const [sx, sy] = drawing.start;
  const [cx, cy] = point;

  if (props.tool === 'ink') {
    drawing.points.push(point);
    (shape as Konva.Line).points(drawing.points.flat());
  } else if (props.tool === 'rect' || props.tool === 'highlight') {
    shape.position({ x: Math.min(sx, cx), y: Math.min(sy, cy) });
    shape.setAttrs({ width: Math.abs(cx - sx), height: Math.abs(cy - sy) });
  } else if (props.tool === 'circle') {
    const ellipse = shape as Konva.Ellipse;
    ellipse.position({ x: (sx + cx) / 2, y: (sy + cy) / 2 });
    ellipse.radiusX(Math.abs(cx - sx) / 2);
    ellipse.radiusY(Math.abs(cy - sy) / 2);
  } else if (props.tool === 'underline' || props.tool === 'strikeout') {
    const y = props.tool === 'underline' ? cy : (sy + cy) / 2;
    (shape as Konva.Line).points([sx, y, cx, y]);
  } else {
    (shape as Konva.Line).points([sx, sy, cx, cy]);
  }
  layer?.batchDraw();
};

const onPointerMove = () => {
  if (!drawing || !stage) return;
  const position = stage.getPointerPosition();
  if (!position) return;
  updatePreview(toCanonical(position));
};

const onPointerUp = () => {
  if (!drawing) return;
  const { start, points, shape } = drawing;
  drawing = null;
  preview = null;
  shape?.destroy();
  layer?.batchDraw();

  const page = props.pageNumber;
  const common = {
    page,
    color: props.style.color,
    strokeWidth: props.style.strokeWidth,
    opacity: props.style.opacity,
  };

  if (props.tool === 'ink') {
    if (points.length < 2) return;
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    emit('create', {
      ...common,
      type: 'ink',
      points,
      rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)],
    });
    return;
  }

  if (!stage) return;
  const position = stage.getPointerPosition();
  if (!position) return;
  const end = toCanonical(position);
  const [sx, sy] = start;
  const [ex, ey] = end;

  if (props.tool === 'line' || props.tool === 'arrow') {
    if (Math.hypot(ex - sx, ey - sy) < 3) return;
    emit('create', {
      ...common,
      type: props.tool,
      points: [start, end],
      rect: [Math.min(sx, ex), Math.min(sy, ey), Math.abs(ex - sx), Math.abs(ey - sy)],
    });
    return;
  }

  const width = Math.abs(ex - sx);
  const height = Math.abs(ey - sy);
  if (width < 2 && height < 2) return;
  const rect: [number, number, number, number] = [Math.min(sx, ex), Math.min(sy, ey), Math.max(2, width), Math.max(2, height)];

  const isMarkup = props.tool === 'underline' || props.tool === 'strikeout' || props.tool === 'highlight';
  if (isMarkup) {
    const snapped = snapToTextLine([rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]]);
    const markupRect: [number, number, number, number] = [
      snapped[0],
      snapped[1],
      Math.max(2, snapped[2] - snapped[0]),
      Math.max(2, snapped[3] - snapped[1]),
    ];
    emit('create', { ...common, type: props.tool as AnnotationKind, rect: markupRect });
    return;
  }

  emit('create', { ...common, type: props.tool as AnnotationKind, rect });
};

// ------------------------------------------------------------ 文字输入

const openTextDraft = (point: Point, position: { x: number; y: number }) => {
  // 已有输入框且有内容时先落下来，避免文字丢失
  const previous = textDraft.value;
  if (previous?.value.trim()) flushTextDraft(previous);
  draftToken += 1;
  const token = draftToken;
  const size = displayScale.value || 1;
  textDraft.value = {
    value: '',
    point,
    token,
    style: {
      left: `${position.x}px`,
      top: `${Math.max(0, position.y - 10)}px`,
      borderColor: props.style.color,
      color: props.style.color,
      fontSize: `${Math.max(11, props.style.fontSize * size)}px`,
    },
  };
  void nextTick(() => {
    const el = textInputEl.value;
    if (!el || textDraft.value?.token !== token) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  });
};

const flushTextDraft = (draft: { value: string; point: Point }) => {
  const text = draft.value.replace(/[\s\u3000]+$/, '');
  if (!text.trim()) return;
  const [x, y] = draft.point;
  const size = props.style.fontSize;
  // 输入框不超出页面右边界，否则写出去的文字会跑到页面外
  const width = Math.max(40, Math.min(220, (props.displayWidth || 400) - x - 8));
  const perLine = Math.max(1, Math.floor(width / Math.max(1, size)));
  const visualLines = text
    .split('\n')
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const height = Math.max(size * 1.6, visualLines * size * 1.45);

  emit('create', {
    type: 'text',
    page: props.pageNumber,
    rect: [x, y, width, height],
    color: props.style.color,
    strokeWidth: props.style.strokeWidth,
    opacity: props.style.opacity,
    fontSize: size,
    text,
  });
};

const commitText = () => {
  const draft = textDraft.value;
  if (!draft || draft.token !== draftToken) return;
  textDraft.value = null;
  flushTextDraft(draft);
};

/** 失焦：有内容才落字；空内容保留输入框，避免被抢焦点后直接消失 */
const onTextBlur = () => {
  const draft = textDraft.value;
  if (!draft || draft.token !== draftToken) return;
  if (!draft.value.trim()) return;
  textDraft.value = null;
  flushTextDraft(draft);
};

const onTextKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    cancelText();
    return;
  }
  if (event.key !== 'Enter') return;
  // 中文输入法确认候选词的 Enter 不能当成提交
  if (event.isComposing || event.keyCode === 229) return;
  if (event.shiftKey) return;
  event.preventDefault();
  commitText();
};

const cancelText = () => {
  textDraft.value = null;
};

// ------------------------------------------------------------ 生命周期

const destroyStage = () => {
  if (stage) {
    stage.destroy();
    stage = null;
  }
  layer = null;
  group = null;
  transformer = null;
  nodeMap.clear();
};

const ensureStage = async () => {
  if (stage || !host.value || !visible) return;
  if (!matrix.value) await buildMatrix();

  stage = new Konva.Stage({
    container: host.value,
    width: props.displayWidth * props.scale,
    height: props.displayHeight * props.scale,
    listening: props.interactive,
  });
  layer = new Konva.Layer({ listening: props.interactive });
  group = new Konva.Group();
  transformer = new Konva.Transformer({
    rotateEnabled: false,
    borderStroke: '#0ea66b',
    anchorStroke: '#0ea66b',
    anchorFill: '#ffffff',
    anchorSize: 7,
    anchorCornerRadius: 2,
    ignoreStroke: true,
    borderDash: [3, 3],
  });

  layer.add(group);
  layer.add(transformer);
  stage.add(layer);

  stage.on('mousedown touchstart', onPointerDown);
  stage.on('mousemove touchmove', onPointerMove);
  stage.on('mouseup touchend', onPointerUp);

  applyTransform();
  rebuild();
};

const setupObserver = () => {
  if (typeof IntersectionObserver === 'undefined') {
    visible = true;
    void ensureStage();
    return;
  }
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible = true;
          void ensureStage();
        } else {
          visible = false;
          destroyStage();
        }
      }
    },
    { rootMargin: '600px 0px', threshold: 0 }
  );
  if (wrapper.value) observer.observe(wrapper.value);
};

watch(
  () => props.annotations,
  () => rebuild(),
  { deep: true }
);

watch(
  () => props.imageUrls,
  () => rebuild(),
  { deep: true }
);

watch(
  () => [props.scale, props.displayWidth, props.displayHeight],
  () => applyTransform()
);

watch(
  () => props.selectedId,
  (id) => {
    if (!group) return;
    const node = id ? nodeMap.get(id) : null;
    if (node && props.interactive && props.tool === 'select') attachTransformer(node);
    else if (transformer) transformer.nodes([]);
    layer?.batchDraw();
  }
);

watch(
  () => props.tool,
  () => {
    // 切换工具时收起文字输入框：有内容先落字，避免写了半天丢掉
    if (textDraft.value) commitText();
    rebuild();
    if (transformer) transformer.nodes([]);
    stage?.listening(props.interactive);
    layer?.listening(props.interactive);
  }
);

// 当前页切换时，本页要从「只读展示」切成「可交互编辑」
watch(
  () => props.interactive,
  () => {
    destroyStage();
    void ensureStage();
  }
);

watch(
  () => [props.pdfDoc, props.pageNumber],
  async () => {
    // 换页/换文档时坐标已经不成立，直接丢弃未提交的输入框
    cancelText();
    destroyStage();
    matrix.value = null;
    await buildMatrix();
    await ensureStage();
  }
);

onMounted(() => {
  setupObserver();
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  destroyStage();
});
</script>

<style scoped>
.annot-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.annot-layer.interactive {
  pointer-events: auto;
}

.annot-layer.drawing {
  cursor: crosshair;
}

.annot-host {
  position: absolute;
  inset: 0;
}

.text-draft {
  position: absolute;
  z-index: 5;
  min-width: 180px;
}

.text-draft textarea {
  width: 220px;
  padding: 4px 6px;
  border: 1px solid currentColor;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.96);
  color: inherit;
  font-family: inherit;
  line-height: 1.35;
  resize: vertical;
  outline: none;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}
</style>
