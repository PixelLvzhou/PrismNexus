import { ref, computed, nextTick } from "vue";

export const THEME_KEY = "prism-nexus-theme";

// 主题配置：仅保留黑绿暗色与浅色两套
export const themes = {
  安全辉光: {
    primary: "#5fcd98",
    primaryText: "#5fcd98",
    darkerPrimary: "#1a5c3a",
    secondary: "#c0c5ce",
    background: "#121212",
    surface: "#000000",
    surfaceMuted: "#1a1a1a",
    surfaceGlass: "rgba(0, 0, 0, 0.5)",
    text: "#ffffff",
    textMuted: "#888888",
    border: "rgba(255, 255, 255, 0.14)",
    hover: "rgba(255, 255, 255, 0.08)",
    overlay: "rgba(0, 0, 0, 0.7)",
    shadow: "0 4px 12px rgba(0, 0, 0, 0.6)",
    glow: "0 0 12px rgba(95, 205, 152, 0.35)",
    primarySoft: "rgba(95, 205, 152, 0.18)",
    gridColor: "rgba(128, 128, 128, 0.1)",
    particleBase: "#3c3c3c",
    buttonText: "#000000",
    scheme: "dark",
  },
  晨曦浅色: {
    primary: "#03dc6c",
    primaryText: "#007a45",
    darkerPrimary: "#006b3c",
    secondary: "#4b5563",
    background: "#ffffff",
    surface: "#ffffff",
    surfaceMuted: "#eef2ef",
    surfaceGlass: "rgba(255, 255, 255, 0.78)",
    text: "#1a1f1c",
    textMuted: "#6b7280",
    border: "#d9e0db",
    hover: "rgba(3, 220, 108, 0.1)",
    overlay: "rgba(16, 24, 20, 0.35)",
    shadow: "0 4px 16px rgba(16, 24, 20, 0.12)",
    glow: "0 0 14px rgba(3, 220, 108, 0.35)",
    primarySoft: "rgba(3, 220, 108, 0.18)",
    gridColor: "rgba(16, 24, 20, 0.06)",
    particleBase: "#9aa39d",
    buttonText: "#00331f",
    scheme: "light",
  },
} as const;

export type ThemeName = keyof typeof themes;
export type ThemeColors = (typeof themes)[ThemeName];

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    ready: Promise<void>;
  };
};

export const themeList = Object.keys(themes) as ThemeName[];

export const isThemeName = (value: string | null): value is ThemeName =>
  value !== null && Object.prototype.hasOwnProperty.call(themes, value);

const resolveTheme = (saved: string | null): ThemeName =>
  isThemeName(saved) ? saved : "安全辉光";

// 全局共享的主题状态
const savedTheme = localStorage.getItem(THEME_KEY);
const currentTheme = ref<ThemeName>(resolveTheme(savedTheme));

// 旧主题名或非法值统一回退到暗色，并回写 localStorage
if (savedTheme !== currentTheme.value) {
  localStorage.setItem(THEME_KEY, currentTheme.value);
}

const showThemeMenu = ref(false);
let menuTimer: number | null = null;

export function useTheme() {
  // 显示主题菜单
  const showMenu = () => {
    if (menuTimer) {
      clearTimeout(menuTimer);
      menuTimer = null;
    }
    showThemeMenu.value = true;
  };

  // 隐藏主题菜单
  const hideMenu = () => {
    menuTimer = window.setTimeout(() => {
      showThemeMenu.value = false;
    }, 300);
  };

  // 切换主题菜单显示状态
  const toggleThemeMenu = () => {
    showThemeMenu.value = !showThemeMenu.value;
  };

  // 关闭主题菜单
  const closeThemeMenu = () => {
    showThemeMenu.value = false;
  };

  // 当前主题颜色
  const themeColors = computed<ThemeColors>(() => {
    return themes[currentTheme.value];
  });

  // 切换主题
  const switchTheme = (theme: ThemeName, origin?: ThemeTransitionOrigin) => {
    if (!isThemeName(theme) || currentTheme.value === theme) return;

    const applyTheme = async () => {
      currentTheme.value = theme;
      localStorage.setItem(THEME_KEY, theme);
      await nextTick();
    };

    const doc = document as ViewTransitionDocument;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!origin || !doc.startViewTransition || reduceMotion) {
      void applyTheme();
      return;
    }

    const { x, y } = origin;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(applyTheme);
    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 550,
          easing: 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  };

  return {
    currentTheme,
    showThemeMenu,
    showMenu,
    hideMenu,
    toggleThemeMenu,
    closeThemeMenu,
    themeColors,
    switchTheme,
    themes,
    themeList,
  };
}
