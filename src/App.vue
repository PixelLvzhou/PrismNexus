<template>
  <div class="min-h-screen">
    <main class="transition-container">
      <Transition name="fade-slide" mode="out-in">
        <router-view :key="$route.matched[0]?.name || $route.name" />
      </Transition>
    </main>
  </div>
</template>

<script setup lang="ts">
import { watch, onMounted, onUnmounted } from 'vue';
import { useTheme, type ThemeColors } from './composables/useTheme';
import { useUserStore } from './composables/useUserStore';
import request from './utils/request';

const { themeColors, currentTheme } = useTheme();
const { initUserInfo } = useUserStore();

const VAR_MAP: Record<Exclude<keyof ThemeColors, 'scheme'>, string> = {
  primary: '--theme-primary',
  primaryText: '--theme-primary-text',
  darkerPrimary: '--theme-darker-primary',
  secondary: '--theme-secondary',
  background: '--theme-background',
  surface: '--theme-surface',
  surfaceMuted: '--theme-surface-muted',
  surfaceGlass: '--theme-surface-glass',
  text: '--theme-text',
  textMuted: '--theme-text-muted',
  border: '--theme-border',
  hover: '--theme-hover',
  overlay: '--theme-overlay',
  shadow: '--theme-shadow',
  glow: '--theme-glow',
  primarySoft: '--theme-primary-soft',
  gridColor: '--theme-grid-color',
  particleBase: '--theme-particle',
  buttonText: '--theme-button-text',
};

const updateCssVariables = () => {
  const colors = themeColors.value;
  const root = document.documentElement;

  (Object.keys(VAR_MAP) as Array<keyof typeof VAR_MAP>).forEach((key) => {
    root.style.setProperty(VAR_MAP[key], colors[key]);
  });

  root.dataset.theme = colors.scheme;
  root.style.colorScheme = colors.scheme;
  root.style.backgroundColor = colors.background;
};

let sessionCheckTimer: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  const token = localStorage.getItem('token');
  if (token) {
    await initUserInfo();

    // 定期校验会话，账号在其他设备登录时可及时被踢下线
    sessionCheckTimer = setInterval(async () => {
      if (!localStorage.getItem('token')) return;
      try {
        await request('/api/auth/me', { method: 'GET' });
      } catch {
        // 401 已由请求拦截器统一处理（清理 token 并跳转登录页）
      }
    }, 30 * 1000);
  }
});

onUnmounted(() => {
  if (sessionCheckTimer) {
    clearInterval(sessionCheckTimer);
    sessionCheckTimer = null;
  }
});

watch(currentTheme, () => {
  updateCssVariables();
}, { immediate: true });
</script>

<style>
/* 全局样式重置 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
    Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background-color: var(--theme-background);
  color: var(--theme-text);
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.3s ease-out;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(20px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-20px);
}
</style>
