<template>
  <section
    class="base-panel"
    :class="[
      `base-panel--${variant}`,
      elevation ? `base-panel--elev-${elevation}` : '',
      {
        'base-panel--flat': flat,
        'base-panel--rounded': rounded,
      }
    ]"
  >
    <slot />
  </section>
</template>

<script setup lang="ts">
/**
 * 统一圆角容器
 * variant 决定背景层次，elevation 决定阴影等级（Level1~Level4），
 * 两者互相独立 —— 例如 variant="muted" + elevation="3" 就是深色表层配较深阴影，
 * 但一般业务层只会用 surface + elevation="2" / muted + elevation="1" 等常见组合。
 */
type Variant = 'surface' | 'muted' | 'glass' | 'transparent';
type Elevation = '1' | '2' | '3' | '4';

withDefaults(defineProps<{
  /** 背景层次 */
  variant?: Variant;
  /** 阴影等级 Level1~Level4，不指定则不投阴影 */
  elevation?: Elevation;
  /** 完全去掉圆角（极少见，用于贴合全屏容器） */
  flat?: boolean;
  /** 完全去掉圆角（别名 flat，二选一） */
  rounded?: boolean;
}>(), {
  variant: 'surface',
  flat: false,
  rounded: false,
});
</script>

<style scoped>
/* ============ 统一圆角容器 ============ */
.base-panel {
  --panel-radius: var(--theme-radius, 3px);
  --panel-transition: var(--theme-transition-normal, 260ms) ease;

  display: block;
  border-radius: var(--panel-radius);
  overflow: hidden;
  transition: box-shadow var(--panel-transition),
              background-color var(--panel-transition);
}

/* 无圆角（flat/rounded 任一为真） */
.base-panel--flat,
.base-panel--rounded {
  border-radius: 0;
}

/* ============ 背景层次 ============ */
.base-panel--surface { background: var(--theme-surface); }
.base-panel--muted   { background: var(--theme-surface-muted); }
.base-panel--glass   {
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.base-panel--transparent { background: transparent; }

/* ============ 阴影等级 Level1~Level4 ============ */
.base-panel--elev-1 { box-shadow: var(--theme-shadow-l1); }
.base-panel--elev-2 { box-shadow: var(--theme-shadow-l2); }
.base-panel--elev-3 { box-shadow: var(--theme-shadow-l3); }
.base-panel--elev-4 { box-shadow: var(--theme-shadow-l4); }
</style>
