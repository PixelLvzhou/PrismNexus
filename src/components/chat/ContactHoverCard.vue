<template>
  <Teleport to="body">
    <article
      v-if="visible && user"
      ref="cardRef"
      class="contact-hover-card"
      :class="{ dragging, 'is-self': isSelf }"
      :style="cardStyle"
      role="dialog"
      aria-label="联系人资料"
      @pointerdown="startDrag"
      @pointermove="dragCard"
      @pointerup="stopDrag"
      @pointercancel="stopDrag"
    >
      <div class="card-body">
        <header class="card-head">
          <ChatAvatar :user="user" :size="64" />
          <div class="identity">
            <strong class="contact-name" :title="displayName">{{ displayName }}</strong>
            <span class="contact-account" :title="account">绿洲handle：{{ account }}</span>
          </div>
        </header>

        <section v-if="!isSelf" class="info-section">
          <h3>资料</h3>
          <div class="card-info">
            <span class="info-label">备注</span>
            <p class="info-value">{{ user.remark || '暂无' }}</p>
          </div>
        </section>

        <section class="info-section">
          <h3>更多信息</h3>
          <div class="card-info">
            <span class="info-label">个性签名</span>
            <p class="info-value">{{ user.bio || '暂无' }}</p>
          </div>
          <div v-if="!isSelf && hasFriendSince" class="card-info">
            <span class="info-label">添加时间</span>
            <p class="info-value">{{ friendSince }}</p>
          </div>
        </section>
      </div>

      <button v-if="!isSelf" class="message-button" @click="emit('message', user)">发消息</button>
    </article>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import type { ChatUser } from '@/composables/useChatStore';

const props = withDefaults(defineProps<{
  visible: boolean;
  user: ChatUser | null;
  currentUserId: number;
  x?: number;
  y?: number;
}>(), {
  x: 0,
  y: 0,
});

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'message', user: ChatUser): void;
}>();

const VIEWPORT_GAP = 12;
const cardRef = ref<HTMLElement | null>(null);
const position = ref({ x: VIEWPORT_GAP, y: VIEWPORT_GAP });
const dragging = ref(false);
let activePointerId: number | null = null;
let dragOffset = { x: 0, y: 0 };

const isSelf = computed(() => props.user?.id === props.currentUserId);
// 名片固定展示原本名称，备注只在「备注」一栏中体现
const displayName = computed(() => props.user?.username || '未知用户');
const account = computed(() => props.user?.account || String(props.user?.id || '未知'));
const friendSince = computed(() => props.user?.friendSince?.slice(0, 10) || '');
// 非好友关系不展示添加时间
const hasFriendSince = computed(() => Boolean(props.user?.friendSince));
const cardStyle = computed(() => ({
  left: `${position.value.x}px`,
  top: `${position.value.y}px`,
}));

const clampPosition = (x: number, y: number) => {
  const width = cardRef.value?.offsetWidth || Math.min(300, window.innerWidth - VIEWPORT_GAP * 2);
  const height = cardRef.value?.offsetHeight || 220;
  const maxX = Math.max(VIEWPORT_GAP, window.innerWidth - width - VIEWPORT_GAP);
  const maxY = Math.max(VIEWPORT_GAP, window.innerHeight - height - VIEWPORT_GAP);
  return {
    x: Math.min(Math.max(VIEWPORT_GAP, x), maxX),
    y: Math.min(Math.max(VIEWPORT_GAP, y), maxY),
  };
};

const placeNearTrigger = () => {
  position.value = clampPosition(props.x + VIEWPORT_GAP, props.y + VIEWPORT_GAP);
};

watch(
  () => [props.visible, props.x, props.y, props.user?.id],
  () => {
    if (!props.visible) return;
    placeNearTrigger();
    nextTick(placeNearTrigger);
  },
  { immediate: true }
);

const handleOutsidePointer = (event: PointerEvent) => {
  if (!props.visible) return;
  const target = event.target;
  if (target instanceof Node && cardRef.value?.contains(target)) return;
  emit('close');
};

const handleResize = () => {
  if (props.visible) {
    position.value = clampPosition(position.value.x, position.value.y);
  }
};

const startDrag = (event: PointerEvent) => {
  const target = event.target;
  if (
    event.button !== 0 ||
    (target instanceof Element && target.closest('button, input, textarea, a'))
  ) {
    return;
  }

  const card = cardRef.value;
  if (!card) return;
  activePointerId = event.pointerId;
  dragging.value = true;
  dragOffset = {
    x: event.clientX - position.value.x,
    y: event.clientY - position.value.y,
  };
  card.setPointerCapture(event.pointerId);
  event.preventDefault();
};

const dragCard = (event: PointerEvent) => {
  if (!dragging.value || event.pointerId !== activePointerId) return;
  position.value = clampPosition(
    event.clientX - dragOffset.x,
    event.clientY - dragOffset.y
  );
};

const stopDrag = (event: PointerEvent) => {
  if (event.pointerId !== activePointerId) return;
  dragging.value = false;
  activePointerId = null;
  const card = cardRef.value;
  if (card?.hasPointerCapture(event.pointerId)) {
    card.releasePointerCapture(event.pointerId);
  }
};

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer);
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  document.removeEventListener('pointerdown', handleOutsidePointer);
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
.contact-hover-card {
  --theme-radius: 4px;
  --card-text: #202124;
  --card-muted: #6f7473;
  --card-border: #e5e7eb;

  position: fixed;
  z-index: 2300;
  display: flex;
  flex-direction: column;
  width: min(300px, calc(100vw - 24px));
  height: 390px;
  max-height: calc(100vh - 24px);
  overflow: hidden;
  padding: 20px;
  border: 1px solid var(--card-border);
  border-radius: var(--theme-radius);
  background: #ffffff;
  box-shadow: var(--theme-panel-shadow);
  color: var(--card-text);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.contact-hover-card.dragging {
  cursor: grabbing;
}

:global([data-theme='dark'] .contact-hover-card) {
  --card-text: var(--theme-text);
  --card-muted: var(--theme-text-muted);
  --card-border: var(--theme-panel-border);

  background: var(--theme-panel-surface);
}

.contact-hover-card.is-self {
  height: auto;
}

.card-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding-bottom: 18px;
}

.identity {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.contact-name {
  overflow: hidden;
  color: var(--card-text);
  font-size: 18px;
  font-weight: var(--theme-font-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-account {
  overflow: hidden;
  color: var(--card-muted);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-section {
  padding: 14px 0;
  border-bottom: 1px solid var(--card-border);
}

/* 最后一个分类不显示底部分割线 */
.info-section:last-of-type {
  border-bottom: none;
}

.info-section h3 {
  margin: 0 0 8px;
  color: var(--card-muted);
  font-size: 13px;
  font-weight: var(--theme-font-title);
}

.card-info {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
  padding: 4px 0;
}

.card-info + .card-info {
  margin-top: 8px;
}

.info-label {
  color: var(--card-muted);
  font-size: 13px;
  line-height: 20px;
}

.info-value {
  min-width: 0;
  margin: 0;
  color: var(--card-text);
  font-size: 14px;
  line-height: 20px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.message-button {
  flex-shrink: 0;
  width: 100%;
  height: 38px;
  margin: 20px 0 0;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  box-shadow: var(--theme-shadow-l1);
  color: var(--theme-button-text);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  touch-action: manipulation;
}

.message-button:hover {
  box-shadow: var(--theme-shadow-l2);
}

@media (max-width: 640px) {
  .contact-hover-card {
    padding: 16px;
  }

  .card-head {
    gap: 12px;
    padding-bottom: 14px;
  }

  .contact-name {
    font-size: 16px;
  }
}
</style>
