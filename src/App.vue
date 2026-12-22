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
  // —— 色彩（原有）——
  primary: '--theme-primary',
  primaryBright: '--theme-primary-bright',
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
  bubble: '--theme-bubble',
  // —— 柔和凸起卡片（聊天室模块区块）——
  panelSurface: '--theme-panel-surface',
  panelBorder: '--theme-panel-border',
  panelShadow: '--theme-panel-shadow',
  // —— 阴影分级 Level1~Level4 ——
  shadowL1: '--theme-shadow-l1',
  shadowL2: '--theme-shadow-l2',
  shadowL3: '--theme-shadow-l3',
  shadowL4: '--theme-shadow-l4',
  // —— 消息气泡专用阴影 ——
  bubbleShadow: '--theme-bubble-shadow',
  bubbleShadowHover: '--theme-bubble-shadow-hover',
  // —— 渐变 token ——
  gradientPrimary: '--theme-gradient-primary',
  gradientPrimaryHover: '--theme-gradient-primary-hover',
  gradientSelected: '--theme-gradient-selected',
  gradientSelfBubble: '--theme-gradient-self-bubble',
  gradientLogo: '--theme-gradient-logo',
  // —— 字重语义 token ——
  fontWeightTitle: '--theme-font-title',
  fontWeightHeading: '--theme-font-heading',
  fontWeightBody: '--theme-font-body',
  fontWeightCaption: '--theme-font-caption',
  // —— 圆角（全局固定 3px）——
  radius: '--theme-radius',
  // —— 过渡时长 ——
  transitionFast: '--theme-transition-fast',
  transitionNormal: '--theme-transition-normal',
  transitionSlow: '--theme-transition-slow',
  // —— 间距 ——
  spacingXs: '--theme-spacing-xs',
  spacingSm: '--theme-spacing-sm',
  spacingMd: '--theme-spacing-md',
  spacingLg: '--theme-spacing-lg',
  spacingXl: '--theme-spacing-xl',
  spacingXxl: '--theme-spacing-xxl',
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

/* 聊天页搜索框底色（浅色主题 / 深色主题各一档固定色） */
:root {
  --chat-search-bg: #e6e6e8;
}

:root[data-theme='dark'] {
  --chat-search-bg: #454547;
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
