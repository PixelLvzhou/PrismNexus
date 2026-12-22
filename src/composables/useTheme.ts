import { ref, computed, nextTick } from "vue";

export const THEME_KEY = "prism-nexus-theme";

// ------------------------------------------------------------------
// 主题配置（两套）—— 颜色 + 阴影分级 + 渐变 + 字重 + 间距 + 过渡 + 圆角
// 阴影设计原则：柔和大模糊低透明度，拒绝厚重硬阴影
//   Level1：列表项、轻 hover 表层
//   Level2：输入框、消息气泡、普通卡片
//   Level3：侧边详情面板、悬浮浮层
//   Level4：弹出菜单、表情选择器、模态弹窗
// 渐变设计原则：克制使用，仅主按钮 / 己方气泡 / 列表选中态 / Logo
// ------------------------------------------------------------------
export const themes = {
  安全辉光: {
    // —— 色彩（原有 + 新增语义色）——
    primary: "#5fcd98",
    primaryBright: "#8ff5c2",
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
    // —— 语义气泡色（对方气泡渐变表层，与深色背景拉开层次）——
    bubble: "linear-gradient(135deg, #2b3f36 0%, #21322b 55%, #1a2822 100%)",
    // —— 柔和凸起卡片（聊天室区域卡片统一视觉：左上高光 + 右下投影）——
    panelSurface: "#080808",
    panelBorder: "rgba(255, 255, 255, 0.06)",
    panelShadow:
      "-10px -10px 26px rgba(255, 255, 255, 0.05), 12px 12px 30px rgba(0, 0, 0, 0.8), inset 1px 1px 0 rgba(255, 255, 255, 0.04), inset -1px -1px 0 rgba(0, 0, 0, 0.55)",
    // —— 阴影分级（柔和大模糊低透明度）——
    shadowL1: "0 1px 2px rgba(0, 0, 0, 0.3), 0 0 10px rgba(0, 0, 0, 0.15)",
    shadowL2: "0 2px 4px rgba(0, 0, 0, 0.25), 0 4px 16px rgba(0, 0, 0, 0.2)",
    shadowL3: "0 4px 8px rgba(0, 0, 0, 0.2), 0 8px 24px rgba(0, 0, 0, 0.25), 0 0 40px rgba(0, 0, 0, 0.15)",
    shadowL4: "0 6px 12px rgba(0, 0, 0, 0.25), 0 12px 32px rgba(0, 0, 0, 0.3), 0 0 48px rgba(0, 0, 0, 0.2)",
    // —— 消息气泡专用阴影（中性灰，不参与主题色着色）——
    bubbleShadow: "0 1px 2px rgba(0, 0, 0, 0.28), 0 6px 16px rgba(0, 0, 0, 0.22)",
    bubbleShadowHover: "0 2px 4px rgba(0, 0, 0, 0.3), 0 10px 24px rgba(0, 0, 0, 0.28)",
    // —— 渐变（柔和方向，主题主色系）——
    gradientPrimary: "linear-gradient(135deg, #5fcd98 0%, #3fa576 100%)",
    gradientPrimaryHover: "linear-gradient(135deg, #7de4ad 0%, #4bbf86 100%)",
    gradientSelected: "linear-gradient(135deg, rgba(95, 205, 152, 0.22) 0%, rgba(95, 205, 152, 0.14) 100%)",
    gradientSelfBubble: "linear-gradient(135deg, #74dda9 0%, #4cbd8d 50%, #35a074 100%)",
    gradientLogo: "linear-gradient(135deg, #5fcd98 0%, #8ff5c2 100%)",
    // —— 字重语义 token ——
    fontWeightTitle: "600",
    fontWeightHeading: "500",
    fontWeightBody: "400",
    fontWeightCaption: "400",
    // —— 圆角（全局固定 3px）——
    radius: "3px",
    // —— 过渡时长（ms）——
    transitionFast: "180ms",
    transitionNormal: "260ms",
    transitionSlow: "380ms",
    // —— 间距（px）——
    spacingXs: "4px",
    spacingSm: "8px",
    spacingMd: "12px",
    spacingLg: "16px",
    spacingXl: "20px",
    spacingXxl: "24px",
    scheme: "dark",
  },
  晨曦浅色: {
    // —— 色彩（原有 + 新增语义色）——
    primary: "#0ea66b",
    primaryBright: "#3ddc99",
    primaryText: "#0a7d4f",
    darkerPrimary: "#087a4b",
    secondary: "#5b6b62",
    background: "#ffffff",
    surface: "#ffffff",
    surfaceMuted: "#eef2ef",
    surfaceGlass: "rgba(255, 255, 255, 0.82)",
    text: "#16211b",
    textMuted: "#64756b",
    border: "#d8e8df",
    hover: "rgba(14, 166, 107, 0.1)",
    overlay: "rgba(12, 30, 22, 0.32)",
    shadow: "0 6px 20px rgba(12, 60, 38, 0.1)",
    glow: "0 0 14px rgba(14, 166, 107, 0.3)",
    primarySoft: "rgba(14, 166, 107, 0.16)",
    gridColor: "rgba(16, 24, 20, 0.06)",
    particleBase: "#a7bdb0",
    buttonText: "#ffffff",
    // —— 语义气泡色（对方气泡渐变表层，需在内凹卡片底色上保持可辨识）——
    bubble: "linear-gradient(135deg, #e7f2ec 0%, #d9ebe1 55%, #c9e2d5 100%)",
    // —— 柔和凸起卡片（聊天室区域卡片统一视觉：左上高光 + 右下投影）——
    panelSurface: "#f4f7f5",
    panelBorder: "rgba(12, 60, 38, 0.1)",
    panelShadow:
      "-10px -10px 26px rgba(255, 255, 255, 1), 12px 12px 30px rgba(12, 60, 38, 0.12), inset 1px 1px 0 rgba(255, 255, 255, 0.9), inset -1px -1px 0 rgba(12, 60, 38, 0.05)",
    // —— 阴影分级（柔和大模糊低透明度）——
    shadowL1: "0 1px 2px rgba(12, 60, 38, 0.06), 0 0 10px rgba(12, 60, 38, 0.04)",
    shadowL2: "0 2px 4px rgba(12, 60, 38, 0.08), 0 4px 14px rgba(12, 60, 38, 0.05)",
    shadowL3: "0 4px 8px rgba(12, 60, 38, 0.08), 0 8px 20px rgba(12, 60, 38, 0.06), 0 0 32px rgba(12, 60, 38, 0.04)",
    shadowL4: "0 6px 12px rgba(12, 60, 38, 0.1), 0 12px 28px rgba(12, 60, 38, 0.07), 0 0 40px rgba(12, 60, 38, 0.05)",
    // —— 消息气泡专用阴影（淡灰中性色，替代原偏绿阴影）——
    bubbleShadow: "0 1px 2px rgba(120, 128, 136, 0.14), 0 4px 14px rgba(120, 128, 136, 0.16)",
    bubbleShadowHover: "0 2px 4px rgba(120, 128, 136, 0.16), 0 8px 22px rgba(120, 128, 136, 0.22)",
    // —— 渐变（柔和方向，主题主色系）——
    gradientPrimary: "linear-gradient(135deg, #0ea66b 0%, #087a4b 100%)",
    gradientPrimaryHover: "linear-gradient(135deg, #14bf7a 0%, #0a8c56 100%)",
    gradientSelected: "linear-gradient(135deg, rgba(14, 166, 107, 0.18) 0%, rgba(14, 166, 107, 0.12) 100%)",
    gradientSelfBubble: "linear-gradient(135deg, #0a9660 0%, #07754a 52%, #05563a 100%)",
    gradientLogo: "linear-gradient(135deg, #0ea66b 0%, #3ddc99 100%)",
    // —— 字重语义 token ——
    fontWeightTitle: "600",
    fontWeightHeading: "500",
    fontWeightBody: "400",
    fontWeightCaption: "400",
    // —— 圆角（全局固定 3px）——
    radius: "3px",
    // —— 过渡时长（ms）——
    transitionFast: "180ms",
    transitionNormal: "260ms",
    transitionSlow: "380ms",
    // —— 间距（px）——
    spacingXs: "4px",
    spacingSm: "8px",
    spacingMd: "12px",
    spacingLg: "16px",
    spacingXl: "20px",
    spacingXxl: "24px",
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
