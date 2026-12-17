<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="announcement-layer"
      @click.self="handleClose"
    >
      <section class="announcement-dialog">
        <header class="dialog-head">
          <span class="head-title">"{{ groupName }}"的群公告</span>
          <button
            v-if="!readonly"
            class="done-btn"
            :disabled="saving"
            @click="submit"
          >
            {{ saving ? '发布中...' : '完成' }}
          </button>
          <button v-else class="done-btn" @click="handleClose">关闭</button>
        </header>

        <div v-if="!readonly" class="toolbar">
          <button class="tool" disabled title="图片功能将在后续版本开放">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 11.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z" />
            </svg>
          </button>
          <button class="tool" title="无序列表" @click="insertText('\n• ')">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h2v2H4V6zm4 0h12v2H8V6zM4 11h2v2H4v-2zm4 0h12v2H8v-2zm-4 5h2v2H4v-2zm4 0h12v2H8v-2z" />
            </svg>
          </button>
          <button class="tool" title="有序列表" @click="insertText('\n1. ')">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 17h2v.5H3v1h1v.5H2v1h3v-4H2v1zm1-9h1V4H2v1h1v3zm-1 3h1.8L2 13.1v.9h3v-1H3.2L5 10.9V10H2v1zm5-6v2h14V5H7zm0 14h14v-2H7v2zm0-6h14v-2H7v2z" />
            </svg>
          </button>
        </div>

        <textarea
          v-if="!readonly"
          ref="textareaRef"
          v-model="draft"
          class="announcement-input"
          maxlength="2000"
          placeholder="请输入群公告内容..."
        ></textarea>
        <div v-else class="announcement-readonly">{{ content || '暂无群公告' }}</div>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{
  visible: boolean;
  groupName: string;
  content: string;
  readonly?: boolean;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'save', content: string): void;
}>();

const draft = ref('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      draft.value = props.content || '';
      if (!props.readonly) {
        nextTick(() => textareaRef.value?.focus());
      }
    }
  },
  { immediate: true }
);

const handleClose = () => {
  if (props.saving) return;
  emit('update:visible', false);
};

const insertText = (snippet: string) => {
  const el = textareaRef.value;
  if (!el) {
    draft.value += snippet;
    return;
  }
  const start = el.selectionStart ?? draft.value.length;
  const end = el.selectionEnd ?? start;
  draft.value = draft.value.slice(0, start) + snippet + draft.value.slice(end);
  nextTick(() => {
    el.focus();
    el.selectionStart = el.selectionEnd = start + snippet.length;
  });
};

const submit = () => {
  if (props.saving) return;
  emit('save', draft.value.trim());
};
</script>

<style scoped>
.announcement-layer {
  position: fixed;
  inset: 0;
  z-index: 2400;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--theme-overlay);
}

.announcement-dialog {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  display: flex;
  flex-direction: column;
  width: min(720px, 92vw);
  height: min(560px, 82vh);
  overflow: hidden;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
}

.dialog-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 48px;
  flex-shrink: 0;
  padding: 0 20px;
}

.head-title {
  padding: 0 90px;
  color: var(--theme-text);
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.done-btn {
  position: absolute;
  right: 14px;
  height: 28px;
  padding: 0 16px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.done-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 14px 8px;
  flex-shrink: 0;
}

.tool {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
}

.tool:hover:not(:disabled) {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.tool:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.tool svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
}

.announcement-input {
  flex: 1;
  width: auto;
  min-height: 0;
  margin: 0 16px 16px;
  padding: 14px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.7;
  resize: none;
  outline: none;
}

.announcement-input::placeholder {
  color: var(--theme-text-muted);
}

.announcement-readonly {
  flex: 1;
  min-height: 0;
  margin: 0 16px 16px;
  padding: 14px;
  overflow-y: auto;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
}
</style>
