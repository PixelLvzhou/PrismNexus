<template>
  <div class="theme-switcher">
    <span class="theme-thumb" :class="{ 'theme-thumb-light': !isDarkTheme }"></span>
    <button
      type="button"
      class="theme-option theme-option-dark"
      :class="{ active: isDarkTheme }"
      :aria-pressed="isDarkTheme"
      aria-label="暗黑模式"
      @click="selectTheme('安全辉光', $event)"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
        <path d="M12 2a10 10 0 1 0 10 10c0-.46-.04-.92-.1-1.36a7 7 0 0 1-9.54-9.54C12.92 2.04 12.46 2 12 2z"/>
      </svg>
    </button>
    <button
      type="button"
      class="theme-option theme-option-light"
      :class="{ active: !isDarkTheme }"
      :aria-pressed="!isDarkTheme"
      aria-label="亮色模式"
      @click="selectTheme('晨曦浅色', $event)"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
        <path d="M11 1h2v3.5h-2zM11 19.5h2V23h-2zM1 11h3.5v2H1zM19.5 11H23v2h-3.5zM3.5 2.1l2.5 2.5-1.4 1.4-2.5-2.5zM17.9 16.5l2.5 2.5-1.4 1.4-2.5-2.5zM20.5 2.1l1.4 1.4-2.5 2.5-1.4-1.4zM5.9 16.5l1.4 1.4-2.5 2.5-1.4-1.4zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTheme, type ThemeName } from '@/composables/useTheme';

const { currentTheme, switchTheme } = useTheme();

const isDarkTheme = computed(() => currentTheme.value === '安全辉光');

const selectTheme = (theme: ThemeName, event: MouseEvent) => {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  switchTheme(theme, {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
};
</script>

<style scoped>
.theme-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 78px;
  height: 36px;
  padding: 3px;
  box-sizing: border-box;
  border: 1px solid var(--theme-border);
  border-radius: 18px;
  background-color: var(--theme-surfaceMuted);
  transition: background-color 0.3s ease, border-color 0.3s ease;
  z-index: 100;
}

.theme-switcher.position-absolute {
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 100;
}

.theme-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 34px;
  height: 28px;
  border-radius: 14px;
  background-color: var(--theme-surface);
  border: 1px solid rgba(95, 205, 152, 0.55);
  box-shadow: 0 0 10px rgba(95, 205, 152, 0.3);
  transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1),
    border-color 0.3s ease, box-shadow 0.3s ease, background-color 0.3s ease;
  pointer-events: none;
}

.theme-thumb-light {
  transform: translateX(38px);
  border-color: rgba(14, 166, 107, 0.6);
  box-shadow: 0 0 10px rgba(14, 166, 107, 0.32);
}

.theme-option {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--theme-textMuted);
  transition: color 0.3s ease;
}

.theme-option svg {
  width: 16px;
  height: 16px;
  display: block;
  fill: currentColor;
}

.theme-option:hover {
  color: var(--theme-secondary);
}

.theme-option-dark.active {
  color: #5fcd98;
  filter: drop-shadow(0 0 4px rgba(95, 205, 152, 0.5));
}

.theme-option-light.active {
  color: #0a7d4f;
  filter: drop-shadow(0 0 4px rgba(14, 166, 107, 0.45));
}
</style>
