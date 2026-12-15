<template>
  <div class="chat-page">
    <ChatRail
      :current-user="currentUser"
      :mode="mode"
      :total-unread="totalUnread"
      :pending-count="pendingIncomingCount"
      @update:mode="handleModeChange"
    />

    <ChatListPanel v-if="mode === 'messages'" />
    <ChatContactList v-else />

    <ChatWindow v-if="mode === 'messages'" :current-user="currentUser" />
    <ContactDetail v-else />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import ChatRail from '@/components/chat/ChatRail.vue';
import ChatListPanel from '@/components/chat/ChatListPanel.vue';
import ChatContactList from '@/components/chat/ChatContactList.vue';
import ChatWindow from '@/components/chat/ChatWindow.vue';
import ContactDetail from '@/components/chat/ContactDetail.vue';
import { useChatStore, type ChatMode, type ChatUser } from '@/composables/useChatStore';
import { connectChatSocket, disconnectChatSocket } from '@/composables/useChatSocket';
import { useUserStore } from '@/composables/useUserStore';

const {
  mode,
  setMode,
  totalUnread,
  pendingIncomingCount,
  initChatData,
  setCurrentUser,
} = useChatStore();
const { userInfo } = useUserStore();

const currentUser = computed<ChatUser>(() => ({
  id: userInfo.value.id ?? 0,
  username: userInfo.value.username || '我',
  avatar_url: userInfo.value.avatar_url,
  online: true,
}));

const handleModeChange = (next: ChatMode) => {
  setMode(next);
  if (next === 'contacts') {
    initChatData();
  }
};

onMounted(() => {
  setCurrentUser(currentUser.value.id);
  initChatData();
  connectChatSocket();
});

onUnmounted(() => {
  disconnectChatSocket();
});
</script>

<style scoped>
.chat-page {
  display: flex;
  flex: 1;
  width: 100%;
  min-height: 0;
  margin-bottom: 18px;
  overflow: hidden;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
}

:global(html[data-theme="dark"] .chat-page) {
  background: transparent;
  backdrop-filter: none;
}

@media (max-width: 1200px) {
  .chat-page :deep(.list-panel) {
    width: 320px;
  }
}

@media (max-width: 900px) {
  .chat-page :deep(.list-panel) {
    width: 280px;
  }

  .chat-page :deep(.chat-rail) {
    width: 64px;
  }
}
</style>
