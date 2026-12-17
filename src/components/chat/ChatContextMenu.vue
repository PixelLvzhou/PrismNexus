<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="context-layer"
      @click="emit('close')"
      @contextmenu.prevent="emit('close')"
    >
      <div class="context-menu" :style="menuStyle" @click.stop>
        <button
          v-for="item in items"
          :key="item.key"
          :class="['menu-item', { danger: item.danger }]"
          @click="choose(item.key)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script lang="ts">
export interface ContextMenuItem {
  key: string;
  label: string;
  danger?: boolean;
}
</script>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  visible: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'select', key: string): void;
}>();

const MENU_WIDTH = 150;
const ITEM_HEIGHT = 40;

const menuStyle = computed(() => {
  const height = props.items.length * ITEM_HEIGHT;
  const left = Math.max(8, Math.min(props.x, window.innerWidth - MENU_WIDTH - 8));
  const top = Math.max(8, Math.min(props.y, window.innerHeight - height - 8));
  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${MENU_WIDTH}px`,
  };
});

const choose = (key: string) => {
  emit('select', key);
  emit('close');
};
</script>

<style scoped>
.context-layer {
  position: fixed;
  inset: 0;
  z-index: 2200;
}

.context-menu {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  position: fixed;
  padding: 0;
  overflow: hidden;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
}

.menu-item {
  display: block;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.menu-item:hover,
.menu-item:focus-visible {
  outline: none;
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
}

.menu-item.danger {
  background: rgba(220, 38, 38, 0.1);
  color: #ef4444;
}

.menu-item.danger:hover,
.menu-item.danger:focus-visible {
  background: #dc2626;
  color: #fff;
}
</style>
