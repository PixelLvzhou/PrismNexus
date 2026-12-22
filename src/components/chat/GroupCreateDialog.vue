<template>
  <Teleport to="body">
    <div v-if="visible" class="dialog-overlay" @click.self="close">
      <div class="group-dialog">
        <section class="picker">
          <div class="picker-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
            </svg>
            <input
              v-model="keyword"
              type="text"
              placeholder="搜索"
              spellcheck="false"
            />
          </div>

          <div class="picker-list">
            <button class="section-toggle" @click="groupsOpen = !groupsOpen">
              <svg class="toggle-arrow" :class="{ open: groupsOpen }" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
              </svg>
              <span class="section-title">选择一个已有群</span>
            </button>
            <template v-if="groupsOpen">
              <button
                v-for="group in filteredGroups"
                :key="group.id"
                class="group-entry"
                @click="enterGroup(group.id)"
              >
                <ChatGroupAvatar :name="group.title" :avatar-url="group.avatarUrl" :size="34" />
                <span class="group-name">{{ group.title }}</span>
                <span class="group-count">{{ group.memberCount }} 人</span>
              </button>
              <div v-if="filteredGroups.length === 0" class="section-empty">暂无群聊</div>
            </template>

            <button class="section-toggle" @click="contactsOpen = !contactsOpen">
              <svg class="toggle-arrow" :class="{ open: contactsOpen }" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
              </svg>
              <span class="section-title">选择联系人</span>
            </button>
            <template v-if="contactsOpen">
              <div v-if="groupedFriends.length === 0" class="section-empty">
                {{ contacts.length === 0 ? '暂无好友，可直接搜索同事' : '没有匹配的好友' }}
              </div>

              <div v-for="group in groupedFriends" :key="group.letter" class="letter-group">
                <div class="letter-head">{{ group.letter }}</div>
                <button
                  v-for="friend in group.users"
                  :key="friend.id"
                  class="member-item"
                  @click="toggle(friend)"
                >
                  <span class="select-dot" :class="{ checked: selectedIds.includes(friend.id) }">
                    <svg v-if="selectedIds.includes(friend.id)" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.55 17.3 5.2 12.95l1.4-1.4 2.95 2.95 7.85-7.85 1.4 1.4z" />
                    </svg>
                  </span>
                  <ChatAvatar :user="friend" :size="38" show-status />
                  <span class="member-name">{{ friend.username }}</span>
                </button>
              </div>
            </template>

            <template v-if="searchedColleagues.length > 0 || candidateLoading">
              <div class="section-label">搜索到的同事</div>
              <div v-if="candidateLoading" class="section-empty"><Loader text="搜索中..." /></div>
              <button
                v-for="person in searchedColleagues"
                :key="person.id"
                class="member-item"
                @click="toggle(person)"
              >
                <span class="select-dot" :class="{ checked: selectedIds.includes(person.id) }">
                  <svg v-if="selectedIds.includes(person.id)" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9.55 17.3 5.2 12.95l1.4-1.4 2.95 2.95 7.85-7.85 1.4 1.4z" />
                  </svg>
                </span>
                <ChatAvatar :user="person" :size="38" show-status />
                <span class="member-name">{{ person.username }}</span>
                <span class="member-tag">非好友</span>
              </button>
            </template>
          </div>
        </section>

        <section class="selected-pane">
          <header class="pane-head">发起群聊</header>

          <div class="pane-body">
            <div class="name-field">
              <input
                v-model="groupName"
                type="text"
                maxlength="30"
                placeholder="请输入群名称"
                spellcheck="false"
              />
            </div>

            <div class="selected-title">已选择 {{ selectedIds.length }} 人</div>

            <div v-if="selectedUsers.length > 0" class="selected-list">
              <div v-for="friend in selectedUsers" :key="friend.id" class="selected-item">
                <ChatAvatar :user="friend" :size="32" />
                <span class="selected-name">{{ friend.username }}</span>
                <button class="remove-btn" title="移除" @click="toggle(friend)">×</button>
              </div>
            </div>
            <div v-else class="pane-empty">从左侧选择成员</div>
          </div>

          <div v-if="chatError" class="form-error">{{ chatError }}</div>

          <footer class="pane-footer">
            <button
              class="create-btn"
              :disabled="!canSubmit || creating"
              @click="submit"
            >
              {{ creating ? '创建中...' : '完成' }}
            </button>
            <button class="cancel-btn" @click="close">取消</button>
          </footer>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import ChatGroupAvatar from './ChatGroupAvatar.vue';
import { groupByInitial } from '@/utils/contactLetter';
import { useChatStore, type ChatUser } from '@/composables/useChatStore';
import Loader from '@/components/Loader.vue';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
}>();

const {
  contacts,
  conversations,
  createGroupChat,
  chatError,
  selectConversation,
  setMode,
  candidateUsers,
  candidateLoading,
  searchCandidates,
  clearCandidates,
} = useChatStore();

const keyword = ref('');
const groupName = ref('');
const selectedIds = ref<number[]>([]);
const pickedUsers = ref<Record<number, ChatUser>>({});
const creating = ref(false);
const groupsOpen = ref(false);
const contactsOpen = ref(true);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const contactIds = computed(() => new Set(contacts.value.map(item => item.id)));

/** 搜索结果里剔除已成为好友的人，避免重复展示 */
const searchedColleagues = computed(() =>
  candidateUsers.value.filter(user => !contactIds.value.has(user.id))
);

const filteredGroups = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return conversations.value
    .filter(item => item.type === 'group')
    .filter(item => !query || item.title.toLowerCase().includes(query));
});

const filteredFriends = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  if (!query) return contacts.value;
  return contacts.value.filter(friend => friend.username.toLowerCase().includes(query));
});

const groupedFriends = computed(() => groupByInitial(filteredFriends.value));

const selectedUsers = computed(() =>
  selectedIds.value
    .map(id => pickedUsers.value[id] || contacts.value.find(item => item.id === id))
    .filter((user): user is ChatUser => !!user)
);

const canSubmit = computed(
  () => groupName.value.trim().length > 0 && selectedIds.value.length > 0
);

// 免好友拉群：输入关键词时远程搜索同事，非好友也能直接拉进群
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

watch(() => props.visible, (visible) => {
  if (visible) {
    keyword.value = '';
    groupName.value = '';
    selectedIds.value = [];
    pickedUsers.value = {};
    groupsOpen.value = false;
    contactsOpen.value = true;
    clearCandidates();
  }
});

const close = () => {
  emit('update:visible', false);
};

const enterGroup = (groupId: number) => {
  selectConversation(groupId);
  setMode('messages');
  close();
};

const toggle = (user: ChatUser) => {
  const userId = user.id;
  if (selectedIds.value.includes(userId)) {
    selectedIds.value = selectedIds.value.filter(id => id !== userId);
    return;
  }
  // 非好友来自搜索结果，缓存用户信息以便已选列表正常展示
  if (!contacts.value.some(item => item.id === userId)) {
    pickedUsers.value = { ...pickedUsers.value, [userId]: user };
  }
  selectedIds.value = [...selectedIds.value, userId];
};

const submit = async () => {
  if (!canSubmit.value || creating.value) return;

  creating.value = true;
  const success = await createGroupChat(groupName.value.trim(), selectedIds.value);
  creating.value = false;

  if (success) {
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

.group-dialog {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  display: flex;
  width: 760px;
  height: 520px;
  max-height: 80vh;
  overflow: hidden;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
}

.picker {
  display: flex;
  flex-direction: column;
  width: 340px;
  flex-shrink: 0;
  min-height: 0;
  margin: 12px;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
}

.picker-search {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  height: 38px;
  margin: 14px 16px 8px;
  padding: 0 10px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--chat-search-bg);
}

.picker-search svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.picker-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.picker-search input::placeholder {
  color: var(--theme-text-muted);
}

.picker-list {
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

.group-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 16px;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.group-entry:hover {
  background: var(--theme-hover);
}

.group-name {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-count {
  flex-shrink: 0;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.letter-head {
  padding: 8px 18px 4px;
  color: var(--theme-text-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 16px;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.member-item:hover {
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

.member-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.pane-head {
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 20px;
  flex-shrink: 0;
  color: var(--theme-text);
  font-size: 15px;
  font-weight: 600;
}

.pane-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px;
}

.name-field input {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--chat-search-bg);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.selected-title {
  margin: 16px 0 10px;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.selected-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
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

.remove-btn {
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

.remove-btn:hover {
  color: #ef4444;
}

.pane-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  padding: 20px 0;
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.section-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 140px;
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

.form-error {
  padding: 6px 20px;
  color: #ef4444;
  font-size: 12px;
}

.pane-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
  flex-shrink: 0;
}

.create-btn,
.cancel-btn {
  height: 34px;
  padding: 0 22px;
  border-radius: var(--theme-radius);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.create-btn {
  border: none;
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-weight: 600;
}

.create-btn:hover:not(:disabled) {
  background: var(--theme-gradient-primary-hover);
}

.create-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cancel-btn {
  border: none;
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-weight: 400;
}

.cancel-btn:hover {
  background: var(--theme-hover);
}
</style>
