<template>
  <section class="detail-panel">
    <div v-if="friend" class="detail-card">
      <div class="profile-head">
        <ChatAvatar :user="friend" :size="74" show-status />
        <div class="profile-main">
          <h2>{{ displayRemark || friend.username }}</h2>
          <p class="profile-sub">绿洲・Handle：{{ friend.account || friend.id }}</p>
          <p :class="['profile-status', { online: friend.online }]">
            {{ friend.online ? '在线' : '离线' }}
          </p>
        </div>
        <button class="more-btn" title="更多" @click.stop="openMenu">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
          </svg>
        </button>
      </div>

      <div class="detail-divider"></div>

      <div class="section-title">联系人信息</div>

      <div class="detail-field">
        <span class="field-label">备注</span>
        <input
          v-if="editingRemark"
          ref="remarkInput"
          v-model="remarkDraft"
          class="remark-input"
          maxlength="20"
          @keydown.enter.prevent="saveRemark"
          @blur="saveRemark"
        />
        <button v-else class="remark-box" @click="startEditRemark">
          <span :class="['remark-text', { muted: !displayRemark }]">
            {{ displayRemark || '添加备注名' }}
          </span>
          <svg class="edit-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
          </svg>
        </button>
      </div>

      <div class="section-title more">更多信息</div>

      <div class="detail-field">
        <span class="field-label">个性签名</span>
        <span class="field-value">{{ friend.bio || '暂无' }}</span>
      </div>
      <div v-if="friendSince" class="detail-field">
        <span class="field-label">添加时间</span>
        <span class="field-value">{{ friendSince }}</span>
      </div>

      <div class="detail-actions">
        <button class="primary-action" @click="openFriendChat">发消息</button>
      </div>

      <ChatContextMenu
        :visible="menuVisible"
        :x="menuX"
        :y="menuY"
        :items="menuItems"
        @close="menuVisible = false"
        @select="handleMenuSelect"
      />

      <ConfirmDialog
        v-model:visible="showRemoveConfirm"
        :title="removeTitle"
        confirm-text="确定"
        cancel-text="取消"
        @confirm="confirmRemove"
      />
    </div>

    <div v-else-if="group" class="detail-card">
      <div class="profile-head">
        <ChatGroupAvatar :name="group.title" :avatar-url="group.avatarUrl" :size="74" />
        <div class="profile-main">
          <h2>{{ group.title }}</h2>
          <p class="profile-sub">群聊 · {{ group.memberCount }} 人</p>
        </div>
      </div>

      <div class="detail-divider"></div>

      <div class="detail-field members-field">
        <span class="field-label">群成员</span>
        <div class="member-grid">
          <div v-for="member in visibleMembers" :key="member.id" class="member-cell">
            <ChatAvatar :user="member" :size="44" />
            <span class="member-name">{{ member.username }}</span>
          </div>
        </div>
        <div v-if="membersLoading" class="members-tip"><Loader /></div>
      </div>

      <div class="detail-actions">
        <button class="primary-action" @click="enterGroupChat">进入群聊</button>
      </div>
    </div>

    <div v-else class="detail-empty">选择联系人查看详情</div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import ChatContextMenu, { type ContextMenuItem } from './ChatContextMenu.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import type { ChatGroupMember } from '@/api/chat';
import { useChatStore } from '@/composables/useChatStore';
import Loader from '@/components/Loader.vue';

const {
  selectedFriend: friend,
  selectedGroup: group,
  loadGroupMembers,
  openChatWith,
  selectConversation,
  setMode,
  removeFriend,
  updateFriendRemarkChat,
} = useChatStore();

const members = ref<ChatGroupMember[]>([]);
const membersLoading = ref(false);

const editingRemark = ref(false);
const remarkDraft = ref('');
const remarkInput = ref<HTMLInputElement | null>(null);
const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);
const showRemoveConfirm = ref(false);

const menuItems: ContextMenuItem[] = [
  { key: 'remove', label: '删除联系人', danger: true },
];

const displayRemark = computed(() => friend.value?.remark || '');

const friendSince = computed(() => {
  const value = friend.value?.friendSince || '';
  return value ? value.slice(0, 10) : '';
});

const removeTitle = computed(
  () => `将删除联系人"${displayRemark.value || friend.value?.username || ''}"`
);

const visibleMembers = computed(() => members.value.slice(0, 12));

watch(
  () => group.value?.id,
  async (conversationId) => {
    if (!conversationId) {
      members.value = [];
      return;
    }

    membersLoading.value = true;
    members.value = await loadGroupMembers(conversationId);
    membersLoading.value = false;
  },
  { immediate: true }
);

watch(
  () => friend.value?.id,
  () => {
    editingRemark.value = false;
    menuVisible.value = false;
    showRemoveConfirm.value = false;
  }
);

const openFriendChat = () => {
  if (friend.value) {
    openChatWith(friend.value);
  }
};

const enterGroupChat = () => {
  if (!group.value) return;
  selectConversation(group.value.id);
  setMode('messages');
};

const openMenu = (event: MouseEvent) => {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  menuX.value = rect.right - 150;
  menuY.value = rect.bottom + 6;
  menuVisible.value = true;
};

const handleMenuSelect = (key: string) => {
  if (key === 'remove') {
    showRemoveConfirm.value = true;
  }
};

const confirmRemove = async () => {
  if (friend.value) {
    await removeFriend(friend.value.id);
  }
};

const startEditRemark = () => {
  if (!friend.value) return;
  remarkDraft.value = friend.value.remark || '';
  editingRemark.value = true;
  nextTick(() => {
    remarkInput.value?.focus();
    remarkInput.value?.select();
  });
};

const saveRemark = async () => {
  if (!editingRemark.value || !friend.value) return;
  const remark = remarkDraft.value.trim();
  editingRemark.value = false;
  await updateFriendRemarkChat(friend.value.id, remark);
};
</script>

<style scoped>
.detail-panel {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: 48px;
  background: var(--theme-panel-surface);
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-panel-shadow);
}

.detail-card {
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
}

.profile-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 22px;
  padding-right: 36px;
}

.profile-main h2 {
  margin: 0 0 6px;
  color: var(--theme-text);
  font-size: 24px;
  font-weight: 600;
}

.profile-sub {
  margin: 0 0 4px;
  color: var(--theme-text-muted);
  font-size: 16px;
}

.profile-status {
  margin: 0;
  color: var(--theme-text-muted);
  font-size: 15px;
}

.profile-status.online {
  color: var(--theme-primary-text);
}

.more-btn {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
}

.more-btn:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.more-btn svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

.detail-divider {
  height: 1px;
  margin: 26px 0 20px;
  background: var(--theme-border);
}

.section-title {
  margin: 0 0 14px;
  color: var(--theme-text-muted);
  font-size: 16px;
  font-weight: 600;
}

.section-title.more {
  margin-top: 4px;
  padding-top: 18px;
  border-top: 1px solid var(--theme-panel-border);
}

.detail-field {
  display: flex;
  gap: 18px;
  margin-bottom: 16px;
  font-size: 17px;
}

.field-label {
  width: 80px;
  flex-shrink: 0;
  color: var(--theme-text-muted);
  white-space: nowrap;
}

.field-value {
  flex: 1;
  color: var(--theme-text);
  word-break: break-word;
}

.field-value.muted {
  color: var(--theme-text-muted);
}

.remark-box {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.remark-box:hover {
  background: var(--theme-hover);
}

.remark-text {
  color: var(--theme-text);
  font-size: 17px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remark-text.muted {
  color: var(--theme-text-muted);
}

.edit-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.remark-box:hover .edit-icon,
.remark-box:focus-visible .edit-icon {
  opacity: 1;
}

.remark-input {
  width: 170px;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--theme-primary);
  border-radius: 4px;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 17px;
  outline: none;
}

.members-field {
  flex-direction: column;
  gap: 12px;
}

.member-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 22px;
}

.member-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 56px;
}

.member-name {
  width: 100%;
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 14px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.members-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  margin: 4px 0 0;
  color: var(--theme-text-muted);
  font-size: 15px;
}

.detail-actions {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

.primary-action {
  min-width: 132px;
  height: 42px;
  padding: 0 26px;
  border: 1px solid var(--theme-primary);
  border-radius: var(--theme-radius);
  background: var(--theme-primary);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  cursor: pointer;
}

.primary-action:hover {
  opacity: 0.88;
}

.detail-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  height: 100%;
  color: var(--theme-text-muted);
  font-size: 14px;
}
</style>
