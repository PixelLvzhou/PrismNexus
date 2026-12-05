<template>
  <aside class="chat-rail">
    <div class="rail-profile">
      <ChatAvatar :user="currentUser" :size="40" />
    </div>

    <nav class="rail-nav">
      <button
        class="rail-btn"
        :class="{ active: mode === 'messages' }"
        data-tooltip="会话"
        aria-label="会话"
        @click="emit('update:mode', 'messages')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
        </svg>
        <span v-if="totalUnread > 0" class="rail-badge unread">{{ totalUnread > 99 ? '99+' : totalUnread }}</span>
      </button>

      <button
        class="rail-btn"
        :class="{ active: mode === 'contacts' }"
        data-tooltip="通讯录"
        aria-label="通讯录"
        @click="emit('update:mode', 'contacts')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm6 12H6v-1.5c0-2 4-3.1 6-3.1s6 1.1 6 3.1V18z" />
        </svg>
        <span v-if="pendingCount > 0" class="rail-badge">{{ pendingCount > 99 ? '99+' : pendingCount }}</span>
      </button>
    </nav>

    <div class="rail-footer">
      <button class="rail-btn" title="设置" @click="goSettings">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.05-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.22-.07.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.05 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.05-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
        </svg>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import ChatAvatar from './ChatAvatar.vue';
import type { ChatMode, ChatUser } from '@/composables/useChatStore';

defineProps<{
  currentUser: ChatUser;
  mode: ChatMode;
  totalUnread: number;
  pendingCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:mode', value: ChatMode): void;
}>();

const router = useRouter();

const goSettings = () => {
  router.push('/settings');
};
</script>

<style scoped>
.chat-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  position: relative;
  z-index: 10;
  width: 68px;
  padding: 16px 0;
  flex-shrink: 0;
  background: var(--chat-rail-bg);
  border-right: 1px solid var(--theme-border);
}

.rail-profile {
  display: flex;
  align-items: center;
  justify-content: center;
}

.rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  flex: 1;
}

.rail-footer {
  width: 100%;
  display: flex;
  justify-content: center;
}

.rail-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.rail-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.rail-btn.active {
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
}

.rail-btn.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 2px;
  background: var(--theme-primary);
}

.rail-btn svg {
  width: 24px;
  height: 24px;
  fill: currentColor;
}

.rail-btn[data-tooltip]::after {
  content: attr(data-tooltip);
  position: absolute;
  right: -4px;
  top: -3px;
  z-index: 30;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.78);
  color: #fff;
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.rail-btn[data-tooltip]:hover::after {
  opacity: 1;
  transition-delay: 1s;
}

.rail-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--theme-primary);
  color: var(--theme-button-text);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}

.rail-badge.unread {
  background: #ef4444;
  color: #fff;
}
</style>
