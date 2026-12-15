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

    <div class="conv-scroll">
      <div v-if="conversationsLoading" class="list-empty"><Loader /></div>

      <button
        v-for="conversation in filteredConversations"
        :key="conversation.id"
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
            <span v-if="conversation.unread > 0" class="conv-unread">
              {{ conversation.unread > 99 ? '99+' : conversation.unread }}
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
import { ref } from 'vue';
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
</script>

<style scoped>
.list-panel {
  display: flex;
  flex-direction: column;
  width: 368px;
  flex-shrink: 0;
  min-height: 0;
  background: var(--chat-list-bg);
  border-right: 1px solid var(--theme-border);
}

.list-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  margin: 14px;
  padding: 0 14px;
  flex-shrink: 0;
  border: 1px solid var(--chat-search-border);
  border-radius: 6px;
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
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.conv-scroll::-webkit-scrollbar {
  width: 5px;
}

.conv-scroll::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

.conv-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  border: none;
  border-bottom: 1px solid var(--chat-divider);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.conv-item:hover {
  background: var(--theme-hover);
}

.conv-item.active {
  background: var(--theme-primary-soft);
}

.conv-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 14px;
  bottom: 14px;
  width: 2px;
  background: var(--theme-primary);
}

.conv-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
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
  font-size: 16px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-time {
  color: var(--theme-text-muted);
  font-size: 12px;
  flex-shrink: 0;
}

.conv-last {
  color: var(--theme-text-muted);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-unread {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.list-empty {
  padding: 40px 16px;
  color: var(--theme-text-muted);
  font-size: 14px;
  text-align: center;
}
</style>
