// ------------------------------------------------------------------
// 姓名柔和强调色分配工具
// 设计目标：给不同联系人分配稳定的柔和强调色，避免高饱和彩虹色。
// 颜色集合在深色/浅色主题下各有独立版本，保证对比度与可读性。
// 使用方式：toneFor(name) → HSL 颜色字符串（直接用作 CSS color）
// ------------------------------------------------------------------

// 深色主题强调色（低饱和、柔和、避免刺眼）
const DARK_TONES = [
  'hsl(168 55% 58%)',  // 青绿（与主题主色同系，不冲突）
  'hsl(203 58% 60%)',  // 蓝青
  'hsl(19 72% 62%)',   // 暖琥珀
  'hsl(280 45% 62%)',  // 柔紫
  'hsl(340 55% 62%)',  // 柔玫
  'hsl(45 68% 60%)',   // 金橙
  'hsl(145 50% 55%)',  // 薄荷绿
  'hsl(220 52% 62%)',  // 雾霾蓝
];

// 浅色主题强调色（更深一些保证对比度，避免发灰）
const LIGHT_TONES = [
  'hsl(172 62% 38%)',  // 青绿
  'hsl(203 58% 42%)',  // 蓝青
  'hsl(18 68% 42%)',   // 暖琥珀
  'hsl(280 42% 42%)',  // 柔紫
  'hsl(340 52% 42%)',  // 柔玫
  'hsl(45 62% 40%)',   // 金橙
  'hsl(145 48% 38%)',  // 薄荷绿
  'hsl(220 50% 42%)',  // 雾霾蓝
];

const TONE_COUNT = DARK_TONES.length;

// 消息发送人名称专用：高饱和版本，保证在气泡上方具备清晰的视觉层级
const VIVID_DARK_TONES = [
  'hsl(168 92% 68%)',  // 青绿
  'hsl(203 94% 72%)',  // 蓝青
  'hsl(22 96% 72%)',   // 暖琥珀
  'hsl(283 82% 76%)',  // 亮紫
  'hsl(340 90% 74%)',  // 玫红
  'hsl(45 96% 66%)',   // 金橙
  'hsl(145 80% 62%)',  // 薄荷绿
  'hsl(220 90% 74%)',  // 亮雾蓝
];

const VIVID_LIGHT_TONES = [
  'hsl(168 90% 34%)',  // 青绿
  'hsl(203 94% 44%)',  // 蓝青
  'hsl(18 94% 46%)',   // 暖琥珀
  'hsl(285 74% 48%)',  // 亮紫
  'hsl(340 88% 46%)',  // 玫红
  'hsl(43 92% 36%)',   // 金橙（保持可读对比度）
  'hsl(145 82% 33%)',  // 薄荷绿
  'hsl(220 92% 48%)',  // 亮雾蓝
];

/** 字符串稳定 hash（djb2 变体），返回 32 位正整数 */
function hash(str: string): number {
  let h = 5381 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** 判断当前主题是深色还是浅色（从根元素 --theme-scheme 或 class 推断） */
function currentIsDark(): boolean {
  const html = document.documentElement;
  const scheme = getComputedStyle(html).getPropertyValue('--theme-scheme').trim();
  if (scheme === 'dark') return true;
  if (scheme === 'light') return false;
  // 兜底：看 background 亮度
  const bg = getComputedStyle(html).getPropertyValue('--theme-background').trim();
  if (bg.startsWith('#') && bg.length === 7) {
    const hex = bg.slice(1);
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }
  return true;
}

/**
 * 给任意名字分配一个稳定的柔和强调色
 * @param name 联系人/成员名称
 * @returns HSL 颜色字符串，可直接用作 CSS color / fill
 */
export function toneFor(name: string | null | undefined): string {
  if (!name) return 'var(--theme-primary-text)';
  const pool = currentIsDark() ? DARK_TONES : LIGHT_TONES;
  const idx = hash(name) % TONE_COUNT;
  return pool[idx] ?? 'var(--theme-primary-text)';
}

/**
 * 消息发送人名称使用的高饱和强调色
 * 与 toneFor 使用同一套 hash 索引，保证同一用户在列表与消息流中色相一致
 */
export function vividToneFor(name: string | null | undefined): string {
  if (!name) return 'var(--theme-primary-text)';
  const pool = currentIsDark() ? VIVID_DARK_TONES : VIVID_LIGHT_TONES;
  const idx = hash(name) % TONE_COUNT;
  return pool[idx] ?? 'var(--theme-primary-text)';
}

/**
 * 批量生成带强调色映射的列表项，用于 computed 属性里一次性返回
 */
export function withTone<T extends { username: string }>(items: T[]): Array<T & { _tone: string }> {
  return items.map((item) => ({
    ...item,
    _tone: toneFor(item.username),
  }));
}
