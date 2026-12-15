<template>
  <button
    type="button"
    class="prism-neu"
    :class="[
      `prism-neu--${size}`,
      { 'is-on': modelValue, 'is-disabled': disabled, 'has-labels': !!labels },
    ]"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="ariaLabel || '切换开关'"
    :disabled="disabled"
    @click="toggle"
  >
    <!-- Layer 1: 容器 -->
    <span class="prism-neu__shell">
      <!-- Layer 2: 激活背景 -->
      <span class="prism-neu__active"></span>

      <!-- Layer 3: 方形滑块（文字在滑块内） -->
      <span class="prism-neu__thumb">
        <span v-if="currentLabel" class="prism-neu__thumb-label">{{ currentLabel }}</span>
      </span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  modelValue: boolean;
  /** [关闭态文案, 开启态文案] */
  labels?: [string, string];
  /** lg 180×36 / md 140×28 / sm 100×22 */
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  disabled: false,
});

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const currentLabel = computed(() => (props.labels ? props.labels[props.modelValue ? 1 : 0] : ''));

const toggle = () => {
  if (props.disabled) return;
  emit('update:modelValue', !props.modelValue);
};
</script>

<style scoped>
/*
 * Prism 直角拟态开关 v4 · 简洁版
 *   - 容器直角，滑块也改成方形（border-radius: 0）
 *   - 文字直接嵌在滑块内部
 *   - 去掉所有复杂外阴影、指示灯、IO 标识、外侧 labels
 *   - 保留：凹陷容器（内阴影）+ 金属滑块（渐变+内阴影）+ 激活背景
 */

.prism-neu {
  --neu-w: 140px;
  --neu-h: 20px;
  --neu-font: 12px;
  position: relative;
  display: inline-flex;
  align-items: center;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.prism-neu--lg {
  --neu-w: 170px;
  --neu-h: 26px;
  --neu-font: 12px;
}

.prism-neu--sm {
  --neu-w: 96px;
  --neu-h: 16px;
  --neu-font: 10px;
}

.prism-neu.is-disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Layer 1: 容器 · 仅保留内阴影凹陷效果 */
.prism-neu__shell {
  position: relative;
  width: var(--neu-w);
  height: var(--neu-h);
  border-radius: 0;
  overflow: hidden;
  background: var(--theme-surface-muted);
  box-shadow:
    inset 0 2px 3px rgba(0, 0, 0, 0.22),
    inset 0 -1px 2px rgba(0, 0, 0, 0.08);
  isolation: isolate;
}

/* Layer 2: 激活背景（开启后主色显现） */
.prism-neu__active {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    color-mix(in oklab, var(--theme-primary) 70%, white 30%) 0%,
    var(--theme-primary) 50%,
    color-mix(in oklab, var(--theme-primary) 55%, black 45%) 100%
  );
  clip-path: inset(0 100% 0 0);
  transition: clip-path 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.prism-neu.is-on .prism-neu__active {
  clip-path: inset(0 0 0 0);
}

/* Layer 3: 方形金属滑块 · 无缝贴合容器 */
.prism-neu__thumb {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50%;
  height: 100%;
  border-radius: 0;
  /* 关闭态：银灰色金属渐变 */
  background:
    repeating-linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.03) 0px,
      rgba(255, 255, 255, 0.03) 1px,
      transparent 1px,
      transparent 3px
    ),
    linear-gradient(
      180deg,
      #f4f5f7 0%,
      #dfe1e4 28%,
      #eef0f2 50%,
      #c8cacd 72%,
      #9a9c9f 100%
    );
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    inset 0 -1px 0 rgba(0, 0, 0, 0.28);
  transform: translateX(0);
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: transform;
}

/* 开启态：滑块右移一个自身宽度 */
.prism-neu.is-on .prism-neu__thumb {
  transform: translateX(100%);
}

/* 无文案时滑块变成指示方块（宽度 = 轨道高度） */
.prism-neu:not(.has-labels) .prism-neu__thumb {
  width: var(--neu-h);
}

.prism-neu:not(.has-labels).is-on .prism-neu__thumb {
  transform: translateX(calc(var(--neu-w) - var(--neu-h)));
}

/* 滑块内文字 · 固定颜色，开/关/暗/浅都不变 */
.prism-neu__thumb-label {
  font-family: 'Rajdhani', sans-serif;
  font-size: var(--neu-font);
  font-weight: 500;
  letter-spacing: 0.6px;
  line-height: 1;
  color: #2a2c2e;
  pointer-events: none;
}

/* 悬停/按下反馈 */
.prism-neu:not(.is-disabled):hover .prism-neu__thumb {
  filter: brightness(1.05);
}

.prism-neu:not(.is-disabled):active .prism-neu__thumb {
  filter: brightness(0.94);
}

/* 焦点环 */
.prism-neu:focus-visible .prism-neu__shell {
  outline: 2px solid var(--theme-primary-soft);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .prism-neu__active,
  .prism-neu__thumb {
    transition: none;
  }
}
</style>
