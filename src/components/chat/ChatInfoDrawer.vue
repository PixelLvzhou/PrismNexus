<template>
  <div v-if="visible && conversation" class="drawer-backdrop" @click="emit('close')"></div>

  <transition name="drawer">
    <aside v-if="visible && conversation" class="chat-drawer">
      <header class="drawer-head">
        <h3>{{ conversation.type === 'group' ? '群聊信息' : '联系人信息' }}</h3>
        <button class="drawer-close" title="关闭" @click="emit('close')">×</button>
      </header>

      <div class="drawer-body">
        <template v-if="conversation.type === 'group'">
          <label class="member-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
            </svg>
            <input v-model="keyword" type="text" placeholder="搜索群成员" />
          </label>

          <div class="drawer-profile">
            <ChatGroupAvatar
              :name="conversation.title"
              :avatar-url="conversation.avatarUrl"
              :size="64"
            />
            <span class="drawer-name">{{ conversation.title }} ({{ conversation.memberCount }})</span>
          </div>

          <div class="group-manage">
            <div class="manage-block">
              <span class="manage-label">群头像</span>
              <button
                class="avatar-upload"
                :disabled="!canManage || avatarUploading"
                @click="triggerAvatarPick"
              >
                <ChatGroupAvatar
                  :name="conversation.title"
                  :avatar-url="conversation.avatarUrl"
                  :size="40"
                />
                <span class="avatar-hint">
                  {{ canManage ? (avatarUploading ? '上传中...' : '点击更换群头像') : '仅群主可修改' }}
                </span>
              </button>
              <input
                ref="avatarInput"
                class="file-input"
                type="file"
                accept="image/*"
                @change="handleAvatarChange"
              />
              <p v-if="avatarError" class="manage-error">{{ avatarError }}</p>
            </div>

            <div class="manage-block">
              <span class="manage-label">群聊名称</span>
              <input
                v-if="editingName"
                ref="nameInput"
                v-model="nameDraft"
                class="name-input"
                maxlength="30"
                @keydown.enter.prevent="saveName"
                @blur="saveName"
              />
              <button
                v-else
                class="name-line"
                :disabled="!canManage"
                @click="startEditName"
              >
                <span class="manage-value">{{ conversation.title }}</span>
                <svg v-if="canManage" class="edit-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                </svg>
              </button>
            </div>

            <div class="manage-block">
              <span class="manage-label">群公告</span>
              <button
                class="announcement-line"
                :disabled="!canManage && !conversation.announcement"
                @click="openAnnouncement"
              >
                <span class="manage-value announcement-value">
                  {{ conversation.announcement || (canManage ? '发布后会通知全部群成员' : '暂无群公告') }}
                </span>
                <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
                </svg>
              </button>
            </div>
          </div>

          <div class="drawer-section-title">群成员 · {{ members.length }} 人</div>

          <div v-if="loading" class="drawer-empty">加载中...</div>
          <template v-else-if="members.length > 0">
            <div class="member-grid">
              <div v-for="member in visibleMembers" :key="member.id" class="member-cell">
                <ChatAvatar :user="toChatUser(member)" :size="42" show-status />
                <span class="member-name">{{ member.username }}</span>
              </div>

              <button class="member-cell action-cell" @click="openMemberDialog('invite')">
                <span class="action-box">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                  </svg>
                </span>
                <span class="member-name">添加</span>
              </button>

              <button
                v-if="canManage"
                class="member-cell action-cell"
                @click="openMemberDialog('remove')"
              >
                <span class="action-box">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 13H5v-2h14v2z" />
                  </svg>
                </span>
                <span class="member-name">移除</span>
              </button>
            </div>

            <div v-if="keyword.trim() && filteredMembers.length === 0" class="drawer-empty">
              没有找到相关成员
            </div>

            <button
              v-if="!keyword.trim() && members.length > COLLAPSED_COUNT"
              class="expand-btn"
              @click="expanded = !expanded"
            >
              {{ expanded ? '收起' : '查看更多' }}
              <svg :class="{ open: expanded }" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
              </svg>
            </button>
          </template>
          <div v-else class="drawer-empty">暂无群成员</div>

          <div class="drawer-actions">
            <button class="danger-row" @click="confirmAction = 'clear'">清空聊天记录</button>
            <button class="danger-row" @click="confirmAction = 'leave'">退出群聊</button>
          </div>
        </template>

        <template v-else-if="conversation.peer">
          <div class="drawer-profile">
            <ChatAvatar :user="conversation.peer" :size="64" show-status />
            <span class="drawer-name">{{ conversation.peer.username }}</span>
            <span :class="['drawer-status', { online: conversation.peer.online }]">
              {{ conversation.peer.online ? '在线' : '离线' }}
            </span>
          </div>

          <div class="info-row">
            <span class="info-label">个性签名</span>
            <span class="info-value">{{ conversation.peer.bio || '暂无' }}</span>
          </div>
          <div v-if="conversation.peer.role" class="info-row">
            <span class="info-label">身份</span>
            <span class="info-value">{{ conversation.peer.role }}</span>
          </div>
        </template>
      </div>

      <GroupMemberManageDialog
        v-model:visible="memberDialogVisible"
        :mode="memberDialogMode"
        :conversation-id="conversation.id"
        :members="members"
        :owner-id="conversation.ownerId"
        :current-user-id="currentUserId"
        @done="refresh"
      />

      <GroupAnnouncementDialog
        v-model:visible="announcementVisible"
        :group-name="conversation.title"
        :content="conversation.announcement"
        :readonly="!canManage"
        :saving="announcementSaving"
        @save="saveAnnouncement"
      />
    </aside>
  </transition>

  <ConfirmDialog
    :visible="confirmAction !== null"
    :title="confirmTitle"
    :confirm-text="confirmAction === 'clear' ? '清空' : '确定'"
    :checkbox-label="confirmAction === 'leave' ? '清空聊天记录' : ''"
    :loading="confirmBusy"
    @update:visible="onConfirmVisible"
    @confirm="handleConfirm"
  />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import GroupAnnouncementDialog from './GroupAnnouncementDialog.vue';
import GroupMemberManageDialog from './GroupMemberManageDialog.vue';
import type { ChatGroupMember } from '@/api/chat';
import { useChatStore, type ChatConversation, type ChatUser } from '@/composables/useChatStore';

const COLLAPSED_COUNT = 15;

const props = defineProps<{
  visible: boolean;
  conversation: ChatConversation | null;
  currentUserId: number;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const {
  loadGroupMembers,
  clearChatHistory,
  leaveGroupChat,
  renameGroupChat,
  updateGroupAvatarChat,
  updateGroupAnnouncementChat,
} = useChatStore();

const members = ref<ChatGroupMember[]>([]);
const loading = ref(false);
const expanded = ref(false);
const keyword = ref('');
const memberDialogVisible = ref(false);
const memberDialogMode = ref<'invite' | 'remove'>('invite');
const confirmAction = ref<'clear' | 'leave' | null>(null);
const confirmBusy = ref(false);

const avatarInput = ref<HTMLInputElement | null>(null);
const avatarUploading = ref(false);
const avatarError = ref('');
const editingName = ref(false);
const nameDraft = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
const announcementVisible = ref(false);
const announcementSaving = ref(false);

const canManage = computed(() => {
  const current = props.conversation;
  return !!current && current.ownerId !== null && current.ownerId === props.currentUserId;
});

const filteredMembers = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  if (!query) return members.value;
  return members.value.filter(member => member.username.toLowerCase().includes(query));
});

const visibleMembers = computed(() => {
  if (keyword.value.trim()) return filteredMembers.value;
  return expanded.value ? members.value : members.value.slice(0, COLLAPSED_COUNT);
});

const toChatUser = (member: ChatGroupMember): ChatUser => ({
  id: member.id,
  username: member.username,
  avatar_url: member.avatar_url || null,
  online: member.online,
  bio: member.bio,
  role: member.role,
});

const refresh = async () => {
  const current = props.conversation;
  if (!current || current.type !== 'group') {
    members.value = [];
    return;
  }
  loading.value = true;
  members.value = await loadGroupMembers(current.id);
  loading.value = false;
};

const openMemberDialog = (mode: 'invite' | 'remove') => {
  memberDialogMode.value = mode;
  memberDialogVisible.value = true;
};

const triggerAvatarPick = () => {
  if (!canManage.value || avatarUploading.value) return;
  avatarInput.value?.click();
};

const readFileAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('读取图片失败'));
  reader.readAsDataURL(file);
});

const handleAvatarChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  const current = props.conversation;

  if (!file || !current || !canManage.value) return;

  if (!file.type.startsWith('image/')) {
    avatarError.value = '请选择图片文件';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    avatarError.value = '图片大小不能超过 5MB';
    return;
  }

  avatarError.value = '';
  avatarUploading.value = true;

  try {
    const base64 = await readFileAsDataUrl(file);
    const success = await updateGroupAvatarChat(current.id, base64);
    if (!success) {
      avatarError.value = '上传失败，请稍后重试';
    }
  } catch (error) {
    avatarError.value = '上传失败，请稍后重试';
  }

  avatarUploading.value = false;
};

const startEditName = () => {
  const current = props.conversation;
  if (!current || !canManage.value) return;
  nameDraft.value = current.title;
  editingName.value = true;
  nextTick(() => {
    nameInput.value?.focus();
    nameInput.value?.select();
  });
};

const saveName = async () => {
  const current = props.conversation;
  if (!editingName.value || !current) return;

  const name = nameDraft.value.trim();
  editingName.value = false;

  if (!name || name === current.title) return;
  await renameGroupChat(current.id, name);
};

const openAnnouncement = () => {
  const current = props.conversation;
  if (!current) return;
  if (!canManage.value && !current.announcement) return;
  announcementVisible.value = true;
};

const saveAnnouncement = async (content: string) => {
  const current = props.conversation;
  if (!current) return;

  announcementSaving.value = true;
  const success = await updateGroupAnnouncementChat(current.id, content);
  announcementSaving.value = false;

  if (success) {
    announcementVisible.value = false;
  }
};

const confirmTitle = computed(() => {
  if (confirmAction.value === 'clear') return '清空聊天记录?';
  if (confirmAction.value === 'leave') {
    return `将退出群聊"${props.conversation?.title || ''}"`;
  }
  return '';
});

const onConfirmVisible = (visible: boolean) => {
  if (!visible && !confirmBusy.value) {
    confirmAction.value = null;
  }
};

const handleConfirm = async (checked: boolean) => {
  const current = props.conversation;
  if (!current || !confirmAction.value) return;

  confirmBusy.value = true;

  if (confirmAction.value === 'clear') {
    const success = await clearChatHistory(current.id);
    if (success) {
      expanded.value = false;
    }
  } else {
    if (checked) {
      await clearChatHistory(current.id);
    }
    const success = await leaveGroupChat(current.id);
    if (success) {
      emit('close');
    }
  }

  confirmBusy.value = false;
  confirmAction.value = null;
};

watch(
  () => [props.visible, props.conversation?.id] as const,
  async ([visible]) => {
    if (!visible) {
      confirmAction.value = null;
      return;
    }
    expanded.value = false;
    keyword.value = '';
    memberDialogVisible.value = false;
    confirmAction.value = null;
    announcementVisible.value = false;
    editingName.value = false;
    avatarError.value = '';
    members.value = [];
    await refresh();
  },
  { immediate: true }
);
</script>

<style scoped>
.drawer-backdrop {
  position: absolute;
  inset: 0;
  z-index: 15;
}

.chat-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  width: 300px;
  background: var(--theme-surface);
  border-left: 1px solid var(--theme-border);
  box-shadow: -6px 0 18px rgba(0, 0, 0, 0.12);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: transform 0.22s ease, opacity 0.22s ease;
}

.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  flex-shrink: 0;
  padding: 0 16px;
  border-bottom: 1px solid var(--theme-border);
}

.drawer-head h3 {
  margin: 0;
  color: var(--theme-text);
  font-size: 16px;
  font-weight: 600;
}

.drawer-close {
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.drawer-close:hover {
  color: var(--theme-text);
}

.drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
}

.member-search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  margin-bottom: 14px;
  padding: 0 10px;
  border: 1px solid var(--theme-border);
  border-radius: 6px;
  background: var(--chat-dialog-muted);
}

.member-search svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.member-search input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.drawer-profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--chat-divider);
}

.drawer-name {
  color: var(--theme-text);
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  word-break: break-all;
}

.drawer-status {
  color: var(--theme-text-muted);
  font-size: 14px;
}

.drawer-status.online {
  color: var(--theme-primary-text);
}

.group-manage {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--chat-divider);
}

.manage-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.manage-label {
  color: var(--theme-text-muted);
  font-size: 14px;
}

.avatar-upload {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.avatar-upload:disabled {
  cursor: default;
}

.avatar-hint {
  color: var(--theme-text-muted);
  font-size: 14px;
}

.name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.name-line:disabled {
  cursor: default;
}

.manage-value {
  color: var(--theme-text);
  font-size: 15px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.edit-icon {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.name-input {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--theme-primary);
  border-radius: 5px;
  background: var(--chat-dialog-muted);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 15px;
  outline: none;
}

.announcement-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.announcement-line:disabled {
  cursor: default;
}

.announcement-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text-muted);
  font-size: 14px;
}

.chevron {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.file-input {
  display: none;
}

.manage-error {
  margin: 0;
  color: #ef4444;
  font-size: 11px;
}

.drawer-section-title {
  margin: 16px 0 10px;
  color: var(--theme-text-muted);
  font-size: 14px;
  font-weight: 600;
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px 6px;
}

.member-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.member-name {
  width: 100%;
  color: var(--theme-text-muted);
  font-size: 13px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-cell {
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  cursor: pointer;
}

.action-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px dashed var(--theme-border);
  border-radius: 6px;
  color: var(--theme-text-muted);
  transition: border-color 0.2s ease, color 0.2s ease;
}

.action-cell:hover .action-box {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
}

.action-box svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

.expand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  margin-top: 12px;
  padding: 6px 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
}

.expand-btn:hover {
  color: var(--theme-primary-text);
}

.expand-btn svg {
  width: 14px;
  height: 14px;
  fill: currentColor;
  transform: rotate(90deg);
  transition: transform 0.2s ease;
}

.expand-btn svg.open {
  transform: rotate(-90deg);
}

.drawer-empty {
  padding: 24px 0;
  color: var(--theme-text-muted);
  font-size: 14px;
  text-align: center;
}

.drawer-actions {
  margin-top: 20px;
  border-top: 1px solid var(--chat-divider);
}

.danger-row {
  width: 100%;
  padding: 12px 0;
  border: none;
  border-bottom: 1px solid var(--chat-divider);
  background: transparent;
  color: #ef4444;
  font-family: inherit;
  font-size: 15px;
  cursor: pointer;
}

.info-row {
  display: flex;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--chat-divider);
  font-size: 14px;
}

.info-label {
  width: 64px;
  flex-shrink: 0;
  color: var(--theme-text-muted);
}

.info-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  word-break: break-word;
}
</style>
