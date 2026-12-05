<template>
  <div v-if="message.type === 'system'" class="system-message">
    {{ message.content }}
  </div>

  <div v-else-if="message.recalledAt" class="system-message">
    {{ recalledText }}
  </div>

  <div v-else class="message-row" :class="{ own: isOwn }">
    <ChatAvatar
      v-if="showAvatar"
      :user="sender"
      :size="34"
      class="message-avatar"
    />
    <span v-else class="avatar-space"></span>

    <div class="message-content">
      <span v-if="showSenderName" class="sender-name">{{ sender.username }}</span>

      <div v-if="message.type === 'image'" class="image-bubble" @contextmenu.prevent="openMenu($event)">
        <img
          :src="message.content"
          alt="图片消息"
          @click="openPreview"
        />
      </div>

      <div v-else class="message-bubble" @contextmenu.prevent="openMenu($event)">
        <span class="bubble-text">{{ message.content }}</span>
      </div>

      <div v-if="quote" class="quote-block">
        <span class="quote-sender">{{ quote.senderName }}：</span>
        <span class="quote-text">{{ quoteSummary }}</span>
      </div>

      <div v-if="isOwn || showAvatar" class="message-meta">
        <span v-if="showAvatar" class="message-time">{{ formatMessageTime(message.createdAt) }}</span>
        <span v-if="isOwn && readStatus" :class="['read-status', { read: readStatus === 'read' }]">
          {{ readStatus === 'read' ? '已读' : '未读' }}
        </span>
      </div>
    </div>
  </div>

  <ImagePreview v-model:visible="showPreview" :src="message.content" />
  <ChatContextMenu
    :visible="menuVisible"
    :x="menuX"
    :y="menuY"
    :items="menuItems"
    @close="menuVisible = false"
    @select="handleMenuSelect"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ImagePreview from './ImagePreview.vue';
import ChatContextMenu, { type ContextMenuItem } from './ChatContextMenu.vue';
import { useChatStore, type ChatMessage, type ChatUser } from '@/composables/useChatStore';
import { formatMessageTime } from '@/utils/chatTime';

const RECALL_WINDOW = 2 * 60 * 1000;

const props = defineProps<{
  message: ChatMessage;
  sender: ChatUser;
  isOwn: boolean;
  showAvatar: boolean;
  showSenderName: boolean;
  readStatus?: 'read' | 'unread';
  quote?: { senderName: string; type: ChatMessage['type']; content: string };
}>();

const { quoteMessage, recallMessage } = useChatStore();

const showPreview = ref(false);
const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const menuItems = ref<ContextMenuItem[]>([]);

const openPreview = () => {
  showPreview.value = true;
};

const recalledText = computed(() =>
  props.isOwn ? '你撤回了一条消息' : `${props.sender.username} 撤回了一条消息`
);

const quoteSummary = computed(() => {
  if (!props.quote) return '';
  return props.quote.type === 'image' ? '[图片]' : props.quote.content;
});

const canRecall = () => {
  const created = new Date(props.message.createdAt).getTime();
  return props.isOwn
    && Number.isFinite(created)
    && Date.now() - created <= RECALL_WINDOW;
};

const openMenu = (event: MouseEvent) => {
  event.preventDefault();

  const items: ContextMenuItem[] = [
    { key: 'copy', label: '复制' },
    { key: 'quote', label: '引用' },
  ];
  if (canRecall()) {
    items.push({ key: 'recall', label: '撤回', danger: true });
  }

  menuItems.value = items;
  menuX.value = event.clientX;
  menuY.value = event.clientY;
  menuVisible.value = true;
};

const copyMessage = async () => {
  if (props.message.type === 'image') {
    const ClipboardItemCtor = (window as any).ClipboardItem;
    try {
      const response = await fetch(props.message.content);
      const blob = await response.blob();
      if (ClipboardItemCtor && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItemCtor({ [blob.type]: blob })]);
        return;
      }
      throw new Error('clipboard image unsupported');
    } catch {
      try {
        await navigator.clipboard.writeText(props.message.content);
      } catch {
        // 复制失败时不阻塞交互
      }
      return;
    }
  }

  try {
    await navigator.clipboard.writeText(props.message.content);
  } catch {
    // 复制失败时不阻塞交互
  }
};

const handleMenuSelect = async (key: string) => {
  if (key === 'copy') {
    await copyMessage();
  } else if (key === 'quote') {
    quoteMessage(props.message);
  } else if (key === 'recall') {
    await recallMessage(props.message);
  }
};
</script>

<style scoped>
.system-message {
  margin: 12px 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}

.message-row.own {
  flex-direction: row-reverse;
}

.avatar-space {
  width: 34px;
  flex-shrink: 0;
}

.message-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  max-width: 62%;
  min-width: 0;
}

.message-row.own .message-content {
  align-items: flex-end;
}

.message-bubble {
  position: relative;
  padding: 9px 12px;
  color: var(--theme-text);
  background: var(--theme-bubble);
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
}

.bubble-text {
  display: block;
  word-break: break-word;
  white-space: pre-wrap;
}

.message-bubble::before {
  content: '';
  position: absolute;
  top: 12px;
  left: -5px;
  width: 0;
  height: 0;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-right: 5px solid var(--theme-bubble);
}

.message-row.own .message-bubble {
  color: var(--theme-button-text);
  background: var(--theme-primary);
}

.message-row.own .message-bubble::before {
  left: auto;
  right: -5px;
  border-right: none;
  border-left: 5px solid var(--theme-primary);
}

.image-bubble {
  overflow: hidden;
  border-radius: 8px;
  background: var(--theme-surface-muted);
}

.image-bubble img {
  display: block;
  max-width: 220px;
  max-height: 260px;
  min-width: 72px;
  object-fit: cover;
  cursor: zoom-in;
}

.sender-name {
  color: var(--theme-text-muted);
  font-size: 11px;
  line-height: 1.2;
}

.message-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

.message-time {
  color: var(--theme-text-muted);
  font-size: 10px;
}

.read-status {
  color: var(--theme-text-muted);
  font-size: 10px;
}

.read-status.read {
  color: var(--theme-primary-text);
}

.quote-block {
  display: flex;
  align-items: baseline;
  max-width: 100%;
  padding: 0 6px;
  border-left: 2px solid rgba(140, 140, 140, 0.45);
  color: var(--theme-text-muted);
  font-size: 11px;
  line-height: 1.5;
  overflow: hidden;
}

.message-row.own .quote-block {
  border-left: none;
  border-right: 2px solid rgba(140, 140, 140, 0.45);
}

.quote-sender {
  flex-shrink: 0;
  color: var(--theme-text-muted);
}

.quote-text {
  min-width: 0;
  overflow: hidden;
  color: var(--theme-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
