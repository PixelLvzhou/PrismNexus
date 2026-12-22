<template>
  <section class="list-panel">
    <div class="list-search">
      <svg viewBox="0 0 24 24" class="search-icon" aria-hidden="true">
        <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
      </svg>
      <input
        v-model="searchQuery"
        type="text"
        placeholder="搜索会话"
        spellcheck="false"
      />
      <button v-if="searchQuery" class="clear-btn" title="清空" @click="searchQuery = ''">×</button>
    </div>

    <div v-if="chatError" class="error-banner">{{ chatError }}</div>

    <div ref="scrollRef" class="conv-scroll">
      <span
        v-show="indicator.visible"
        class="conv-indicator"
        :class="{ animated, visible: indicator.visible }"
        :style="{
          top: `${indicator.top}px`,
          left: `${indicator.left}px`,
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
        }"
        aria-hidden="true"
      ></span>

      <div v-if="conversationsLoading" class="list-empty"><Loader /></div>

      <button
        v-for="conversation in filteredConversations"
        :key="conversation.id"
        :data-conv-id="conversation.id"
        class="conv-item"
        :class="{ active: activeConversationId === conversation.id }"
        @click="selectConversation(conversation.id)"
        @contextmenu.prevent="openContextMenu($event, conversation)"
      >
        <ChatGroupAvatar
          v-if="conversation.type === 'group'"
          :name="conversation.title"
          :avatar-url="conversation.avatarUrl"
          :size="50"
        />
        <ChatAvatar
          v-else-if="conversation.peer"
          :user="conversation.peer"
          :size="50"
          show-status
        />

        <div class="conv-main">
          <div class="conv-top">
            <span class="conv-name">{{ conversation.title }}</span>
            <span class="conv-time">{{ formatListTime(conversation.lastMessageAt) }}</span>
          </div>
          <div class="conv-bottom">
            <span class="conv-last">{{ lastPreview(conversation) }}</span>
            <span
              v-if="conversation.unread > 0"
              class="conv-unread"
              :class="{ 'is-dot': conversation.unread === 1 }"
            >
              {{ conversation.unread > 1 ? (conversation.unread > 99 ? '99+' : conversation.unread) : '' }}
            </span>
          </div>
        </div>
      </button>

      <div v-if="!conversationsLoading && filteredConversations.length === 0" class="list-empty">
        {{ searchQuery ? '没有找到相关会话' : '暂无会话，去通讯录开始聊天' }}
      </div>
    </div>

    <ChatContextMenu
      :visible="menuVisible"
      :x="menuX"
      :y="menuY"
      :items="menuItems"
      @close="menuVisible = false"
      @select="handleMenuSelect"
    />
  </section>
</template>

<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import ChatContextMenu, { type ContextMenuItem } from './ChatContextMenu.vue';
import { useChatStore, type ChatConversation } from '@/composables/useChatStore';
import { formatListTime } from '@/utils/chatTime';
import Loader from '@/components/Loader.vue';

const {
  searchQuery,
  activeConversationId,
  filteredConversations,
  conversationsLoading,
  chatError,
  selectConversation,
  hideConversation,
  deleteConversation,
} = useChatStore();

const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const menuConversation = ref<ChatConversation | null>(null);
const menuItems: ContextMenuItem[] = [
  { key: 'hide', label: '隐藏当前会话' },
  { key: 'delete', label: '删除当前会话', danger: true },
];

const openContextMenu = (event: MouseEvent, conversation: ChatConversation) => {
  menuConversation.value = conversation;
  menuX.value = event.clientX;
  menuY.value = event.clientY;
  menuVisible.value = true;
};

const handleMenuSelect = async (key: string) => {
  if (!menuConversation.value) return;
  if (key === 'hide') {
    await hideConversation(menuConversation.value.id);
  } else if (key === 'delete') {
    await deleteConversation(menuConversation.value.id);
  }
};

const lastPreview = (conversation: ChatConversation) => {
  if (!conversation.lastMessage) return '开始聊天吧';
  if (conversation.type === 'group' && conversation.lastMessageSenderName) {
    return `${conversation.lastMessageSenderName}: ${conversation.lastMessage}`;
  }
  return conversation.lastMessage;
};

/* ============ 选中高亮滑动指示器 ============ */
const scrollRef = ref<HTMLElement | null>(null);
const indicator = reactive({ top: 0, left: 0, width: 0, height: 0, visible: false });
const animated = ref(false);
let resizeObserver: ResizeObserver | null = null;

// 测量当前选中项的位置，指示器随列表变化/滚动重新贴合
const syncIndicator = () => {
  const id = activeConversationId.value;
  const el = id === null || !scrollRef.value
    ? null
    : scrollRef.value.querySelector<HTMLElement>(`[data-conv-id="${id}"]`);
  if (!el) {
    indicator.visible = false;
    return;
  }
  indicator.top = el.offsetTop;
  indicator.left = el.offsetLeft;
  indicator.width = el.offsetWidth;
  indicator.height = el.offsetHeight;
  indicator.visible = true;
};

watch(
  () => [
    activeConversationId.value,
    conversationsLoading.value,
    filteredConversations.value.map((conversation) => conversation.id).join(','),
  ],
  async () => {
    await nextTick();
    syncIndicator();
  },
  { immediate: true }
);

onMounted(() => {
  syncIndicator();
  // 首帧定位完成后再开启过渡，避免初始渲染时从 0 位滑入
  requestAnimationFrame(() => {
    syncIndicator();
    animated.value = true;
  });
  resizeObserver = new ResizeObserver(() => syncIndicator());
  if (scrollRef.value) resizeObserver.observe(scrollRef.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<style scoped>
/* 会话列表栏：透明内容区，由父级统一卡片承载边框 */
.list-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  flex-shrink: 0;
  min-height: 0;
  min-width: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  overflow: hidden;
}

.list-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  /* 垂直方向居中于头部行，与左侧 logo 中心线对齐 */
  margin: calc((var(--sidebar-header-height, 88px) - 36px) / 2) 16px;
  padding: 0 12px;
  flex-shrink: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--chat-search-bg);
}

.search-icon {
  width: 20px;
  height: 20px;
  fill: var(--theme-text-muted);
  flex-shrink: 0;
}

.list-search input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 8px;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 15px;
  outline: none;
}

.list-search input::placeholder {
  color: var(--theme-text-muted);
}

.clear-btn {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.clear-btn:hover {
  color: var(--theme-primary-text);
}

.error-banner {
  padding: 8px 16px;
  flex-shrink: 0;
  background: rgba(239, 68, 68, 0.12);
  border-bottom: 1px solid rgba(239, 68, 68, 0.3);
  color: #ef4444;
  font-size: 13px;
}

.conv-scroll {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* 选中高亮块：平滑位移到新选中项 */
.conv-indicator {
  position: absolute;
  z-index: 0;
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  box-shadow: var(--theme-shadow-l1);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.conv-indicator.animated {
  transition: top 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              left 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              height 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              opacity 0.15s ease;
}

.conv-indicator.visible {
  opacity: 1;
}

.conv-scroll::-webkit-scrollbar {
  width: 5px;
}

.conv-scroll::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

.conv-item {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  width: calc(100% - 12px);
  margin: 2px 6px;
  padding: 10px 12px;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--theme-transition-fast) ease,
              box-shadow var(--theme-transition-fast) ease;
}

.conv-item:hover:not(.active) {
  background: var(--theme-hover);
  box-shadow: var(--theme-shadow-l1);
}

/* 选中态：背景由滑动指示器承载，仅保留文字配色 */
.conv-item.active {
  background: transparent;
}

.conv-item.active .conv-name,
.conv-item.active .conv-last,
.conv-item.active .conv-time {
  color: var(--theme-button-text);
}

.conv-item.active .conv-last,
.conv-item.active .conv-time {
  opacity: 0.75;
}

.conv-item.active .conv-unread {
  background: var(--theme-button-text);
  color: var(--theme-primary-text);
}

.conv-main {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
  min-width: 0;
}

.conv-top,
.conv-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.conv-name {
  color: var(--theme-text);
  font-size: 14px;
  font-weight: var(--theme-font-title);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-time {
  color: var(--theme-text-muted);
  font-size: 11px;
  font-weight: var(--theme-font-caption);
  flex-shrink: 0;
}

.conv-last {
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: var(--theme-font-body);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 未读标记：=1 小圆点，>1 数字胶囊 */
.conv-unread {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--theme-radius);
  background: var(--theme-primary);
  color: var(--theme-button-text);
  font-size: 10px;
  font-weight: var(--theme-font-heading);
  flex-shrink: 0;
}

.conv-unread.is-dot {
  width: 6px;
  height: 6px;
  min-width: 0;
  padding: 0;
  border-radius: 50%;
}

.list-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  padding: 0 16px;
  color: var(--theme-text-muted);
  font-size: 14px;
  text-align: center;
}
</style>
