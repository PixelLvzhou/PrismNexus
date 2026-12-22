<template>
  <!--
    消息条目（阶段 3 业务增强）
    - 己方气泡：柔和纵向渐变 + L2 阴影
    - 对方气泡：纯色表层 + L2 阴影
    - 发送人名字彩色强调（从 useNameTone 分配）
    - 预留图片/文件/视频插槽入口
  -->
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
      :size="40"
      class="message-avatar"
      @click.stop="emit('avatar-click', $event, sender)"
    />
    <span v-else class="avatar-space"></span>

    <div class="message-content">
      <!-- 发送人名字 · 柔和强调色（好友已备注时显示备注名） -->
      <span v-if="showSenderName" class="sender-name" :style="{ color: senderTone }">
        {{ displayName }}
      </span>

      <!-- 图片消息（插槽预留） -->
      <div v-if="message.type === 'image'" class="image-bubble" @contextmenu.prevent="openMenu($event)">
        <img
          :src="message.content"
          alt="图片消息"
          @load="emit('image-load')"
          @click="openPreview"
        />
      </div>

      <!-- 视频/文件消息（预留入口，后续阶段填充） -->
      <div v-else-if="message.type === 'video' || message.type === 'file'" class="media-bubble" @contextmenu.prevent="openMenu($event)">
        <MediaFallback :type="message.type" :content="message.content" />
      </div>

      <!-- 文字气泡 · 己方渐变 / 对方纯色 -->
      <div
        v-else
        class="message-bubble"
        :class="{ own: isOwn }"
        @contextmenu.prevent="openMenu($event)"
      >
        <span class="bubble-text">{{ message.content }}</span>
      </div>

      <!-- 引用块 -->
      <div v-if="quote" class="quote-block">
        <span class="quote-sender">{{ quote.senderName }}：</span>
        <span class="quote-text">{{ quoteSummary }}</span>
      </div>

      <!-- 时间 / 已读状态 -->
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
import { computed, ref, defineAsyncComponent } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ImagePreview from './ImagePreview.vue';
import ChatContextMenu, { type ContextMenuItem } from './ChatContextMenu.vue';
import { useChatStore, type ChatMessage, type ChatUser } from '@/composables/useChatStore';
import { formatMessageTime } from '@/utils/chatTime';
import { vividToneFor } from '@/composables/useNameTone';

const RECALL_WINDOW = 2 * 60 * 1000;

// 媒体消息占位组件（异步加载，避免打包阻塞主消息流）
const MediaFallback = defineAsyncComponent(() => import('./MediaFallback.vue'));

const props = defineProps<{
  message: ChatMessage;
  sender: ChatUser;
  isOwn: boolean;
  showAvatar: boolean;
  showSenderName: boolean;
  readStatus?: 'read' | 'unread';
  quote?: { senderName: string; type: ChatMessage['type']; content: string };
}>();

const emit = defineEmits<{
  (e: 'image-load'): void;
  (e: 'avatar-click', event: MouseEvent, user: ChatUser): void;
}>();

const { quoteMessage, recallMessage } = useChatStore();

// 发送人名字柔和强调色（稳定 hash 分配）
const senderTone = computed(() => (props.isOwn ? 'var(--theme-primary-text)' : vividToneFor(props.sender.username)));

// 群聊内展示的名称：好友且已备注时用备注名，否则用原本名称
const displayName = computed(() => props.sender.remark || props.sender.username);

const showPreview = ref(false);
const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const menuItems = ref<ContextMenuItem[]>([]);

const openPreview = () => {
  showPreview.value = true;
};

const recalledText = computed(() =>
  props.isOwn ? '你撤回了一条消息' : `${displayName.value} 撤回了一条消息`
);

const quoteSummary = computed(() => {
  if (!props.quote) return '';
  if (props.quote.type === 'image') return '[图片]';
  if (props.quote.type === 'video') return '[视频]';
  if (props.quote.type === 'file') return '[文件]';
  return props.quote.content;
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
        // 复制失败不阻塞交互
      }
      return;
    }
  }

  try {
    await navigator.clipboard.writeText(props.message.content);
  } catch {
    // 复制失败不阻塞交互
  }
};

const handleMenuSelect = async (key: string) => {
  if (key === 'copy') await copyMessage();
  else if (key === 'quote') quoteMessage(props.message);
  else if (key === 'recall') await recallMessage(props.message);
};
</script>

<style scoped>
/* ============ 系统消息 / 撤回提示 ============ */
.system-message {
  margin: 14px 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: var(--theme-font-caption);
  text-align: center;
  letter-spacing: 0.3px;
}

/* ============ 消息行 · 基础 ============ */
.message-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
}
.message-row.own {
  flex-direction: row-reverse;
}

.message-avatar {
  cursor: pointer;
}

.avatar-space {
  width: 40px;
  flex-shrink: 0;
}

.message-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  max-width: 62%;
  min-width: 0;
}
.message-row.own .message-content {
  align-items: flex-end;
}

/* ============ 文字气泡 ============ */
.message-bubble {
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  min-height: 40px;
  padding: 8px 14px;
  color: var(--theme-text);
  background: var(--theme-bubble);
  border: none;
  border-radius: var(--theme-radius);
  font-size: 14px;
  font-weight: var(--theme-font-body);
  line-height: 1.6;
  box-shadow: var(--theme-bubble-shadow);
  transition: transform var(--theme-transition-fast) ease,
              box-shadow var(--theme-transition-fast) ease;
}

.message-bubble:hover {
  box-shadow: var(--theme-bubble-shadow-hover);
}

/* 对方气泡：纯色表层（默认） */

/* 己方气泡：柔和纵向渐变 + 主题色文字 */
.message-bubble.own {
  color: var(--theme-button-text);
  background: var(--theme-gradient-self-bubble);
}

/* 气泡文字（换行/长文本安全） */
.bubble-text {
  display: block;
  word-break: break-word;
  white-space: pre-wrap;
}

/* ============ 图片气泡 ============ */
.image-bubble {
  overflow: hidden;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-bubble);
  box-shadow: var(--theme-bubble-shadow);
}
.image-bubble img {
  display: block;
  max-width: 240px;
  max-height: 280px;
  min-width: 80px;
  object-fit: cover;
  cursor: zoom-in;
}

/* ============ 媒体（视频/文件）占位 ============ */
.media-bubble {
  border: none;
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-bubble-shadow);
  overflow: hidden;
}

/* ============ 发送人名字（高饱和强调色，强化视觉层级） ============ */
.sender-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.2px;
  line-height: 1.3;
}

/* ============ 时间 + 已读状态 ============ */
.message-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

.message-time,
.read-status {
  color: var(--theme-text-muted);
  font-size: 11px;
  font-weight: var(--theme-font-caption);
}

.read-status.read {
  color: var(--theme-primary-text);
}

/* ============ 引用块 ============ */
.quote-block {
  display: flex;
  align-items: baseline;
  max-width: 100%;
  padding: 2px 8px;
  border-left: 2px solid var(--theme-border);
  background: var(--theme-surface-muted);
  border-radius: var(--theme-radius);
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.5;
  overflow: hidden;
}
.message-row.own .quote-block {
  border-left: none;
  border-right: 2px solid var(--theme-border);
}

.quote-sender {
  flex-shrink: 0;
  font-weight: var(--theme-font-heading);
}

.quote-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
