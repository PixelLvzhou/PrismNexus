<template>
  <section class="chat-window">
    <template v-if="conversation">
      <header class="chat-head">
        <div class="head-user" title="查看聊天信息" @click="showInfo = true">
          <ChatGroupAvatar
            v-if="conversation.type === 'group'"
            :name="conversation.title"
            :avatar-url="conversation.avatarUrl"
            :size="44"
          />
          <ChatAvatar
            v-else-if="conversation.peer"
            :user="conversation.peer"
            :size="44"
            show-status
          />
          <div class="head-info">
            <h2>
              {{ conversation.title }}
              <span v-if="conversation.type === 'group'" class="head-count">({{ conversation.memberCount }})</span>
            </h2>
            <template v-if="conversation.type === 'group'">
              <span v-if="typingLabel" class="presence typing">{{ typingLabel }}</span>
            </template>
            <template v-else>
              <span v-if="typingLabel" class="presence typing">{{ typingLabel }}</span>
              <span v-else :class="['presence', { online: conversation.peer?.online }]">
                {{ conversation.peer?.online ? '在线' : '离线' }}
              </span>
            </template>
          </div>
        </div>

        <div class="head-actions">
          <button class="head-btn" title="更多" @click="showInfo = !showInfo">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
            </svg>
          </button>
        </div>
      </header>

      <div :key="conversation.id" ref="scrollRef" class="message-area">
        <div v-if="messagesLoading && activeMessages.length === 0" class="message-loading">
          <Loader />
        </div>
        <div v-else-if="activeMessages.length === 0" class="message-empty">
          还没有消息，发一条打个招呼吧
        </div>

        <div
          v-for="item in displayMessages"
          :key="item.key"
        >
          <div v-if="item.type === 'divider'" class="date-divider">{{ item.label }}</div>
          <ChatMessageItem
            v-else
            :message="item.message"
            :sender="item.sender"
            :is-own="item.isOwn"
            :show-avatar="item.showAvatar"
            :show-sender-name="item.showSenderName"
            :read-status="item.readStatus"
            :quote="item.quote"
            @image-load="handleImageLoad(item.message)"
          />
        </div>
      </div>

      <ChatInput
        @send="handleSend"
        @send-image="handleSendImage"
        @typing-change="handleTypingChange"
      />

      <ChatInfoDrawer
        :visible="showInfo"
        :conversation="conversation"
        :current-user-id="currentUser.id"
        @close="showInfo = false"
      />
    </template>

    <div v-else class="chat-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 11H7v-2h10v2zm0-4H7V7h10v2z" />
      </svg>
      <p>选择一个会话，开始聊天</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import ChatMessageItem from './ChatMessageItem.vue';
import ChatInput from './ChatInput.vue';
import ChatInfoDrawer from './ChatInfoDrawer.vue';
import { useChatStore, type ChatMessage, type ChatUser } from '@/composables/useChatStore';
import { sendTyping } from '@/composables/useChatSocket';
import { formatDateDivider, needDateDivider, shouldMergeMessage } from '@/utils/chatTime';
import Loader from '@/components/Loader.vue';

const props = defineProps<{
  currentUser: ChatUser;
}>();

const {
  activeConversation: conversation,
  activeMessages,
  messagesLoading,
  typingLabel,
  sendMessage,
  sendImage,
} = useChatStore();

const scrollRef = ref<HTMLElement | null>(null);
const showInfo = ref(false);

interface DividerItem {
  type: 'divider';
  key: string;
  label: string;
}

interface QuoteInfo {
  senderName: string;
  type: ChatMessage['type'];
  content: string;
}

interface MessageItem {
  type: 'message';
  key: number;
  message: ChatMessage;
  sender: ChatUser;
  isOwn: boolean;
  showAvatar: boolean;
  showSenderName: boolean;
  readStatus?: 'read' | 'unread';
  quote?: QuoteInfo;
}

const displayMessages = computed<Array<DividerItem | MessageItem>>(() => {
  const current = conversation.value;
  if (!current) return [];

  const items: Array<DividerItem | MessageItem> = [];
  let previousIso: string | undefined;
  let previousSender: number | null = null;

  const quoteLookup = new Map<number, QuoteInfo>();
  activeMessages.value.forEach((item) => {
    const name = item.senderId === props.currentUser.id
      ? '我'
      : (item.senderName
        || (current.type === 'group' ? '群成员' : (current.peer?.username || '对方')));
    quoteLookup.set(item.id, {
      senderName: name,
      type: item.type,
      content: item.content,
    });
  });

  activeMessages.value.forEach((message) => {
    if (needDateDivider(message.createdAt, previousIso)) {
      items.push({
        type: 'divider',
        key: `divider-${message.id}`,
        label: formatDateDivider(message.createdAt),
      });
      previousSender = null;
    }

    const isOwn = message.senderId === props.currentUser.id;
    const sender: ChatUser = isOwn
      ? props.currentUser
      : current.type === 'group'
        ? {
            id: message.senderId,
            username: message.senderName || '群成员',
            avatar_url: message.senderAvatar || null,
            online: false,
          }
        : (current.peer || {
            id: message.senderId,
            username: '对方',
            avatar_url: null,
            online: false,
          });
    const sameSenderGroup = previousSender === message.senderId
      && shouldMergeMessage(message.createdAt, previousIso);
    const showAvatar = message.type !== 'system';

    items.push({
      type: 'message',
      key: message.id,
      message,
      sender,
      isOwn,
      showAvatar,
      showSenderName: current.type === 'group' && !isOwn && !sameSenderGroup,
      readStatus: isOwn && current.type === 'private'
        ? (current.peerLastReadMessageId >= message.id ? 'read' : 'unread')
        : undefined,
      quote: message.quoteMessageId
        ? quoteLookup.get(message.quoteMessageId)
        : undefined,
    });

    previousIso = message.createdAt;
    previousSender = message.senderId;
  });

  return items;
});

const scrollToBottom = () => {
  nextTick(() => {
    requestAnimationFrame(() => {
      const element = scrollRef.value;
      if (!element) return;

      element.scrollTop = element.scrollHeight;
      requestAnimationFrame(() => {
        if (element.isConnected) {
          element.scrollTop = element.scrollHeight;
        }
      });
    });
  });
};

onMounted(scrollToBottom);

watch(() => conversation.value?.id, (newId, oldId) => {
  if (oldId) {
    sendTyping(oldId, false);
  }
  showInfo.value = false;
  scrollToBottom();
});
watch(() => activeMessages.value.length, scrollToBottom);

const handleImageLoad = (message: ChatMessage) => {
  const latestMessage = activeMessages.value[activeMessages.value.length - 1];
  if (latestMessage?.id === message.id) {
    scrollToBottom();
  }
};

const handleSend = (content: string) => {
  sendMessage(content);
};

const handleSendImage = (imageBase64: string) => {
  sendImage(imageBase64);
};

const handleTypingChange = (typing: boolean) => {
  const current = conversation.value;
  if (!current) return;
  sendTyping(current.id, typing);
};
</script>

<style scoped>
.chat-window {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--chat-window-bg);
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 66px;
  padding: 0 22px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--theme-border);
  background: var(--theme-surface);
}

.head-user {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  cursor: pointer;
}

.head-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.head-info h2 {
  margin: 0;
  color: var(--theme-text);
  font-size: 17px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.presence {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.head-count {
  color: var(--theme-text-muted);
  font-size: 14px;
  font-weight: 400;
}

.presence.online {
  color: var(--theme-primary-text);
}

.presence.typing {
  color: var(--theme-primary-text);
  font-style: italic;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.head-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.head-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.head-btn svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}

.message-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-anchor: none;
  padding: 22px 26px 14px;
}

.message-area::-webkit-scrollbar {
  width: 5px;
}

.message-area::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

.date-divider {
  margin: 18px 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.message-loading,
.message-empty {
  padding: 30px 0;
  color: var(--theme-text-muted);
  font-size: 13px;
  text-align: center;
}

.chat-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--theme-text-muted);
}

.chat-empty svg {
  width: 60px;
  height: 60px;
  fill: var(--theme-border);
}

.chat-empty p {
  margin: 0;
  font-size: 14px;
}
</style>
