<template>
  <aside class="element-panel">
    <!-- 新增文本框 -->
    <template v-if="mode === 'textbox'">
      <header class="panel-head">
        <span class="panel-title">新增文本框</span>
        <button type="button" class="close-btn" title="取消" @click="emit('cancel')">×</button>
      </header>

      <label class="field">
        <span>内容</span>
        <textarea ref="textboxEl" v-model="draftText" rows="3" placeholder="输入要写入页面的文字" spellcheck="false"></textarea>
      </label>

      <div class="field-row">
        <label class="field compact">
          <span>字号</span>
          <input v-model.number="draftFontSize" type="number" min="4" max="200" step="1" />
        </label>
        <label class="field compact">
          <span>颜色</span>
          <input v-model="draftColor" type="color" />
        </label>
      </div>

      <label class="check-field">
        <input v-model="draftAutoWrap" type="checkbox" />
        <span>超出宽度自动折行</span>
      </label>

      <p v-if="snapHint" class="meta">{{ snapHint }}</p>
      <p class="hint">会写入页面内容（不是注释），其他工具可直接选中、复制、搜索。</p>

      <div class="panel-actions">
        <button type="button" class="ghost" @click="emit('cancel')">取消</button>
        <button type="button" class="primary" :disabled="busy || !draftText.trim()" @click="submitTextbox">插入</button>
      </div>
    </template>

    <!-- 选中元素 -->
    <template v-else-if="element">
      <header class="panel-head">
        <span class="panel-title">{{ panelTitle }}</span>
        <button type="button" class="close-btn" title="取消选中" @click="emit('cancel')">×</button>
      </header>

      <template v-if="element.kind === 'text'">
        <label class="field">
          <span>内容</span>
          <textarea v-model="draftText" rows="3" spellcheck="false"></textarea>
        </label>

        <div class="field-row">
          <label class="field compact">
            <span>字号</span>
            <input v-model.number="draftFontSize" type="number" min="4" max="200" step="0.5" />
          </label>
          <label class="field compact">
            <span>颜色</span>
            <input v-model="draftColor" type="color" />
          </label>
        </div>

        <label class="field">
          <span>倾斜 <b class="value-badge">{{ draftSkew > 0 ? `+${draftSkew}°` : `${draftSkew}°` }}</b></span>
          <input
            v-model.number="draftSkew"
            class="pdf-range pdf-range--wide"
            type="range"
            min="-30"
            max="30"
            step="1"
            :style="{ '--range-progress': skewProgress }"
          />
        </label>
        <p class="hint">向右拖动是斜体，0° 为正体；负角度向左倾斜。</p>

        <label class="check-field">
          <input v-model="draftAutoWrap" type="checkbox" />
          <span>超出原行宽自动折行</span>
        </label>

        <p class="meta">
          原字体 {{ element.font || '未知' }} · {{ element.subset ? '子集嵌入' : '完整 / 内置' }}
        </p>
        <p class="meta">
          可用宽度 {{ element.width.toFixed(0) }}pt · 行高 {{ element.lineHeight.toFixed(1) }}pt
        </p>
        <p v-if="element.subset" class="warn">
          子集字体只包含原文用到的字形，新字符会自动降级处理。
        </p>

        <div class="panel-actions">
          <button type="button" class="primary" :disabled="busy || !draftText.trim()" @click="submitText">应用修改</button>
        </div>

        <div class="panel-divider"></div>
        <label class="check-field">
          <input v-model="draftShiftUp" type="checkbox" />
          <span>删除后下方内容自动上移</span>
        </label>
        <div class="panel-actions">
          <button type="button" class="danger" :disabled="busy" @click="emit('delete-text', { shiftUp: draftShiftUp })">删除该文本块</button>
        </div>
        <p class="hint">删除可撤销。上移只收拢与被删行同一列的后续行，多栏 / 复杂排版建议关闭。</p>
      </template>

      <template v-else-if="element.kind === 'image'">
        <p class="meta">尺寸 {{ element.width }} × {{ element.height }} px</p>
        <p class="hint">替换会保持原图位置与显示尺寸，仅更换画面内容。</p>

        <div class="panel-actions column">
          <button type="button" class="ghost" :disabled="busy" @click="pickImage">替换图片</button>
          <button type="button" class="danger" :disabled="busy" @click="emit('delete-image')">删除图片</button>
        </div>
        <p class="warn">删除后该区域会变空白；若该图片被多页共用，其他页面上的同一图片也会消失。</p>
      </template>

      <template v-else>
        <p class="meta">
          色块 · {{ Math.round(element.rect[2] - element.rect[0]) }} × {{ Math.round(element.rect[3] - element.rect[1]) }} pt
        </p>
        <p class="hint">简历里的灰底条、卡片底色、分隔块都属于这类矢量色块，可以直接改色或删除。</p>

        <label class="field">
          <span>填充色</span>
          <input v-model="draftShapeColor" type="color" />
        </label>

        <div class="panel-actions column">
          <button type="button" class="primary" :disabled="busy" @click="emit('fill-shape', { color: draftShapeColor })">应用填充色</button>
          <button type="button" class="danger" :disabled="busy" @click="emit('delete-shape')">删除该色块</button>
        </div>
        <p class="hint">删除只移除被完全覆盖的图形，上层文字会保留；操作均可撤销。</p>
      </template>
    </template>

    <p v-else class="empty">点击页面上的文字、图片或色块开始编辑</p>

    <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp" class="hidden-input" @change="onImagePicked" />
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { PageElement } from '@/api/pdf';

const props = defineProps<{
  mode: 'element' | 'textbox';
  element: PageElement | null;
  busy: boolean;
  snapHint?: string;
  /** 新增文本框时从被吸附的文本行继承字号 */
  initialFontSize?: number;
}>();

const emit = defineEmits<{
  (
    event: 'apply-text',
    payload: { text: string; fontSize: number; color: string; skew: number; autoWrap: boolean }
  ): void;
  (event: 'insert-textbox', payload: { text: string; fontSize: number; color: string; autoWrap: boolean }): void;
  (event: 'replace-image', file: File): void;
  (event: 'delete-image'): void;
  (event: 'delete-text', payload: { shiftUp: boolean }): void;
  (event: 'delete-shape'): void;
  (event: 'fill-shape', payload: { color: string }): void;
  (event: 'cancel'): void;
}>();

const draftText = ref('');
const draftFontSize = ref(12);
const draftColor = ref('#111111');
const draftSkew = ref(0);
const draftAutoWrap = ref(true);
const draftShiftUp = ref(true);
const draftShapeColor = ref('#d9d9d9');

const panelTitle = computed(() => {
  const element = props.element;
  if (!element) return '元素';
  if (element.kind === 'text') return '文本块';
  if (element.kind === 'image') return '页面图片';
  return '矢量色块';
});

/** 倾斜滑杆的轨道填充比例（把 -30~30 映射到 0~100%） */
const skewProgress = computed(() => `${((draftSkew.value + 30) / 60) * 100}%`);
const imageInput = ref<HTMLInputElement | null>(null);
const textboxEl = ref<HTMLTextAreaElement | null>(null);

const syncFromElement = () => {
  const element = props.element;
  if (element && element.kind === 'text') {
    draftText.value = element.text;
    draftFontSize.value = element.fontSize || 12;
    draftColor.value = element.color || '#111111';
    draftSkew.value = 0;
  } else if (element && element.kind === 'shape') {
    draftShapeColor.value = element.fill || '#d9d9d9';
  } else if (!element) {
    draftText.value = '';
    draftFontSize.value = 12;
    draftColor.value = '#111111';
  }
};

watch(() => props.element, syncFromElement, { immediate: true });

// 切到「新增文本框」时直接把光标放进输入框，少一次点击
watch(
  () => props.mode,
  (mode) => {
    syncFromElement();
    if (mode !== 'textbox') return;
    void nextTick(() => textboxEl.value?.focus());
  }
);

// 吸附到文本行后，字号跟着原文走
watch(
  () => props.initialFontSize,
  (size) => {
    if (props.mode === 'textbox' && size) draftFontSize.value = size;
  }
);

const submitText = () => {
  emit('apply-text', {
    text: draftText.value,
    fontSize: draftFontSize.value,
    color: draftColor.value,
    skew: draftSkew.value,
    autoWrap: draftAutoWrap.value,
  });
};

const submitTextbox = () => {
  emit('insert-textbox', {
    text: draftText.value,
    fontSize: draftFontSize.value,
    color: draftColor.value,
    autoWrap: draftAutoWrap.value,
  });
};

const pickImage = () => {
  const input = imageInput.value;
  if (!input) return;
  input.value = '';
  input.click();
};

const onImagePicked = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) emit('replace-image', file);
};
</script>

<style scoped>
.element-panel {
  position: absolute;
  top: 12px;
  right: 14px;
  z-index: 6;
  width: 244px;
  padding: 12px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(14px);
  box-shadow: var(--theme-shadow);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-family: 'Rajdhani', sans-serif;
  font-size: 13px;
  letter-spacing: 1px;
  color: var(--theme-primary-text);
}

.close-btn {
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}

.close-btn:hover {
  color: var(--theme-primary-text);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--theme-text-muted);
  letter-spacing: 0.4px;
}

.field textarea,
.field input,
.field select {
  width: 100%;
  padding: 5px 6px;
  font-size: 12px;
  font-family: inherit;
  color: var(--theme-text);
  background: var(--theme-surface-muted);
  border: 1px solid var(--theme-border);
  border-radius: 5px;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.field textarea:focus,
.field input:focus,
.field select:focus {
  border-color: var(--theme-primary);
  box-shadow: 0 0 0 3px var(--theme-primary-soft);
}

.field textarea {
  resize: vertical;
  line-height: 1.45;
}

.field-row {
  display: flex;
  gap: 8px;
}

.check-field {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--theme-text-muted);
  letter-spacing: 0.4px;
  cursor: pointer;
}

.check-field input {
  accent-color: var(--theme-primary);
}

.field.compact {
  flex: 1;
}

.field input[type='color'] {
  width: 100%;
  height: 30px;
  padding: 3px;
  border: 1px solid var(--theme-border);
  border-radius: 6px;
  background: var(--theme-surface-muted);
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.field input[type='color']:hover {
  border-color: var(--theme-primary);
  box-shadow: 0 0 0 3px var(--theme-primary-soft);
}

.field input[type='color']::-webkit-color-swatch-wrapper {
  padding: 0;
}

.field input[type='color']::-webkit-color-swatch {
  border: none;
  border-radius: 4px;
}

.field input[type='color']::-moz-color-swatch {
  border: none;
  border-radius: 4px;
}

/* 滑杆走全局 .pdf-range 样式，这里抵消通用 input 的边框与内边距 */
.field input.pdf-range {
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  box-shadow: none;
}

.value-badge {
  margin-left: 4px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--theme-primary-text);
}

.meta,
.hint,
.warn,
.empty {
  margin: 0;
  font-size: 11px;
  line-height: 1.55;
  color: var(--theme-text-muted);
}

.warn {
  color: #b07a1e;
}

.empty {
  text-align: center;
  padding: 8px 0;
}

.panel-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.panel-actions.column {
  flex-direction: column;
}

.panel-divider {
  height: 1px;
  background: var(--theme-border);
}

.panel-actions button {
  flex: 1;
  padding: 6px 10px;
  font-size: 11.5px;
  letter-spacing: 0.5px;
  cursor: pointer;
  border: 1px solid var(--theme-border);
  border-radius: 5px;
  background: transparent;
  color: var(--theme-text-muted);
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}

.panel-actions button.primary {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
  background: var(--theme-primary-soft);
}

.panel-actions button.danger:hover {
  border-color: #d64545;
  color: #d64545;
}

.panel-actions button:hover:not(:disabled) {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
}

.panel-actions button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.hidden-input {
  display: none;
}
</style>
