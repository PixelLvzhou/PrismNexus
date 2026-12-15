<template>
  <div class="annot-toolbar">
    <div class="tool-group">
      <button
        v-for="item in tools"
        :key="item.key"
        type="button"
        class="tool-btn"
        :class="{ active: tool === item.key }"
        :title="item.label"
        @click="emit('update:tool', item.key)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path v-for="(d, index) in item.paths" :key="index" :d="d" />
          <circle v-for="(c, index) in item.circles || []" :key="`c-${index}`" :cx="c[0]" :cy="c[1]" :r="c[2]" />
        </svg>
        <span>{{ item.label }}</span>
      </button>
    </div>

    <span class="divider"></span>

    <div class="tool-group style-group">
      <span class="group-label">颜色</span>
      <button
        v-for="color in palette"
        :key="color"
        type="button"
        class="color-dot"
        :class="{ active: style.color.toLowerCase() === color }"
        :style="{ background: color }"
        :title="color"
        @click="emit('update:style', { color })"
      ></button>
      <label class="color-picker" title="自定义颜色">
        <input
          type="color"
          :value="style.color"
          @input="emit('update:style', { color: ($event.target as HTMLInputElement).value })"
        />
      </label>
    </div>

    <span class="divider"></span>

    <div class="tool-group style-group">
      <span class="group-label">线宽</span>
      <input
        class="pdf-range"
        type="range"
        min="1"
        max="10"
        step="0.5"
        :value="style.strokeWidth"
        :style="{ '--range-progress': progress(style.strokeWidth, 1, 10) }"
        @input="emit('update:style', { strokeWidth: Number(($event.target as HTMLInputElement).value) })"
      />
      <span class="value pdf-value">{{ style.strokeWidth }}</span>

      <span class="group-label">不透明度</span>
      <input
        class="pdf-range"
        type="range"
        min="0.1"
        max="1"
        step="0.05"
        :value="style.opacity"
        :style="{ '--range-progress': progress(style.opacity, 0.1, 1) }"
        @input="emit('update:style', { opacity: Number(($event.target as HTMLInputElement).value) })"
      />
      <span class="value pdf-value">{{ Math.round(style.opacity * 100) }}%</span>

      <span class="group-label">字号</span>
      <input
        class="pdf-range pdf-range--sm"
        type="range"
        min="8"
        max="48"
        step="1"
        :value="style.fontSize"
        :style="{ '--range-progress': progress(style.fontSize, 8, 48) }"
        @input="emit('update:style', { fontSize: Number(($event.target as HTMLInputElement).value) })"
      />
      <span class="value pdf-value">{{ style.fontSize }}</span>
    </div>

    <span class="divider"></span>

    <div class="tool-group">
      <button type="button" class="tool-btn danger" :disabled="!selectedId" title="删除选中标注" @click="emit('delete')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
        <span>删除</span>
      </button>
      <button type="button" class="tool-btn" :disabled="!annotationCount" title="清空本页全部标注" @click="emit('clear')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 3l18 18" />
          <path d="M10.584 10.587a2 2 0 0 0 2.828 2.83" />
          <path d="M9.363 5.365A9.466 9.466 0 0 1 12 5c4 0 7.333 2.667 9 6-1 1.5-2.2 3-3.7 4.2" />
          <path d="M6.6 6.6C4.9 7.9 3.6 9.6 3 11c1.667 3.333 5 6 9 6 1.3 0 2.5-.2 3.6-.6" />
        </svg>
        <span>清空</span>
      </button>
    </div>

    <div class="tips">
      <span v-if="tool === 'select'">拖动移动，四角缩放，Delete 删除</span>
      <span v-else-if="tool === 'text'">在页面上点击后输入文字</span>
      <span v-else-if="tool === 'image'">点击页面位置后选择图片文件</span>
      <span v-else>按住拖动绘制，顶栏同色为生效样式</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AnnotStyle, AnnotTool } from '@/utils/pdfAnnot';

defineProps<{
  tool: AnnotTool;
  style: AnnotStyle;
  selectedId: string | null;
  annotationCount: number;
}>();

const emit = defineEmits<{
  (event: 'update:tool', value: AnnotTool): void;
  (event: 'update:style', patch: Partial<AnnotStyle>): void;
  (event: 'delete'): void;
  (event: 'clear'): void;
}>();

/** 图标用极简几何路径，避免引额外图标库 */
const tools: { key: AnnotTool; label: string; paths: string[]; circles?: [number, number, number][] }[] = [
  { key: 'select', label: '选择', paths: ['M4 3l14 8-6 1.6L9.6 19z'] },
  { key: 'highlight', label: '高亮', paths: ['M4 20h16', 'M8 16l8-9 2.5 2.2-8 9z'] },
  { key: 'underline', label: '下划线', paths: ['M7 4v9a5 5 0 0 0 10 0V4', 'M5 20h14'] },
  { key: 'strikeout', label: '删除线', paths: ['M6 12h12', 'M8 7a4 4 0 0 1 8 0', 'M8 17a4 4 0 0 0 8 0'] },
  { key: 'rect', label: '矩形', paths: ['M4 6h16v12H4z'] },
  { key: 'circle', label: '圆形', paths: [], circles: [[12, 12, 8]] },
  { key: 'arrow', label: '箭头', paths: ['M4 18L20 6', 'M13 5h7v7'] },
  { key: 'line', label: '直线', paths: ['M4 19L20 5'] },
  { key: 'ink', label: '自由线', paths: ['M3 16c3 0 3-6 6-6s3 6 6 6 3-4 6-4'] },
  { key: 'text', label: '文字', paths: ['M5 6h14', 'M12 6v13'] },
  {
    key: 'image',
    label: '图片',
    paths: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4'],
    circles: [[15.5, 9, 1.4]],
  },
];

const palette = ['#ffd54f', '#ff8a00', '#ef4444', '#0ea66b', '#0066ff', '#111111'];

/** 把当前值换算成轨道填充比例，交给 CSS 变量着色 */
const progress = (value: number, min: number, max: number) => {
  const ratio = ((value - min) / (max - min)) * 100;
  return `${Math.min(100, Math.max(0, ratio))}%`;
};
</script>

<style scoped>
.annot-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
}

.tool-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  font-size: 11.5px;
  letter-spacing: 0.4px;
  color: var(--theme-text-muted);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition: color 0.25s ease, border-color 0.25s ease, background 0.25s ease;
}

.tool-btn svg {
  width: 14px;
  height: 14px;
}

.tool-btn:hover {
  color: var(--theme-primary-text);
  border-color: var(--theme-border);
}

.tool-btn.active {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
  box-shadow: var(--theme-glow);
}

.tool-btn.danger:hover {
  color: #d64545;
  border-color: #d64545;
  background: rgba(214, 69, 69, 0.12);
  box-shadow: none;
}

.tool-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.divider {
  width: 1px;
  height: 18px;
  background: var(--theme-border);
}

.style-group {
  gap: 9px;
  row-gap: 6px;
  flex-wrap: wrap;
}

.group-label {
  font-size: 11px;
  color: var(--theme-text-muted);
  letter-spacing: 0.5px;
  padding-left: 2px;
}

.color-dot {
  position: relative;
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.12);
  transition: transform 0.2s cubic-bezier(0.34, 1.2, 0.4, 1), box-shadow 0.2s ease;
}

/* 选中 / 键盘聚焦：一圈毛玻璃镜片环。
   用 mask 挖空中心，只保留环带，色点本身保持清晰不被糊掉；
   环用 2px 实边（border 有抗锯齿，不像 outline 会发毛）+ 半透明玻璃底。 */
.color-dot::before {
  content: '';
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border: 2px solid var(--theme-primary);
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px) saturate(1.2);
  -webkit-backdrop-filter: blur(6px) saturate(1.2);
  box-shadow: 0 0 0 3px var(--theme-primary-soft), 0 4px 12px rgba(0, 0, 0, 0.18);
  -webkit-mask: radial-gradient(circle at center, transparent 0 8.5px, #000 9.5px);
  mask: radial-gradient(circle at center, transparent 0 8.5px, #000 9.5px);
  opacity: 0;
  transform: scale(0.8);
  transition: opacity 0.18s ease, transform 0.26s cubic-bezier(0.34, 1.35, 0.4, 1);
  pointer-events: none;
}

.color-dot:hover {
  transform: scale(1.1);
}

.color-dot:active {
  transform: scale(1.02);
}

.color-dot.active::before,
.color-dot:focus-visible::before {
  opacity: 1;
  transform: scale(1);
}

.color-picker {
  position: relative;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 50%;
  cursor: pointer;
  background: conic-gradient(from 0deg, #ff5f57, #ffbd2e, #28c840, #00c2ff, #5e5ce6, #ff5f57);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.2);
  -webkit-mask: radial-gradient(circle at center, transparent 0 4px, #000 4.5px);
  mask: radial-gradient(circle at center, transparent 0 4px, #000 4.5px);
  transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), filter 0.2s ease;
}

.color-picker:hover {
  transform: scale(1.12) rotate(18deg);
  filter: saturate(1.15);
}

.color-picker input {
  position: absolute;
  inset: -4px;
  opacity: 0;
  cursor: pointer;
}

.tips {
  margin-left: auto;
  font-size: 11px;
  color: var(--theme-text-muted);
  letter-spacing: 0.4px;
}
</style>
