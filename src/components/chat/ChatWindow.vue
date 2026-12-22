<template>
  <!--
    主聊天消息区（第 ③ 栏 · flex 自适应）
    结构：顶部聊天头部 → 中间消息滚动区 → 底部输入区
    点击头部 .head-user 可切换右侧详情面板展开/收起
  -->
  <section class="chat-window">
    <template v-if="conversation">
      <!-- 消息模块（内凹卡片：聊天头部 + 消息滚动区） -->
      <div class="chat-main">
        <header class="chat-head">
          <div
            class="head-user"
            :class="{ 'detail-expanded': detailPanelExpanded }"
            title="点击切换详情面板"
            @click="$emit('toggle-detail-panel')"
          >
            <ChatGroupAvatar
              v-if="conversation.type === 'group'"
              :name="conversation.title"
              :avatar-url="conversation.avatarUrl"
              :size="40"
            />
            <ChatAvatar
              v-else-if="conversation.peer"
              :user="conversation.peer"
              :size="40"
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
            <!-- 详情面板折叠指示箭头 -->
            <svg class="detail-chevron" :class="{ expanded: detailPanelExpanded }" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
            </svg>
          </div>

          <div class="head-actions">
            <button class="head-btn" title="切换详情面板" @click="$emit('toggle-detail-panel')">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
              </svg>
            </button>
          </div>
        </header>

        <div
          :key="conversation.id"
          ref="scrollRef"
          class="message-area"
          :style="{ '--composer-height': `${composerHeight}px` }"
        >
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
              @avatar-click="openContactCard"
            />
          </div>
        </div>

        <!-- 输入模块（悬浮在消息卡片内部底部，与卡片左右下三边等距） -->
        <div ref="composerRef" class="composer-float">
          <ChatInput
            @send="handleSend"
            @send-image="handleSendImage"
            @typing-change="handleTypingChange"
          />
        </div>
      </div>
    </template>

    <div v-else class="chat-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 11H7v-2h10v2zm0-4H7V7h10v2z" />
      </svg>
      <p>选择一个会话，开始聊天</p>
    </div>

    <ContactHoverCard
      :visible="contactCardVisible"
      :user="contactCardUser"
      :current-user-id="currentUser.id"
      :x="contactCardX"
      :y="contactCardY"
      @close="contactCardVisible = false"
      @message="startContactChat"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import ChatMessageItem from './ChatMessageItem.vue';
import ContactHoverCard from './ContactHoverCard.vue';
import ChatInput from './ChatInput.vue';
import { useChatStore, type ChatMessage, type ChatUser } from '@/composables/useChatStore';
import { sendTyping } from '@/composables/useChatSocket';
import { formatDateDivider, needDateDivider, shouldMergeMessage } from '@/utils/chatTime';
import Loader from '@/components/Loader.vue';

const props = defineProps<{
  currentUser: ChatUser;
  /** 右侧详情面板当前是否展开（用于折叠箭头 + 视觉反馈） */
  detailPanelExpanded: boolean;
}>();

defineEmits<{
  (e: 'toggle-detail-panel'): void;
}>();

const {
  activeConversation: conversation,
  activeMessages,
  contacts,
  messagesLoading,
  typingLabel,
  sendMessage,
  sendImage,
  openChatWith,
} = useChatStore();

const scrollRef = ref<HTMLElement | null>(null);

/** 浮层输入卡片的高度：用于给消息滚动区预留底部空间，避免遮挡最后一条消息 */
const composerRef = ref<HTMLElement | null>(null);
const composerHeight = ref(0);
let composerObserver: ResizeObserver | null = null;

const contactCardVisible = ref(false);
const contactCardUser = ref<ChatUser | null>(null);
const contactCardX = ref(0);
const contactCardY = ref(0);

const openContactCard = (event: MouseEvent, user: ChatUser) => {
  contactCardUser.value = user;
  contactCardX.value = event.clientX;
  contactCardY.value = event.clientY;
  contactCardVisible.value = true;
};

const startContactChat = (user: ChatUser) => {
  contactCardVisible.value = false;
  void openChatWith(user);
};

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
    // 引用块内的发送者名称同样遵循备注优先规则
    const senderContact = contacts.value.find(contact => contact.id === item.senderId);
    const name = item.senderId === props.currentUser.id
      ? '我'
      : (senderContact?.remark
        || item.senderName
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
    const knownSender = contacts.value.find(item => item.id === message.senderId);
    const baseSender: ChatUser = current.type === 'group'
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
    const sender: ChatUser = isOwn
      ? props.currentUser
      : { ...baseSender, ...(knownSender || {}) };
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

onMounted(() => {
  scrollToBottom();
});

// 输入卡片可能随会话切换重新挂载，因此监听模板引用而非只在 mounted 时观测
watch(composerRef, (el) => {
  composerObserver?.disconnect();
  if (!el) {
    composerHeight.value = 0;
    return;
  }

  composerObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) {
      composerHeight.value = Math.ceil(entry.contentRect.height);
    }
  });
  composerObserver.observe(el);
}, { immediate: true });

onBeforeUnmount(() => {
  composerObserver?.disconnect();
  composerObserver = null;
});

watch(() => conversation.value?.id, (newId, oldId) => {
  contactCardVisible.value = false;
  if (oldId) {
    sendTyping(oldId, false);
  }
  scrollToBottom();
});
watch(() => activeMessages.value.length, scrollToBottom);

// 输入卡片高度变化（引用条、待发送图片）后重新贴底，避免遮挡最新消息
watch(composerHeight, scrollToBottom);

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
/* ============ 主聊天消息区（纵向拆分：消息模块 + 输入模块）============ */
.chat-window {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--panel-gap, 10px);   /* 与各模块区块间距完全相等 */
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

/* ============ 消息模块（内凹卡片 · 无分割线）============ */
.chat-main {
  --composer-inset: 10px;

  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  /* 卡片边框与内凹阴影由外层 .chat-main-panel 统一承载 */
  background: transparent;
}

/* 悬浮输入卡片：与消息卡片左、右、下三边等距 */
.composer-float {
  position: absolute;
  left: var(--composer-inset);
  right: var(--composer-inset);
  bottom: var(--composer-inset);
  z-index: 6;
}

/* ============ 聊天头部 ============ */
.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* 与左侧 logo、搜索框共用同一头部行高，保证三栏顶部中心线对齐 */
  height: var(--sidebar-header-height, 88px);
  padding: 0 20px;
  flex-shrink: 0;
  background: transparent;   /* 与卡片同底，避免形成色带分割 */
}

.head-user {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 6px 10px;
  margin-left: -10px;
  cursor: pointer;
}

.head-user:hover {
  background: transparent;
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
  font-size: 16px;
  font-weight: var(--theme-font-title);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.presence {
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: var(--theme-font-caption);
}

.head-count {
  color: var(--theme-text-muted);
  font-size: 13px;
  font-weight: var(--theme-font-body);
}

.presence.online {
  color: var(--theme-primary-text);
}

.presence.typing {
  color: var(--theme-primary-text);
  font-style: italic;
}

.detail-chevron {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
  opacity: 0;
  transform: rotate(90deg);
  transition: opacity var(--theme-transition-fast) ease, transform var(--theme-transition-normal) ease;
}

.head-user:hover .detail-chevron {
  opacity: 0.6;
}

.detail-chevron.expanded {
  transform: rotate(-90deg);
  opacity: 0.4;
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
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  border-radius: var(--theme-radius);
  cursor: pointer;
  transition: background var(--theme-transition-fast) ease, color var(--theme-transition-fast) ease;
}

.head-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.head-btn svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

/* ============ 消息滚动区 ============ */
.message-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-anchor: none;
  /* 底部预留悬浮输入卡片高度 + 卡片内外间距，最后一条消息不会被遮挡 */
  padding: 18px 22px calc(var(--composer-height, 180px) + var(--composer-inset) * 2 + 8px);
}

.message-area::-webkit-scrollbar {
  width: 5px;
}

.message-area::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

.date-divider {
  margin: 16px 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.message-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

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
  background: transparent;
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
