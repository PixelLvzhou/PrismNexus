<template>
  <div class="loader-wrap">
    <div class="loader"></div>
    <span v-if="text" class="loader-text">{{ text }}</span>
  </div>
</template>

<script setup lang="ts">
import { useTheme } from '@/composables/useTheme';

defineProps<{
  text?: string;
}>();

const { themeColors } = useTheme();
</script>

<style scoped>
.loader-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.loader {
  position: relative;
  width: 300px;
  max-width: 100%;
  height: 3px;
  background: linear-gradient(to right, transparent, v-bind('themeColors.primary'), transparent);
  overflow: hidden;
}

.loader::after {
  content: '';
  position: absolute;
  translate: -200px 0;
  width: 150px;
  height: 100%;
  background: linear-gradient(to right, transparent, var(--theme-surface), transparent);
  animation: loader-slide 1s infinite;
}

.loader-text {
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--theme-text-muted);
}

@keyframes loader-slide {
  100% {
    translate: 300px 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loader::after {
    animation: none;
    opacity: 0.6;
  }
}
</style>
