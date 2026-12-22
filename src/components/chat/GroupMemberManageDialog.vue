<template>
  <Teleport to="body">
    <div v-if="visible" class="dialog-overlay" @click.self="close">
      <div class="manage-dialog">
        <div class="pane-left">
          <label class="pane-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
            </svg>
            <input v-model="keyword" type="text" placeholder="搜索" />
          </label>

          <div class="pane-list">
            <template v-if="mode === 'invite'">
              <button class="section-toggle" @click="contactsOpen = !contactsOpen">
                <svg class="toggle-arrow" :class="{ open: contactsOpen }" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
                </svg>
                <span class="section-title">联系人</span>
              </button>

              <template v-if="contactsOpen">
                <div v-if="groupedCandidates.length === 0" class="pane-empty">
                  没有可添加的联系人
                </div>
                <div v-for="group in groupedCandidates" :key="group.letter" class="letter-group">
                  <div class="letter-head">{{ group.letter }}</div>
                  <button
                    v-for="friend in group.users"
                    :key="friend.id"
                    class="candidate-item"
                    @click="toggle(friend)"
                  >
                    <span class="select-dot" :class="{ checked: selectedIds.includes(friend.id) }">
                      <svg v-if="selectedIds.includes(friend.id)" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9.55 17.3 5.2 12.95l1.4-1.4 2.95 2.95 7.85-7.85 1.4 1.4z" />
                      </svg>
                    </span>
                    <ChatAvatar :user="friend" :size="38" show-status />
                    <span class="candidate-name">{{ friend.username }}</span>
                  </button>
                </div>
              </template>

              <template v-if="searchedColleagues.length > 0 || candidateLoading">
                <div class="section-label">搜索到的同事</div>
                <div v-if="candidateLoading" class="pane-empty"><Loader text="搜索中..." /></div>
                <button
                  v-for="person in searchedColleagues"
                  :key="person.id"
                  class="candidate-item"
                  @click="toggle(person)"
                >
                  <span class="select-dot" :class="{ checked: selectedIds.includes(person.id) }">
                    <svg v-if="selectedIds.includes(person.id)" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.55 17.3 5.2 12.95l1.4-1.4 2.95 2.95 7.85-7.85 1.4 1.4z" />
                    </svg>
                  </span>
                  <ChatAvatar :user="person" :size="38" show-status />
                  <span class="candidate-name">{{ person.username }}</span>
                  <span class="member-tag">非好友</span>
                </button>
              </template>
            </template>

            <template v-else>
              <div v-if="memberCandidates.length === 0" class="pane-empty">没有可移除的成员</div>
              <button
                v-for="member in memberCandidates"
                :key="member.id"
                class="candidate-item"
                @click="toggle(member)"
              >
                <span class="select-dot" :class="{ checked: selectedIds.includes(member.id) }">
                  <svg v-if="selectedIds.includes(member.id)" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9.55 17.3 5.2 12.95l1.4-1.4 2.95 2.95 7.85-7.85 1.4 1.4z" />
                  </svg>
                </span>
                <ChatAvatar :user="member" :size="38" show-status />
                <span class="candidate-name">{{ member.username }}</span>
              </button>
            </template>
          </div>
        </div>

        <div class="pane-right">
          <header class="pane-right-head">
            <h3>{{ mode === 'invite' ? '添加群成员' : '移除群成员' }}</h3>
            <span class="selected-count">
              已选择{{ selectedUsers.length }}个{{ mode === 'invite' ? '联系人' : '成员' }}
            </span>
          </header>

          <div class="selected-list">
            <div v-if="selectedUsers.length === 0" class="pane-empty">从左侧选择</div>
            <div v-for="item in selectedUsers" :key="item.id" class="selected-item">
              <ChatAvatar :user="item" :size="32" />
              <span class="selected-name">{{ item.username }}</span>
              <button class="remove-selected" title="移除" @click="toggle(item.id)">×</button>
            </div>
          </div>

          <div v-if="chatError" class="form-error">{{ chatError }}</div>

          <footer class="pane-footer">
            <button
              class="confirm-btn"
              :disabled="selectedUsers.length === 0 || busy"
              @click="confirm"
            >
              {{ busy ? '处理中...' : mode === 'invite' ? '添加' : '移除' }}
            </button>
            <button class="cancel-btn" @click="close">取消</button>
          </footer>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import type { ChatGroupMember } from '@/api/chat';
import { groupByInitial } from '@/utils/contactLetter';
import { useChatStore, type ChatUser } from '@/composables/useChatStore';
import Loader from '@/components/Loader.vue';

const props = defineProps<{
  visible: boolean;
  mode: 'invite' | 'remove';
  conversationId: number | null;
  members: ChatGroupMember[];
  ownerId: number | null;
  currentUserId: number;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'done'): void;
}>();

const {
  contacts,
  inviteMembers,
  removeGroupMemberChat,
  chatError,
  candidateUsers,
  candidateLoading,
  searchCandidates,
  clearCandidates,
} = useChatStore();

const keyword = ref('');
const selectedIds = ref<number[]>([]);
const pickedUsers = ref<Record<number, ChatUser>>({});
const busy = ref(false);
const contactsOpen = ref(true);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const toChatUser = (member: ChatGroupMember): ChatUser => ({
  id: member.id,
  username: member.username,
  avatar_url: member.avatar_url || null,
  online: member.online,
  bio: member.bio,
  role: member.role,
});

const memberIds = computed(() => new Set(props.members.map(member => member.id)));

const invitableContacts = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return contacts.value
    .filter(friend => !memberIds.value.has(friend.id))
    .filter(friend => !query || friend.username.toLowerCase().includes(query));
});

const groupedCandidates = computed(() => groupByInitial(invitableContacts.value));

const memberCandidates = computed<ChatUser[]>(() => {
  const query = keyword.value.trim().toLowerCase();
  return props.members
    .filter(member => member.id !== props.ownerId && member.id !== props.currentUserId)
    .map(toChatUser)
    .filter(member => !query || member.username.toLowerCase().includes(query));
});

const userMap = computed(() => {
  const map = new Map<number, ChatUser>();
  contacts.value.forEach(friend => map.set(friend.id, friend));
  Object.values(pickedUsers.value).forEach(user => map.set(user.id, user));
  props.members.forEach(member => map.set(member.id, toChatUser(member)));
  return map;
});

/** 搜索结果中尚未入群、也不是当前用户的同事 */
const searchedColleagues = computed(() =>
  candidateUsers.value.filter(
    user =>
      !memberIds.value.has(user.id) &&
      !contacts.value.some(item => item.id === user.id) &&
      user.id !== props.currentUserId
  )
);

// 免好友邀请：输入关键词时远程搜索同事
watch(keyword, (value) => {
  if (searchTimer) clearTimeout(searchTimer);
  const query = value.trim();
  if (!query) {
    clearCandidates();
    return;
  }
  searchTimer = setTimeout(() => {
    void searchCandidates(query);
  }, 250);
});

const selectedUsers = computed(() =>
  selectedIds.value
    .map(id => userMap.value.get(id))
    .filter((user): user is ChatUser => !!user)
);

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      keyword.value = '';
      selectedIds.value = [];
      pickedUsers.value = {};
      busy.value = false;
      contactsOpen.value = true;
      clearCandidates();
    }
  }
);

const toggle = (user: ChatUser) => {
  const userId = user.id;
  if (selectedIds.value.includes(userId)) {
    selectedIds.value = selectedIds.value.filter(id => id !== userId);
    return;
  }
  if (!contacts.value.some(item => item.id === userId)) {
    pickedUsers.value = { ...pickedUsers.value, [userId]: user };
  }
  selectedIds.value = [...selectedIds.value, userId];
};

const close = () => {
  emit('update:visible', false);
};

const confirm = async () => {
  if (!props.conversationId || selectedIds.value.length === 0 || busy.value) return;

  busy.value = true;
  let success = true;

  if (props.mode === 'invite') {
    success = await inviteMembers(props.conversationId, selectedIds.value);
  } else {
    for (const userId of selectedIds.value) {
      const result = await removeGroupMemberChat(props.conversationId, userId);
      if (!result) {
        success = false;
        break;
      }
    }
  }

  busy.value = false;

  if (success) {
    emit('done');
    close();
  }
};
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--theme-overlay);
}

.manage-dialog {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  display: flex;
  width: 760px;
  max-width: calc(100vw - 80px);
  height: 520px;
  max-height: 80vh;
  overflow: hidden;
  background: var(--theme-panel-surface);
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-shadow-l4);
}

.pane-left {
  display: flex;
  flex-direction: column;
  width: 300px;
  flex-shrink: 0;
  min-height: 0;
  margin: 12px;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
}

.pane-search {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 14px 16px 8px;
  padding: 0 10px;
  height: 34px;
  flex-shrink: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--chat-search-bg);
}

.pane-search svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.pane-search input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.pane-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 0 12px;
}

.section-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 10px 16px 6px;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  cursor: pointer;
}

.section-toggle:hover {
  color: var(--theme-text);
}

.toggle-arrow {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  fill: currentColor;
  transition: transform 0.2s ease;
}

.toggle-arrow.open {
  transform: rotate(90deg);
}

.section-title {
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  text-align: left;
}

.letter-head {
  padding: 6px 16px 2px;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.candidate-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 16px;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.candidate-item:hover {
  background: var(--theme-hover);
}

.select-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border: 1px solid var(--theme-panel-border);
  border-radius: 50%;
  background: var(--theme-surface);
}

.select-dot.checked {
  border-color: var(--theme-primary);
  background: var(--theme-primary);
}

.select-dot svg {
  width: 13px;
  height: 13px;
  fill: var(--theme-button-text);
}

.candidate-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pane-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  padding: 20px 16px;
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.section-label {
  padding: 10px 16px 4px;
  color: var(--theme-text-muted);
  font-size: 11.5px;
  letter-spacing: 0.4px;
}

.member-tag {
  margin-left: auto;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
  font-size: 10.5px;
}

.pane-right {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.pane-right-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 18px 20px 12px;
  flex-shrink: 0;
}

.pane-right-head h3 {
  margin: 0;
  color: var(--theme-text);
  font-size: 15px;
  font-weight: 600;
}

.selected-count {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.selected-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
  padding: 0 20px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
}

.selected-name {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove-selected {
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.remove-selected:hover {
  color: #ef4444;
}

.form-error {
  padding: 4px 20px;
  color: #ef4444;
  font-size: 12px;
}

.pane-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 16px 20px 20px;
  flex-shrink: 0;
}

.confirm-btn,
.cancel-btn {
  min-width: 120px;
  height: 36px;
  padding: 0 20px;
  border: none;
  border-radius: var(--theme-radius);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
}

.confirm-btn {
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-weight: 600;
}

.confirm-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cancel-btn {
  background: var(--theme-surface-muted);
  color: var(--theme-text);
}
</style>
