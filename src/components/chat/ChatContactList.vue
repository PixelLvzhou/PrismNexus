<template>
  <section class="list-panel">
    <div class="list-search">
      <svg viewBox="0 0 24 24" class="search-icon" aria-hidden="true">
        <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
      </svg>
      <input
        v-model="searchQuery"
        type="text"
        placeholder="搜索好友或群聊"
        spellcheck="false"
      />
      <button v-if="searchQuery" class="clear-btn" title="清空" @click="searchQuery = ''">×</button>
    </div>

    <div v-if="chatError" class="error-banner">{{ chatError }}</div>

    <div class="contact-scroll">
      <div class="section-head">
        <span class="section-title">通讯录</span>
        <div class="section-actions">
          <button class="group-btn" @click="showGroupDialog = true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" />
            </svg>
            发起群聊
          </button>
          <button class="add-friend-btn" @click="showAddDialog = true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13 8c0-2.21-1.79-4-4-4S5 5.79 5 8s1.79 4 4 4 4-1.79 4-4zm-2 0c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zM1 18v2h16v-2c0-2.66-5.33-4-8-4s-8 1.34-8 4zm2 0c.2-.63 2.57-1.68 6-1.68s5.8 1.05 6 1.68H3zm19-7h-3V8h-2v3h-3v2h3v3h2v-3h3v-2z" />
            </svg>
            添加好友
          </button>
        </div>
      </div>

      <button class="contact-entry" @click="showRequests = !showRequests">
        <span class="entry-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
        </span>
        <span class="entry-main">
          <span class="entry-name">新的朋友</span>
          <span class="entry-sub">{{ visiblePendingCount > 0 ? `${visiblePendingCount} 条待处理` : '暂无新的申请' }}</span>
        </span>
        <span v-if="visiblePendingCount > 0" class="entry-badge">{{ visiblePendingCount }}</span>
        <svg class="entry-arrow" :class="{ open: showRequests }" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
        </svg>
      </button>

      <div v-if="showRequests" class="request-list">
        <div v-if="requestsLoading" class="list-empty"><Loader /></div>
        <div v-for="request in recentRequests" :key="request.id" class="request-item">
          <ChatAvatar :user="request.user" :size="42" />
          <div class="request-main">
            <div class="request-top">
              <span class="request-name">{{ request.user.username }}</span>
              <span class="request-status">{{ getStatusText(request) }}</span>
            </div>
            <p class="request-message">{{ request.message || '请求添加你为好友' }}</p>
          </div>
          <div v-if="request.direction === 'incoming' && request.status === 'pending'" class="request-actions">
            <button class="accept-btn" @click="acceptRequest(request.id)">同意</button>
            <button class="reject-btn" @click="rejectRequest(request.id)">拒绝</button>
          </div>
        </div>
        <div v-if="!requestsLoading && recentRequests.length === 0" class="list-empty">
          暂无好友申请
        </div>
      </div>

      <button class="section-toggle" @click="friendsOpen = !friendsOpen">
        <svg class="toggle-arrow" :class="{ open: friendsOpen }" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
        </svg>
        <span class="toggle-title">我的好友</span>
        <span class="toggle-count">{{ filteredContacts.length }}</span>
      </button>

      <template v-if="friendsOpen">
        <div v-if="friendsLoading" class="list-empty"><Loader /></div>
        <template v-else>
          <div v-for="group in friendGroups" :key="group.letter" class="letter-group">
            <div class="letter-head">{{ group.letter }}</div>
            <div
              v-for="friend in group.users"
              :key="friend.id"
              class="contact-item"
              :class="{ selected: selectedFriendId === friend.id }"
              role="button"
              tabindex="0"
              @click="selectFriendContact(friend.id)"
              @keydown.enter="selectFriendContact(friend.id)"
              @contextmenu.prevent="openContactMenu($event, friend)"
            >
              <ChatAvatar :user="friend" :size="48" show-status />
              <span class="contact-name">{{ friend.remark || friend.username }}</span>
              <span :class="['contact-status', { online: friend.online }]">{{ friend.online ? '在线' : '离线' }}</span>
              <button class="remove-btn" title="删除好友" @click.stop="askRemove(friend)">×</button>
            </div>
          </div>

          <div v-if="filteredContacts.length === 0" class="list-empty">
            暂无好友，点击右上角添加
          </div>
        </template>
      </template>

      <button class="section-toggle" @click="groupsOpen = !groupsOpen">
        <svg class="toggle-arrow" :class="{ open: groupsOpen }" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
        </svg>
        <span class="toggle-title">我的群聊</span>
        <span class="toggle-count">{{ filteredGroups.length }}</span>
      </button>

      <template v-if="groupsOpen">
        <template v-if="filteredGroups.length > 0">
          <div
            v-for="group in filteredGroups"
            :key="group.id"
            class="contact-item group-item"
            :class="{ selected: selectedGroupId === group.id }"
            role="button"
            tabindex="0"
            @click="selectGroupContact(group.id)"
            @keydown.enter="selectGroupContact(group.id)"
            @contextmenu.prevent="openGroupMenu($event, group)"
          >
            <ChatGroupAvatar :name="group.title" :avatar-url="group.avatarUrl" :size="48" />
            <span class="contact-name">{{ group.title }}</span>
            <span class="contact-status">{{ group.memberCount }} 人</span>
          </div>
        </template>

        <div v-else class="list-empty">
          暂无群聊，点击右上角发起群聊
        </div>
      </template>
    </div>

    <AddFriendDialog v-model:visible="showAddDialog" />

    <GroupCreateDialog v-model:visible="showGroupDialog" />

    <ConfirmDialog
      v-model:visible="showRemoveConfirm"
      :title="removeMessage"
      :loading="confirmBusy"
      confirm-text="确定"
      cancel-text="取消"
      @confirm="confirmRemove"
    />

    <ConfirmDialog
      v-model:visible="showLeaveConfirm"
      :title="leaveMessage"
      :loading="confirmBusy"
      checkbox-label="清空聊天记录"
      confirm-text="确定"
      cancel-text="取消"
      @confirm="confirmLeaveGroup"
    />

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
import { computed, ref } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import AddFriendDialog from './AddFriendDialog.vue';
import GroupCreateDialog from './GroupCreateDialog.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import ChatContextMenu, { type ContextMenuItem } from './ChatContextMenu.vue';
import { groupByInitial } from '@/utils/contactLetter';
import Loader from '@/components/Loader.vue';
import {
  useChatStore,
  type ChatConversation,
  type ChatUser,
  type FriendRequest,
} from '@/composables/useChatStore';

const {
  searchQuery,
  friendRequests,
  filteredContacts,
  friendsLoading,
  requestsLoading,
  chatError,
  conversations,
  acceptRequest,
  rejectRequest,
  removeFriend,
  selectedFriendId,
  selectedGroupId,
  selectFriendContact,
  selectGroupContact,
  selectConversation,
  setMode,
  openChatWith,
  leaveGroupChat,
  clearChatHistory,
} = useChatStore();

const showRequests = ref(false);
const friendsOpen = ref(true);
const groupsOpen = ref(true);
const showAddDialog = ref(false);
const showGroupDialog = ref(false);
const showRemoveConfirm = ref(false);
const pendingRemoveFriend = ref<ChatUser | null>(null);
const showLeaveConfirm = ref(false);
const pendingLeaveGroup = ref<ChatConversation | null>(null);
const confirmBusy = ref(false);

const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const menuMode = ref<'contact' | 'group'>('contact');
const menuContact = ref<ChatUser | null>(null);
const menuGroup = ref<ChatConversation | null>(null);

const menuItems = computed<ContextMenuItem[]>(() => (
  menuMode.value === 'contact'
    ? [
        { key: 'message', label: '发消息' },
        { key: 'remove', label: '删除联系人', danger: true },
      ]
    : [
        { key: 'message', label: '发消息' },
        { key: 'leave', label: '退出群聊', danger: true },
      ]
));

const removeMessage = computed(
  () => `将删除联系人"${pendingRemoveFriend.value?.username || ''}"`
);

const leaveMessage = computed(
  () => `将退出群聊"${pendingLeaveGroup.value?.title || ''}"`
);

const openContactMenu = (event: MouseEvent, friend: ChatUser) => {
  menuMode.value = 'contact';
  menuContact.value = friend;
  menuGroup.value = null;
  menuX.value = event.clientX;
  menuY.value = event.clientY;
  menuVisible.value = true;
};

const openGroupMenu = (event: MouseEvent, group: ChatConversation) => {
  menuMode.value = 'group';
  menuGroup.value = group;
  menuContact.value = null;
  menuX.value = event.clientX;
  menuY.value = event.clientY;
  menuVisible.value = true;
};

const handleMenuSelect = async (key: string) => {
  if (key === 'message') {
    if (menuMode.value === 'contact' && menuContact.value) {
      await openChatWith(menuContact.value);
    } else if (menuGroup.value) {
      selectConversation(menuGroup.value.id);
      setMode('messages');
    }
    return;
  }

  if (key === 'remove' && menuContact.value) {
    askRemove(menuContact.value);
    return;
  }

  if (key === 'leave' && menuGroup.value) {
    pendingLeaveGroup.value = menuGroup.value;
    showLeaveConfirm.value = true;
  }
};

const filteredGroups = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase();
  return conversations.value
    .filter(item => item.type === 'group')
    .filter(item => !keyword || item.title.toLowerCase().includes(keyword));
});

const REQUEST_DISPLAY_WINDOW = 7 * 24 * 60 * 60 * 1000;

const isWithinWeek = (iso: string) => {
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && Date.now() - time <= REQUEST_DISPLAY_WINDOW;
};

// 新的朋友仅展示最近一周的记录（更早的申请仍保留在服务端，等待对方处理）
// 仅展示待处理的申请，已同意/已拒绝/已添加的历史记录不再占位
const recentRequests = computed(() =>
  friendRequests.value.filter(
    item => item.status === 'pending' && isWithinWeek(item.createdAt)
  )
);

const visiblePendingCount = computed(
  () => recentRequests.value.filter(item => item.direction === 'incoming' && item.status === 'pending').length
);

const friendGroups = computed(() => groupByInitial(filteredContacts.value));

const askRemove = (friend: ChatUser) => {
  pendingRemoveFriend.value = friend;
  showRemoveConfirm.value = true;
};

const confirmRemove = async () => {
  const friend = pendingRemoveFriend.value;
  if (!friend || confirmBusy.value) return;
  confirmBusy.value = true;
  try {
    await removeFriend(friend.id);
  } finally {
    confirmBusy.value = false;
    pendingRemoveFriend.value = null;
    showRemoveConfirm.value = false;
  }
};

const confirmLeaveGroup = async (checked: boolean) => {
  const group = pendingLeaveGroup.value;
  if (!group || confirmBusy.value) return;
  confirmBusy.value = true;
  try {
    if (checked) {
      await clearChatHistory(group.id);
    }
    await leaveGroupChat(group.id);
  } finally {
    confirmBusy.value = false;
    pendingLeaveGroup.value = null;
    showLeaveConfirm.value = false;
  }
};

const getStatusText = (request: FriendRequest) => {
  if (request.status === 'cancelled') return '已取消';
  if (request.direction === 'outgoing') {
    if (request.status === 'accepted') return '已同意';
    if (request.status === 'rejected') return '已拒绝';
    return '等待验证';
  }
  if (request.status === 'accepted') return '已添加';
  if (request.status === 'rejected') return '已拒绝';
  return '待处理';
};
</script>

<style scoped>
/* 通讯录列表栏：透明内容区，由父级统一卡片承载边框 */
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

.contact-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.contact-scroll::-webkit-scrollbar {
  width: 5px;
}

.contact-scroll::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 8px;
}

.section-title {
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 2px;
}

.section-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.add-friend-btn,
.group-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.add-friend-btn:hover,
.group-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-primary-text);
}

.add-friend-btn svg,
.group-btn svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  fill: currentColor;
}

.contact-entry {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 16px;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.contact-entry:hover {
  background: var(--theme-hover);
}

.entry-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
}

.entry-icon svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}

.entry-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.entry-name {
  color: var(--theme-text);
  font-size: 16px;
  font-weight: var(--theme-font-title);
}

.entry-sub {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.entry-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--theme-radius);
  background: var(--theme-primary);
  color: var(--theme-button-text);
  font-size: 11px;
  font-weight: 700;
}

.entry-arrow {
  width: 18px;
  height: 18px;
  fill: var(--theme-text-muted);
  transition: transform 0.2s ease;
}

.entry-arrow.open {
  transform: rotate(90deg);
}

.request-list {
  padding: 4px 16px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.request-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px;
  background: var(--theme-surface-muted);
  border-radius: var(--theme-radius);
}

.request-main {
  flex: 1;
  min-width: 0;
}

.request-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.request-name {
  color: var(--theme-text);
  font-size: 14px;
  font-weight: var(--theme-font-title);
}

.request-status {
  color: var(--theme-text-muted);
  font-size: 12px;
  flex-shrink: 0;
}

.request-message {
  margin: 4px 0 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.5;
}

.request-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.accept-btn,
.reject-btn {
  padding: 4px 10px;
  border: 1px solid var(--theme-border);
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.accept-btn {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
}

.accept-btn:hover {
  background: var(--theme-primary-soft);
}

.reject-btn {
  color: var(--theme-text-muted);
}

.reject-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.section-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 16px 16px 6px;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s ease;
}

.section-toggle:hover {
  color: var(--theme-text);
}

.toggle-arrow {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  fill: currentColor;
  transition: transform 0.2s ease;
}

.toggle-arrow.open {
  transform: rotate(90deg);
}

.toggle-title {
  flex: 1;
  font-size: 13px;
  font-weight: var(--theme-font-title);
  letter-spacing: 1px;
}

.toggle-count {
  font-size: 12px;
}

.letter-head {
  padding: 8px 16px 4px;
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.contact-item {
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

.contact-item:hover {
  background: var(--theme-hover);
  box-shadow: var(--theme-shadow-l1);
}

/* 选中态：主题色实色渐变（无透明度），hover 不得覆盖 */
.contact-item.selected,
.contact-item.selected:hover {
  background-image: var(--theme-gradient-primary);
  background-color: transparent;
}

.contact-item.selected .contact-name,
.contact-item.selected .contact-status,
.contact-item.selected .remove-btn {
  color: var(--theme-button-text);
}

.contact-item.selected .contact-status {
  opacity: 0.75;
}

.contact-name {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-status {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.contact-status.online {
  color: var(--theme-primary-text);
}

.remove-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s ease, color 0.2s ease;
}

.contact-item:hover .remove-btn,
.remove-btn:focus {
  opacity: 1;
}

.remove-btn:hover {
  color: #ef4444;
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
