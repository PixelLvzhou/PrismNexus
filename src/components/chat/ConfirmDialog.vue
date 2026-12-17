<template>
  <Teleport to="body">
    <div v-if="visible" class="confirm-overlay" @click.self="close">
      <div class="confirm-dialog">
        <p class="confirm-title">{{ title }}</p>

        <label v-if="checkboxLabel" class="confirm-check">
          <input v-model="checked" type="checkbox" />
          <span class="check-label">{{ checkboxLabel }}</span>
        </label>

        <div class="confirm-actions">
          <button class="action-btn danger" :disabled="loading" @click="emit('confirm', checked)">
            {{ loading ? '处理中...' : confirmText }}
          </button>
          <button class="action-btn" :disabled="loading" @click="close">{{ cancelText }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(defineProps<{
  visible: boolean;
  title: string;
  confirmText?: string;
  cancelText?: string;
  checkboxLabel?: string;
  loading?: boolean;
}>(), {
  confirmText: '确定',
  cancelText: '取消',
  checkboxLabel: '',
  loading: false,
});

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'confirm', checked: boolean): void;
}>();

const checked = ref(false);

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      checked.value = false;
    }
  }
);

const close = () => {
  emit('update:visible', false);
};
</script>

<style scoped>
.confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--theme-overlay);
}

.confirm-dialog {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  width: 320px;
  padding: 28px 24px 20px;
  overflow: hidden;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
  text-align: center;
}

.confirm-title {
  margin: 0 0 18px;
  color: var(--theme-text);
  font-size: 15px;
  line-height: 1.5;
}

.confirm-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 18px;
  color: var(--theme-text-muted);
  font-size: 13px;
  cursor: pointer;
}

.confirm-check input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--theme-primary);
  cursor: pointer;
}

.confirm-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.action-btn {
  flex: 1;
  height: 36px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
}

.action-btn.danger {
  color: #ef4444;
  font-weight: 600;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
