<template>
  <!--
    聊天室主容器 · 四栏弹性布局（左右各成一张卡片）
    栏位顺序（从左到右）：
    1. 主导航侧边栏  ChatRail        —— 固定宽度 · 常驻
    2. 会话列表栏    ChatListPanel   —— 固定宽度 · 常驻（通讯录模式下为 ChatContactList）
    3. 主聊天消息区  ChatWindow      —— flex: 1 自适应宽度
    4. 右侧对象详情  ChatInfoDrawer  —— 固定宽度 · 默认常驻 · 可折叠
    ③④ 同处一张卡片，内部以阴影分隔（与 ①② 的分隔样式一致）
  -->
  <div class="chat-page">
    <!-- ① + ② 左侧统一卡片：导航栏与会话/通讯录列表保持原有双栏结构 -->
    <div class="chat-sidebar">
      <ChatRail
        :current-user="currentUser"
        :mode="mode"
        :total-unread="totalUnread"
        :pending-count="pendingIncomingCount"
        @update:mode="handleModeChange"
      />

      <ChatListPanel v-if="mode === 'messages'" />
      <ChatContactList v-else />
    </div>

    <!-- ③ + ④ 统一卡片：主聊天消息区（flex 自适应）与右侧对象详情面板（固定宽度 · 可折叠） -->
    <div v-if="mode === 'messages'" class="chat-main-panel">
      <ChatWindow
        :current-user="currentUser"
        :detail-panel-expanded="detailPanelExpanded"
        @toggle-detail-panel="toggleDetailPanel"
      />
      <ChatInfoDrawer
        :expanded="detailPanelExpanded"
        :conversation="activeConversation"
        :current-user-id="currentUser.id"
        @collapse="collapseDetailPanel"
      />
    </div>
    <ContactDetail v-else />

    <ChatContextMenu
      :visible="inputMenuVisible"
      :x="inputMenuX"
      :y="inputMenuY"
      :items="inputMenuItems"
      @close="inputMenuVisible = false"
      @select="handleInputMenuSelect"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import ChatRail from '@/components/chat/ChatRail.vue';
import ChatListPanel from '@/components/chat/ChatListPanel.vue';
import ChatContactList from '@/components/chat/ChatContactList.vue';
import ChatWindow from '@/components/chat/ChatWindow.vue';
import ChatInfoDrawer from '@/components/chat/ChatInfoDrawer.vue';
import ChatContextMenu, { type ContextMenuItem } from '@/components/chat/ChatContextMenu.vue';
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
  activeConversation,
} = useChatStore();
const { userInfo } = useUserStore();

const currentUser = computed<ChatUser>(() => ({
  id: userInfo.value.id ?? 0,
  username: userInfo.value.username || '我',
  account: userInfo.value.account || '',
  avatar_url: userInfo.value.avatar_url,
  online: true,
  bio: userInfo.value.bio || '',
}));

/** 右侧对象详情面板展开/收起状态（true = 展开，false = 收起） */
const detailPanelExpanded = ref(true);

const toggleDetailPanel = () => {
  detailPanelExpanded.value = !detailPanelExpanded.value;
};

const collapseDetailPanel = () => {
  detailPanelExpanded.value = false;
};

// 切换会话时默认展开详情面板（有会话时）
watch(
  () => activeConversation.value?.id,
  (convId) => {
    if (convId) {
      detailPanelExpanded.value = true;
    }
  }
);

const handleModeChange = (next: ChatMode) => {
  setMode(next);
  if (next === 'contacts') {
    initChatData();
  }
};

type TextField = HTMLInputElement | HTMLTextAreaElement;

interface InputMenuSnapshot {
  field: TextField;
  start: number;
  end: number;
}

const inputMenuVisible = ref(false);
const inputMenuX = ref(0);
const inputMenuY = ref(0);
const inputMenuItems = ref<ContextMenuItem[]>([]);
const inputMenuTarget = ref<InputMenuSnapshot | null>(null);

const getTextField = (target: EventTarget | null): TextField | null => {
  if (target instanceof HTMLTextAreaElement) return target;
  if (
    target instanceof HTMLInputElement &&
    ['text', 'search', 'url', 'tel', 'email', 'password'].includes(target.type)
  ) {
    return target;
  }
  return null;
};

// 捕获阶段只阻止原生菜单，不阻断事件传播，现有会话/消息自定义菜单仍可正常触发。
const handleDocumentContextMenu = (event: MouseEvent) => {
  const element = event.target instanceof Element ? event.target : null;
  const inChatPage = !!element?.closest('.chat-page');
  const field = getTextField(event.target);

  // 弹框 teleport 到 body，聊天路由内的可编辑文本框也统一接管。
  if (!inChatPage && !field) return;

  event.preventDefault();
  inputMenuVisible.value = false;
  if (!field || field.disabled || field.readOnly) return;

  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  inputMenuTarget.value = { field, start, end };
  inputMenuItems.value = start === end
    ? [{ key: 'paste', label: '粘贴' }]
    : [
        { key: 'copy', label: '复制' },
        { key: 'paste', label: '粘贴' },
      ];
  inputMenuX.value = event.clientX;
  inputMenuY.value = event.clientY;
  inputMenuVisible.value = true;
};

const restoreInputSelection = () => {
  const snapshot = inputMenuTarget.value;
  if (!snapshot?.field.isConnected) return null;
  snapshot.field.focus({ preventScroll: true });
  snapshot.field.setSelectionRange(snapshot.start, snapshot.end);
  return snapshot;
};

const copyInputSelection = async () => {
  const snapshot = restoreInputSelection();
  if (!snapshot) return;
  const text = snapshot.field.value.slice(snapshot.start, snapshot.end);
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 非安全上下文或权限受限时回退到选区复制。
    document.execCommand('copy');
  }
};

const pasteIntoInput = async () => {
  const snapshot = restoreInputSelection();
  if (!snapshot || !navigator.clipboard) return;

  try {
    const text = await navigator.clipboard.readText();
    if (!text || !snapshot.field.isConnected) return;
    snapshot.field.setRangeText(text, snapshot.start, snapshot.end, 'end');
    // setRangeText 不触发 input，手动同步各输入框的 v-model。
    snapshot.field.dispatchEvent(new Event('input', { bubbles: true }));
  } catch {
    // 浏览器拒绝剪贴板读取时保持原内容不变。
  }
};

const handleInputMenuSelect = (key: string) => {
  if (key === 'copy') {
    void copyInputSelection();
  } else if (key === 'paste') {
    void pasteIntoInput();
  }
};

onMounted(() => {
  document.addEventListener('contextmenu', handleDocumentContextMenu, true);
  setCurrentUser(currentUser.value.id);
  initChatData();
  connectChatSocket();
});

onUnmounted(() => {
  document.removeEventListener('contextmenu', handleDocumentContextMenu, true);
  disconnectChatSocket();
});
</script>

<style scoped>
.chat-page {
  --rail-width: 88px;
  --list-width: 320px;
  --detail-width: 300px;
  --panel-gap: 10px;
  /* 整页留白：左右与顶部导航、右侧头像位保持一致，上下保持原间距 */
  --page-gap-y: 20px;
  --page-gap-x: 40px;
  /* 聊天页内所有圆角统一为 4px（teleport 到 body 的弹框在自身根节点重复声明） */
  --theme-radius: 4px;
  /* 头部行高跟随栏宽（正方形区域），保证 logo 四边留白完全相等 */
  --sidebar-header-height: var(--rail-width);
  --rail-nav-top-gap: 32px;
  --transition-duration: var(--theme-transition-normal);
  --transition-easing: ease-in-out;

  display: flex;
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  gap: var(--panel-gap);
  padding: var(--page-gap-y) var(--page-gap-x);
  background: var(--theme-background);
}

/* 导航栏与列表保留原双栏布局，仅由外层统一承载卡片样式 */
.chat-sidebar {
  display: flex;
  flex: 0 0 auto;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  background: var(--theme-panel-surface);
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-panel-shadow);
}

/* 主聊天区与右侧详情同处一张卡片：外层统一承载卡片样式，内部以阴影分隔 */
.chat-main-panel {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--theme-panel-surface);
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-panel-shadow);
}

.chat-page :deep(.chat-rail) {
  flex-shrink: 0;
  width: var(--rail-width);
}

.chat-page :deep(.list-panel) {
  flex-shrink: 0;
  width: var(--list-width);
  transition: width var(--transition-duration) var(--transition-easing);
}

.chat-page :deep(.chat-window) {
  position: relative;
  z-index: 10;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--panel-gap);
  /* 与左侧导航栏/会话列表一致：用柔和投影替代分割线 */
  box-shadow: 10px 0 18px -14px rgba(0, 0, 0, 0.45);
}

.chat-page :deep(.chat-drawer-outer) {
  flex-shrink: 0;
  min-width: 0;
  width: var(--detail-width);
  transition: width var(--transition-duration) var(--transition-easing),
              opacity var(--transition-duration) var(--transition-easing);
  overflow: hidden;
}

.chat-page :deep(.chat-drawer-outer.is-collapsed) {
  width: 0;
  opacity: 0;
}

.chat-page :deep(.detail-panel) {
  flex: 1;
  min-width: 0;
}

@media (max-width: 1180px) {
  .chat-page {
    --rail-width: 80px;
    --list-width: 280px;
    --detail-width: 260px;
  }
}

@media (max-width: 1024px) {
  .chat-page {
    --rail-width: 76px;
    --list-width: 250px;
    --detail-width: 220px;
    /* 与导航栏同步收窄左右留白 */
    --page-gap-x: 20px;
  }
}

@media (max-width: 860px) {
  .chat-page {
    --rail-width: 72px;
    --list-width: 220px;
    --detail-width: 200px;
    --panel-gap: 8px;
    --page-gap-y: 16px;
    --rail-nav-top-gap: 26px;
  }

  .chat-page :deep(.detail-panel) {
    padding: 28px;
  }

  .chat-page :deep(.section-head) {
    flex-wrap: wrap;
    gap: 8px;
  }

  .chat-page :deep(.section-actions) {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (max-width: 640px) {
  .chat-page {
    --rail-width: 64px;
    --list-width: 180px;
    --detail-width: 170px;
    --page-gap-y: 12px;
  }

  .chat-sidebar {
    flex-shrink: 1;
  }

  .chat-page :deep(.list-panel),
  .chat-page :deep(.chat-drawer-outer) {
    flex-shrink: 1;
  }

  .chat-page :deep(.list-search) {
    margin-right: 10px;
    margin-left: 10px;
    padding: 0 8px;
  }

  .chat-page :deep(.chat-head) {
    padding: 0 12px;
  }

  .chat-page :deep(.message-area) {
    padding-right: 14px;
    padding-left: 14px;
  }

  .chat-page :deep(.detail-panel) {
    padding: 20px;
  }
}

@media (max-width: 480px) {
  .chat-page {
    --page-gap-x: 15px;
  }
}
</style>
