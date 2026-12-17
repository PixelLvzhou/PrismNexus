<template>
  <div
    class="base-input"
    :class="[
      `base-input--${size}`,
      {
        'base-input--focused': focused,
        'base-input--has-icon': $slots.icon || icon,
        'base-input--disabled': disabled,
        'base-input--error': error,
      }
    ]"
  >
    <!-- 左侧图标 -->
    <span v-if="$slots.icon || icon" class="base-input__icon">
      <slot name="icon">
        <component v-if="icon" :is="icon" />
      </slot>
    </span>

    <!-- 输入框 -->
    <input
      ref="inputRef"
      :type="actualType"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :maxlength="maxlength"
      class="base-input__native"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
      @keyup.enter="emit('enter', ($event as KeyboardEvent))"
    />

    <!-- 密码显隐切换 -->
    <button
      v-if="type === 'password' && showToggle"
      type="button"
      class="base-input__toggle"
      title="切换密码可见"
      @click="togglePassword"
    >
      <!-- 眼睛打开 -->
      <svg v-if="isPasswordVisible" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5c-7 0-11 7-11 7s4 7 11 7 11-7 11-7-4-7-11-7zm0 12c-2.8 0-5-2.2-5-5s2.2-5 5-5 5 2.2 5 5-2.2 5-5 5zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
      </svg>
      <!-- 眼睛关闭 -->
      <svg v-else viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5c-7 0-11 7-11 7s4 7 11 7 11-7 11-7-4-7-11-7zm0 12c-2.8 0-5-2.2-5-5 0-.8.2-1.5.5-2.2l1.5 1.5a3 3 0 0 0 4.2 4.2l1.5 1.5c-.7.3-1.4.5-2.2.5zM4.2 4.2L2.8 5.6l3.2 3.2C3.3 10 2 12 2 12s4 7 11 7c1.9 0 3.6-.4 5-1.1l3 3 1.4-1.4L4.2 4.2zM14 11.2l-1.7-1.7c.5.5.7 1.2.7 1.5 0 .3-.2 1-.5 1.5.3-.5.5-1 .5-1.3 0-.3-.2-1-.5-1.5z" />
      </svg>
    </button>

    <!-- 清除按钮 -->
    <button
      v-if="clearable && modelValue && !disabled"
      type="button"
      class="base-input__clear"
      title="清除"
      @click="onClear"
    >
      ×
    </button>
  </div>
  <!-- 错误提示 -->
  <div v-if="error && errorMessage" class="base-input__error">
    {{ errorMessage }}
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Component } from 'vue';

type Size = 'sm' | 'md';

const props = withDefaults(defineProps<{
  /** v-model 绑定值 */
  modelValue?: string;
  /** 输入框类型 */
  type?: 'text' | 'password' | 'email' | 'number' | 'search' | 'tel' | 'url';
  /** 占位符 */
  placeholder?: string;
  /** 尺寸 */
  size?: Size;
  /** 禁用态 */
  disabled?: boolean;
  /** 是否只读（不触发 input） */
  readonly?: boolean;
  /** 最大字符数 */
  maxlength?: number;
  /** 是否可清除（× 按钮） */
  clearable?: boolean;
  /** 密码框是否显示显隐切换 */
  showToggle?: boolean;
  /** 左侧图标 */
  icon?: Component;
  /** 是否错误态 */
  error?: boolean;
  /** 错误提示文字 */
  errorMessage?: string;
}>(), {
  modelValue: '',
  type: 'text',
  size: 'md',
  disabled: false,
  readonly: false,
  clearable: false,
  showToggle: true,
  error: false,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'focus', event: FocusEvent): void;
  (e: 'blur', event: FocusEvent): void;
  (e: 'enter', event: KeyboardEvent): void;
  (e: 'clear'): void;
}>();

const inputRef = ref<HTMLInputElement | null>(null);
const focused = ref(false);
const isPasswordVisible = ref(false);

/** 实际暴露给 <input> 的 type（密码框切换显隐） */
const actualType = computed(() => {
  if (props.type === 'password' && isPasswordVisible.value) return 'text';
  return props.type;
});

/** 外部调用聚焦 */
const focus = () => inputRef.value?.focus();
const blur = () => inputRef.value?.blur();

const onInput = (e: Event) => {
  if (props.disabled || props.readonly) return;
  emit('update:modelValue', (e.target as HTMLInputElement).value);
};

const onFocus = (e: FocusEvent) => {
  focused.value = true;
  emit('focus', e);
};

const onBlur = (e: FocusEvent) => {
  focused.value = false;
  emit('blur', e);
};

const togglePassword = () => {
  isPasswordVisible.value = !isPasswordVisible.value;
};

const onClear = () => {
  emit('update:modelValue', '');
  emit('clear');
  // 清除后自动聚焦
  requestAnimationFrame(() => inputRef.value?.focus());
};

// 禁用时强制隐藏密码可见状态
watch(
  () => props.type,
  () => {
    isPasswordVisible.value = false;
  }
);

defineExpose({ focus, blur });
</script>

<style scoped>
/* ============ 基础输入框 ============ */
.base-input {
  --input-radius: var(--theme-radius, 3px);
  --input-transition: var(--theme-transition-fast, 180ms) ease;

  position: relative;
  display: flex;
  align-items: center;
  background: var(--theme-surface);
  border: 1px solid var(--theme-border);
  border-radius: var(--input-radius);
  box-shadow: var(--theme-shadow-l1);
  transition: border-color var(--input-transition),
              box-shadow var(--input-transition),
              background var(--input-transition);
}

/* 聚焦态：主题高亮 */
.base-input--focused {
  border-color: var(--theme-primary);
  box-shadow: 0 0 0 2px var(--theme-primary-soft), var(--theme-shadow-l2);
}

/* 禁用态 */
.base-input--disabled {
  opacity: 0.5;
  background: var(--theme-surface-muted);
  cursor: not-allowed;
}
.base-input--disabled .base-input__native {
  cursor: not-allowed;
}

/* 错误态 */
.base-input--error {
  border-color: rgba(239, 68, 68, 0.7);
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.12);
}
.base-input--error.base-input--focused {
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.2), var(--theme-shadow-l2);
}

/* ============ 尺寸 ============ */
.base-input--sm {
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
}
.base-input--sm .base-input__icon svg,
.base-input--sm .base-input__toggle svg {
  width: 14px;
  height: 14px;
}

.base-input--md {
  height: 34px;
  padding: 0 10px;
  font-size: 14px;
}
.base-input--md .base-input__icon svg,
.base-input--md .base-input__toggle svg {
  width: 16px;
  height: 16px;
}

/* ============ 内部元素 ============ */
.base-input__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 6px;
  color: var(--theme-text-muted);
}

.base-input__native {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: inherit;
  font-weight: var(--theme-font-body, 400);
  line-height: 1;
}

.base-input__native::placeholder {
  color: var(--theme-text-muted);
}

.base-input__toggle,
.base-input__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  margin-left: 4px;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  border-radius: var(--input-radius);
  cursor: pointer;
  transition: color var(--input-transition), background var(--input-transition);
  flex-shrink: 0;
}
.base-input__toggle:hover,
.base-input__clear:hover {
  color: var(--theme-text);
  background: var(--theme-hover);
}
.base-input__clear {
  font-size: 18px;
  line-height: 1;
}

/* ============ 错误提示 ============ */
.base-input__error {
  margin-top: 4px;
  color: #ef4444;
  font-size: 12px;
  font-weight: var(--theme-font-caption, 400);
}
</style>
