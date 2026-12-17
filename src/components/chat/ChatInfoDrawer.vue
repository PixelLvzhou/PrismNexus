<template>
  <!--
    右侧对象详情面板（第 ④ 栏 · 可折叠）
    结构：外层 .chat-drawer-outer 承担宽度过渡动画 → 内层 drawer 内容
    通过 expanded 布尔值控制展开/收起
  -->
  <div
    class="chat-drawer-outer"
    :class="{ 'is-collapsed': !expanded }"
  >
    <!-- 内层：实际内容容器，始终撑满 outer -->
    <aside v-if="conversation" class="chat-drawer">
      <div class="drawer-body">
        <template v-if="conversation.type === 'group'">
          <label class="member-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
            </svg>
            <input v-model="keyword" type="text" placeholder="搜索群成员" />
          </label>

          <!-- b. 群头像：大图展示 + 点击更换 -->
          <div class="drawer-block">
            <div class="block-title">群头像</div>
            <button
              class="avatar-upload"
              :disabled="!canManage || avatarUploading"
              @click="triggerAvatarPick"
            >
              <ChatGroupAvatar
                :name="conversation.title"
                :avatar-url="conversation.avatarUrl"
                :size="64"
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
          </div>
          <p v-if="avatarError" class="manage-error">{{ avatarError }}</p>

          <!-- c. 群名称：点击铅笔编辑 -->
          <div class="drawer-block">
            <div class="block-title">群名称</div>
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
              class="line-btn"
              :disabled="!canManage"
              @click="startEditName"
            >
              <span class="manage-value">{{ conversation.title }}</span>
              <svg v-if="canManage" class="edit-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
              </svg>
            </button>
          </div>

          <!-- d. 群公告：点击打开公告弹框 -->
          <div class="drawer-block">
            <div class="block-title">群公告</div>
            <button
              class="line-btn"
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

          <div class="drawer-block">
            <div class="block-title">群成员 · {{ members.length }} 人</div>

            <div v-if="loading" class="drawer-empty"><Loader /></div>
            <template v-else-if="members.length > 0">
              <ul class="member-list">
                <li v-for="member in visibleMembers" :key="member.id" class="member-row">
                  <button
                    class="member-avatar-button"
                    :aria-label="`查看${member.username}的资料`"
                    @click="openContactCard($event, toChatUser(member))"
                  >
                    <ChatAvatar :user="toChatUser(member)" :size="32" />
                  </button>
                  <span :class="['member-status-dot', { online: member.online }]"></span>
                  <span :class="['member-status-text', { online: member.online }]">
                    {{ member.online ? '在线' : '离线' }}
                  </span>
                  <span class="member-name" :title="member.username">{{ member.username }}</span>
                </li>
              </ul>

              <div v-if="keyword.trim() && filteredMembers.length === 0" class="drawer-empty">
                没有找到相关成员
              </div>

              <button
                v-if="!keyword.trim() && members.length > COLLAPSED_COUNT"
                class="expand-btn"
                @click="toggleMemberExpand"
              >
                {{ memberExpanded ? '收起' : '查看更多' }}
                <svg :class="{ open: memberExpanded }" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
                </svg>
              </button>
            </template>
            <div v-else class="drawer-empty">暂无群成员</div>
          </div>
        </template>

        <template v-else-if="conversation.peer">
          <div class="drawer-profile">
            <ChatAvatar :user="conversation.peer" :size="64" show-status />
            <span class="drawer-name">{{ conversation.peer.username }}</span>
          </div>

          <div class="contact-info">
            <div class="info-row">
              <span class="info-label">状态</span>
              <span :class="['info-value', { online: peerDetails.online }]">
                {{ peerDetails.online ? '在线' : '离线' }}
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">绿洲・Handle</span>
              <span class="info-value">{{ peerDetails.account || peerDetails.id }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">备注</span>
              <input
                v-if="editingRemark"
                ref="remarkInput"
                v-model="remarkDraft"
                class="info-value remark-input"
                maxlength="20"
                @keydown.enter.prevent="saveRemark"
                @blur="saveRemark"
              />
              <button
                v-else
                class="info-value remark-button"
                :disabled="!isFriend"
                @click="startEditRemark"
              >
                <span :class="{ muted: !peerDetails.remark }">
                  {{ peerDetails.remark || (isFriend ? '添加备注名' : '暂无') }}
                </span>
                <svg v-if="isFriend" class="edit-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                </svg>
              </button>
            </div>
            <div class="info-row">
              <span class="info-label">个性签名</span>
              <span class="info-value">{{ peerDetails.bio || '暂无' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">添加时间</span>
              <span class="info-value">{{ peerFriendSince }}</span>
            </div>
          </div>
        </template>
      </div>

      <!-- 底部固定操作区：不随内容滚动 -->
      <div v-if="conversation.type === 'group'" class="drawer-footer">
        <div class="footer-btn-row">
          <button class="ghost-btn" @click="openMemberDialog('invite')">添加成员</button>
          <button v-if="canManage" class="ghost-btn" @click="openMemberDialog('remove')">移除成员</button>
        </div>
        <button class="danger-row" @click="confirmAction = 'clear'">清空聊天记录</button>
        <button class="danger-row" @click="confirmAction = 'leave'">退出群聊</button>
      </div>
      <div v-else-if="conversation.peer" class="drawer-footer">
        <button v-if="isFriend" class="danger-row" @click="confirmAction = 'remove'">
          删除联系人
        </button>
        <button v-else class="primary-row" @click="addFriendVisible = true">
          添加好友到通讯录
        </button>
      </div>

      <AddFriendDialog
        v-if="conversation.peer"
        v-model:visible="addFriendVisible"
        :target-user="conversation.peer"
      />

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
  </div>

  <ContactHoverCard
    :visible="contactCardVisible"
    :user="contactCardUser"
    :current-user-id="currentUserId"
    :x="contactCardX"
    :y="contactCardY"
    @close="contactCardVisible = false"
    @message="startContactChat"
  />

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
import ContactHoverCard from './ContactHoverCard.vue';
import AddFriendDialog from './AddFriendDialog.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import GroupAnnouncementDialog from './GroupAnnouncementDialog.vue';
import GroupMemberManageDialog from './GroupMemberManageDialog.vue';
import type { ChatGroupMember } from '@/api/chat';
import { useChatStore, type ChatConversation, type ChatUser } from '@/composables/useChatStore';
import { toneFor } from '@/composables/useNameTone';
import Loader from '@/components/Loader.vue';

const COLLAPSED_COUNT = 15;

const props = defineProps<{
  /** 面板当前是否展开 */
  expanded: boolean;
  conversation: ChatConversation | null;
  currentUserId: number;
}>();

const emit = defineEmits<{
  (e: 'collapse'): void;
}>();

const {
  contacts,
  loadGroupMembers,
  clearChatHistory,
  leaveGroupChat,
  removeFriend,
  renameGroupChat,
  updateGroupAvatarChat,
  updateGroupAnnouncementChat,
  updateFriendRemarkChat,
  openChatWith,
} = useChatStore();

const members = ref<ChatGroupMember[]>([]);
const loading = ref(false);
const memberExpanded = ref(false);   // 成员列表展开状态（注意：与面板 expanded 不同，这里变量名调整）
const keyword = ref('');
const memberDialogVisible = ref(false);
const memberDialogMode = ref<'invite' | 'remove'>('invite');
const confirmAction = ref<'clear' | 'leave' | 'remove' | null>(null);
const confirmBusy = ref(false);
const addFriendVisible = ref(false);

const avatarInput = ref<HTMLInputElement | null>(null);
const avatarUploading = ref(false);
const avatarError = ref('');
const editingName = ref(false);
const nameDraft = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
const announcementVisible = ref(false);
const announcementSaving = ref(false);
const editingRemark = ref(false);
const remarkDraft = ref('');
const remarkInput = ref<HTMLInputElement | null>(null);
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

const canManage = computed(() => {
  const current = props.conversation;
  return !!current && current.ownerId !== null && current.ownerId === props.currentUserId;
});

const isFriend = computed(() => {
  const peerId = props.conversation?.peer?.id;
  return !!peerId && contacts.value.some(item => item.id === peerId);
});

const peerDetails = computed<ChatUser>(() => {
  const peer = props.conversation?.peer;
  const contact = contacts.value.find(item => item.id === peer?.id);
  return contact || peer || {
    id: 0,
    username: '',
    avatar_url: null,
    online: false,
  };
});

const peerFriendSince = computed(() => {
  if (!isFriend.value) return '未知';
  return peerDetails.value.friendSince?.slice(0, 10) || '未知';
});

const sortedMembers = computed(() => {
  const list = [...members.value];
  const currentIndex = list.findIndex(member => member.id === props.currentUserId);
  if (currentIndex < 0) return list;

  const [currentMember] = list.splice(currentIndex, 1);
  const targetIndex = canManage.value ? 0 : Math.min(1, list.length);
  list.splice(targetIndex, 0, currentMember);
  return list;
});

const filteredMembers = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  if (!query) return sortedMembers.value;
  return sortedMembers.value.filter(member => member.username.toLowerCase().includes(query));
});

const visibleMembers = computed(() => {
  if (keyword.value.trim()) return filteredMembers.value;
  return memberExpanded.value ? sortedMembers.value : sortedMembers.value.slice(0, COLLAPSED_COUNT);
});

const toChatUser = (member: ChatGroupMember): ChatUser => {
  const contact = contacts.value.find(item => item.id === member.id);
  return {
    id: member.id,
    username: member.username,
    account: member.account || contact?.account || '',
    avatar_url: member.avatar_url || contact?.avatar_url || null,
    online: member.online,
    bio: member.bio || contact?.bio || '',
    role: member.role,
    remark: contact?.remark || '',
    friendSince: contact?.friendSince || '',
  };
};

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

const startEditRemark = () => {
  if (!isFriend.value) return;
  remarkDraft.value = peerDetails.value.remark || '';
  editingRemark.value = true;
  nextTick(() => {
    remarkInput.value?.focus();
    remarkInput.value?.select();
  });
};

const saveRemark = async () => {
  if (!editingRemark.value) return;
  const peerId = props.conversation?.peer?.id;
  const remark = remarkDraft.value.trim();
  editingRemark.value = false;

  if (!peerId || remark === (peerDetails.value.remark || '')) return;
  await updateFriendRemarkChat(peerId, remark);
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
  if (confirmAction.value === 'remove') {
    return `将删除联系人"${props.conversation?.peer?.username || ''}"`;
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
      memberExpanded.value = false;
    }
  } else if (confirmAction.value === 'remove') {
    if (current.peer) {
      await removeFriend(current.peer.id);
    }
  } else {
    if (checked) {
      await clearChatHistory(current.id);
    }
    const success = await leaveGroupChat(current.id);
    if (success) {
      emit('collapse');
    }
  }

  confirmBusy.value = false;
  confirmAction.value = null;
};

// 成员展开/收起按钮点击处理（避免与 expanded prop 同名冲突）
const toggleMemberExpand = () => {
  memberExpanded.value = !memberExpanded.value;
};

watch(
  () => [props.expanded, props.conversation?.id] as const,
  async ([expanded]) => {
    contactCardVisible.value = false;
    if (!expanded) {
      confirmAction.value = null;
      return;
    }
    memberExpanded.value = false;
    keyword.value = '';
    memberDialogVisible.value = false;
    addFriendVisible.value = false;
    editingRemark.value = false;
    remarkDraft.value = '';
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
/* ============ 内层详情面板（内凹卡片 · 无分割线）============ */
.chat-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  background: transparent;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-panel-inset-shadow);
}

/* ============ 面板滚动区 ============ */
.drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px;
}

.drawer-body::-webkit-scrollbar {
  width: 4px;
}

.drawer-body::-webkit-scrollbar-thumb {
  background: var(--theme-border);
}

/* ============ 成员搜索 ============ */
.member-search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  margin-bottom: 20px;
  padding: 0 8px;
  background: var(--chat-search-bg);
  border-radius: var(--theme-radius);
}

.member-search svg {
  width: 16px;
  height: 16px;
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

/* ============ 个人/群资料头部 ============ */
.drawer-profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 12px;
  margin-bottom: 14px;
  background: transparent;
  border-radius: var(--theme-radius);
}

.drawer-name {
  color: var(--theme-text);
  font-size: 15px;
  font-weight: var(--theme-font-title);
  text-align: center;
  word-break: break-all;
}

.drawer-status {
  color: var(--theme-text-muted);
  font-size: 13px;
}

.drawer-status.online {
  color: var(--theme-primary-text);
}

/* ============ 分区（标题在上、内容在下 · 无底色）============ */
.drawer-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 区块之间拉开间距作为区隔 */
.drawer-block + .drawer-block {
  margin-top: 26px;
}

.block-title {
  color: var(--theme-text-muted);
  font-size: 12px;
  letter-spacing: 0.5px;
}

.avatar-upload {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  text-align: center;
  cursor: pointer;
}

.avatar-upload:disabled {
  cursor: default;
}

.avatar-hint {
  color: var(--theme-text-muted);
  font-size: 13px;
}

.line-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.line-btn:disabled {
  cursor: default;
}

.manage-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.edit-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.name-input {
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--theme-primary);
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.announcement-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text-muted);
  font-size: 13px;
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
  font-size: 12px;
}

/* ============ 群成员区 ============ */
.member-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 6px;
  background: transparent;
  border-radius: var(--theme-radius);
  transition: background 0.15s ease;
}

.member-row:hover {
  background: var(--theme-hover);
}

.member-avatar-button {
  display: inline-flex;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  cursor: pointer;
}

.member-status-dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--theme-text-muted);
}

.member-status-dot.online {
  background: var(--theme-primary);
}

.member-status-text {
  flex-shrink: 0;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.member-status-text.online {
  color: var(--theme-primary-text);
}

.member-name {
  margin-left: auto;
  min-width: 0;
  color: var(--theme-text);
  font-size: 13px;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.expand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  margin-top: 10px;
  padding: 6px 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  border-radius: var(--theme-radius);
}

.expand-btn:hover {
  background: var(--theme-hover);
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
  padding: 16px 0;
  color: var(--theme-text-muted);
  font-size: 13px;
  text-align: center;
}

/* ============ 底部固定操作区（不随内容滚动）============ */
.drawer-footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 16px 14px;
}

.footer-btn-row {
  display: flex;
  gap: 8px;
}

.ghost-btn {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.ghost-btn:hover {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
}

.primary-row {
  width: 100%;
  min-height: 34px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  text-align: center;
  transition: box-shadow 0.15s ease;
}

.primary-row:hover {
  box-shadow: var(--theme-shadow-l1);
}

.danger-row {
  width: 100%;
  padding: 8px 6px;
  border: none;
  background: transparent;
  color: #ef4444;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  text-align: center;
  border-radius: var(--theme-radius);
  transition: background 0.15s ease;
}

.danger-row:hover {
  background: rgba(239, 68, 68, 0.08);
}

/* ============ 联系人信息行 ============ */
.contact-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.contact-info .info-row {
  gap: 8px;
  margin-bottom: 0;
  padding: 6px 4px;
  line-height: 20px;
}

.contact-info .info-label {
  width: 88px;
}

.info-row {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: transparent;
  border-radius: var(--theme-radius);
  font-size: 13px;
  margin-bottom: 8px;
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

.info-value.online {
  color: var(--theme-primary-text);
  font-weight: var(--theme-font-title);
}

.remark-button {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.remark-button > span {
  flex: 1;
  min-width: 0;
}

.remark-button:not(:disabled):hover {
  color: var(--theme-primary-text);
}

.remark-button:disabled {
  cursor: default;
}

.remark-button .muted {
  color: var(--theme-text-muted);
}

.remark-input {
  width: 100%;
  height: 24px;
  margin: -2px 0;
  padding: 0 6px;
  border: 1px solid var(--theme-primary);
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text);
  font: inherit;
  outline: none;
}

@media (max-width: 640px) {
  .contact-info .info-row {
    flex-direction: column;
    gap: 2px;
    padding-right: 0;
    padding-left: 0;
  }

  .contact-info .info-label {
    width: auto;
  }

  .contact-info .info-value {
    flex: none;
    width: 100%;
  }
}
</style>
