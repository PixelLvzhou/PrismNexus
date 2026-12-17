<template>
  <button
    class="base-btn"
    :class="[
      `base-btn--${variant}`,
      `base-btn--${size}`,
      { 'base-btn--disabled': disabled, 'base-btn--block': block }
    ]"
    :type="type"
    :disabled="disabled"
    @click="handleClick"
  >
    <span v-if="$slots.icon || icon" class="base-btn__icon">
      <slot name="icon">
        <component v-if="icon" :is="icon" />
      </slot>
    </span>
    <span class="base-btn__label">
      <slot />
    </span>
  </button>
</template>

<script setup lang="ts">
import type { Component } from 'vue';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
type Size = 'sm' | 'md' | 'lg';

const props = withDefaults(defineProps<{
  /** 按钮变体：primary 主按钮、secondary 次按钮、ghost 幽灵、danger 危险、link 文字链 */
  variant?: Variant;
  /** 尺寸：sm 紧凑、md 常规、lg 大号 */
  size?: Size;
  /** button type 属性 */
  type?: 'button' | 'submit' | 'reset';
  /** 禁用态：透明度 40%，鼠标禁止 */
  disabled?: boolean;
  /** 占满父容器宽度 */
  block?: boolean;
  /** 图标组件（可选） */
  icon?: Component;
}>(), {
  variant: 'secondary',
  size: 'md',
  type: 'button',
  disabled: false,
  block: false,
});

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();

const handleClick = (e: MouseEvent) => {
  if (props.disabled) return;
  emit('click', e);
};
</script>

<style scoped>
/* ============ 基础按钮 ============ */
.base-btn {
  --btn-radius: var(--theme-radius, 3px);
  --btn-transition: var(--theme-transition-fast, 180ms) ease;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  outline: none;
  border-radius: var(--btn-radius);
  font-family: inherit;
  font-weight: var(--theme-font-heading, 500);
  line-height: 1;
  text-align: center;
  cursor: pointer;
  user-select: none;
  box-sizing: border-box;
  transition: background var(--btn-transition),
              color var(--btn-transition),
              box-shadow var(--btn-transition),
              transform 0.08s ease;
  white-space: nowrap;
}

.base-btn:active:not(.base-btn--disabled) {
  transform: translateY(1px);
}

.base-btn__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.base-btn__label {
  display: inline-flex;
  align-items: center;
}

/* 占满宽度 */
.base-btn--block {
  width: 100%;
}

/* 禁用态 */
.base-btn--disabled {
  opacity: 0.4;
  cursor: not-allowed;
  pointer-events: none;
}

/* ============ 尺寸 ============ */
.base-btn--sm {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
}
.base-btn--sm .base-btn__icon svg,
.base-btn--sm .base-btn__icon {
  width: 14px;
  height: 14px;
}

.base-btn--md {
  height: 34px;
  padding: 0 14px;
  font-size: 13px;
}
.base-btn--md .base-btn__icon svg,
.base-btn--md .base-btn__icon {
  width: 16px;
  height: 16px;
}

.base-btn--lg {
  height: 40px;
  padding: 0 20px;
  font-size: 14px;
}
.base-btn--lg .base-btn__icon svg,
.base-btn--lg .base-btn__icon {
  width: 18px;
  height: 18px;
}

/* ============ 变体 ============ */

/* —— primary 主按钮（渐变） —— */
.base-btn--primary {
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  box-shadow: var(--theme-shadow-l1);
}
.base-btn--primary:hover:not(.base-btn--disabled) {
  background: var(--theme-gradient-primary-hover);
  box-shadow: var(--theme-shadow-l2);
}
.base-btn--primary:active:not(.base-btn--disabled) {
  box-shadow: var(--theme-shadow-l1);
}

/* —— secondary 次按钮（纯色表层） —— */
.base-btn--secondary {
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  box-shadow: var(--theme-shadow-l1);
}
.base-btn--secondary:hover:not(.base-btn--disabled) {
  background: var(--theme-hover);
}
.base-btn--secondary:active:not(.base-btn--disabled) {
  background: var(--theme-primary-soft);
}

/* —— ghost 幽灵（透明底 + 主题色字） —— */
.base-btn--ghost {
  background: transparent;
  color: var(--theme-primary-text);
}
.base-btn--ghost:hover:not(.base-btn--disabled) {
  background: var(--theme-hover);
}
.base-btn--ghost:active:not(.base-btn--disabled) {
  background: var(--theme-primary-soft);
}

/* —— danger 危险（红色） —— */
.base-btn--danger {
  background: rgba(239, 68, 68, 0.12);
  color: #ef4444;
}
.base-btn--danger:hover:not(.base-btn--disabled) {
  background: rgba(239, 68, 68, 0.2);
}

/* —— link 文字链（无边框无背景） —— */
.base-btn--link {
  background: transparent;
  color: var(--theme-primary-text);
  padding-inline: 4px;
  height: auto;
  font-size: inherit;
  font-weight: var(--theme-font-body, 400);
  box-shadow: none;
}
.base-btn--link:hover:not(.base-btn--disabled) {
  text-decoration: underline;
}
</style>
