<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="viewerRef"
      class="image-preview-mask"
      @click.self="close"
      @wheel.prevent="handleWheel"
    >
      <div class="preview-toolbar" @click.stop @mousedown.stop>
        <button class="preview-tool" title="旋转" @click="rotate">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15.55 5.55 11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11a7.9 7.9 0 0 0-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.91v2.02c1.42-.28 2.72-.94 3.79-1.86l-1.44-1.45c-.7.56-1.5.96-2.35 1.29zm3.34-3.38 1.44 1.44A7.9 7.9 0 0 0 19.93 12h-2.02c-.14.88-.5 1.71-1.04 2.47z" />
          </svg>
        </button>
        <button class="preview-tool close" title="关闭" @click="close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>
      </div>

      <img
        :src="src"
        alt="图片预览"
        draggable="false"
        :style="imageStyle"
        @mousedown.prevent="startDrag"
        @click.stop="handleImageClick"
      />

      <div class="preview-hint">滚轮缩放 · 拖动移动</div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps<{
  visible: boolean;
  src: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const viewerRef = ref<HTMLElement | null>(null);
const scale = ref(1);
const rotation = ref(0);
const offset = ref({ x: 0, y: 0 });

let dragging = false;
let dragMoved = false;
let dragStart = { x: 0, y: 0 };
let dragOrigin = { x: 0, y: 0 };

const imageStyle = computed(() => ({
  transform: `translate(${offset.value.x}px, ${offset.value.y}px) scale(${scale.value}) rotate(${rotation.value}deg)`,
}));

const close = () => {
  emit('update:visible', false);
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    close();
  }
};

const rotate = () => {
  rotation.value = (rotation.value + 90) % 360;
};

const handleWheel = (event: WheelEvent) => {
  const viewer = viewerRef.value;
  if (!viewer) return;

  const rect = viewer.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const pointerX = event.clientX - centerX;
  const pointerY = event.clientY - centerY;

  const factor = event.deltaY < 0 ? 1.1 : 0.9;
  const nextScale = Math.min(4, Math.max(0.5, scale.value * factor));
  const ratio = nextScale / scale.value;

  offset.value = {
    x: pointerX - (pointerX - offset.value.x) * ratio,
    y: pointerY - (pointerY - offset.value.y) * ratio,
  };
  scale.value = nextScale;
};

const handleDrag = (event: MouseEvent) => {
  if (!dragging) return;

  const deltaX = event.clientX - dragStart.x;
  const deltaY = event.clientY - dragStart.y;

  if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
    dragMoved = true;
  }

  offset.value = {
    x: dragOrigin.x + deltaX,
    y: dragOrigin.y + deltaY,
  };
};

const stopDrag = () => {
  dragging = false;
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
};

const startDrag = (event: MouseEvent) => {
  dragging = true;
  dragMoved = false;
  dragStart = { x: event.clientX, y: event.clientY };
  dragOrigin = { ...offset.value };
  document.addEventListener('mousemove', handleDrag);
  document.addEventListener('mouseup', stopDrag);
};

const handleImageClick = () => {
  if (!dragMoved) {
    close();
  }
};

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      scale.value = 1;
      rotation.value = 0;
      offset.value = { x: 0, y: 0 };
      dragMoved = false;
      document.addEventListener('keydown', handleKeydown);
    } else {
      document.removeEventListener('keydown', handleKeydown);
    }
  }
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
});
</script>

<style scoped>
.image-preview-mask {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 24px;
  background: var(--theme-overlay);
  animation: mask-in 0.18s ease;
}

.preview-toolbar {
  position: absolute;
  top: 20px;
  right: 24px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
}

.preview-tool {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.preview-tool:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.preview-tool.close:hover {
  background: #e5484d;
  color: #fff;
}

.preview-tool svg {
  width: 17px;
  height: 17px;
  fill: currentColor;
}

.image-preview-mask img {
  max-width: 88vw;
  max-height: 84vh;
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-shadow-l4);
  cursor: grab;
  user-select: none;
  transform-origin: center center;
  will-change: transform;
  animation: image-in 0.2s ease;
}

.image-preview-mask img:active {
  cursor: grabbing;
}

.preview-hint {
  position: absolute;
  bottom: 22px;
  left: 50%;
  padding: 5px 12px;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  color: var(--theme-text-muted);
  font-size: 12px;
  letter-spacing: 0.02em;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  transform: translateX(-50%);
}

@keyframes mask-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes image-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
