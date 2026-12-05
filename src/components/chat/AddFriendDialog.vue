<template>
  <Teleport to="body">
    <div v-if="visible" class="dialog-overlay" @click.self="close">
      <div class="add-dialog">
        <header class="dialog-head">
          <h3>添加朋友</h3>
          <button class="close-btn" title="关闭" @click="close">×</button>
        </header>

        <div class="dialog-search">
          <div class="search-box">
            <svg viewBox="0 0 24 24" class="search-icon" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
            </svg>
            <input
              v-model="keyword"
              type="text"
              placeholder="搜索用户名或账号"
              spellcheck="false"
              @keydown.enter="runSearch"
            />
            <button v-if="keyword" class="clear-btn" title="清空" @click="clearKeyword">×</button>
          </div>
          <button
            class="search-btn"
            :disabled="!keyword.trim() || candidateLoading"
            @click="runSearch"
          >
            搜索
          </button>
        </div>

        <div class="dialog-body">
          <div v-if="result" class="result-card">
            <div class="result-main">
              <ChatAvatar :user="result" :size="48" show-status />
              <div class="result-info">
                <span class="result-name">{{ result.username }}</span>
                <span class="result-status">{{ result.online ? '在线' : '离线' }}</span>
              </div>
            </div>
            <div class="result-divider"></div>
            <button
              v-if="isFriend(result.id)"
              class="add-btn primary"
              @click="startChat(result)"
            >
              发消息
            </button>
            <span v-else-if="hasOutgoingRequest(result.id)" class="requested">已发送申请，等待对方验证</span>
            <button
              v-else
              class="add-btn"
              :disabled="sendingId === result.id"
              @click="sendRequest(result)"
            >
              {{ sendingId === result.id ? '发送中...' : '添加到通讯录' }}
            </button>
          </div>

          <div v-else-if="candidateLoading" class="dialog-empty">搜索中...</div>
          <div v-else-if="searched && keyword.trim()" class="dialog-empty">
            没有找到该用户，请检查用户名或账号是否正确
          </div>
          <div v-else class="dialog-empty"></div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ChatAvatar from './ChatAvatar.vue';
import { useChatStore, type ChatUser } from '@/composables/useChatStore';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const {
  candidateUsers,
  candidateLoading,
  contacts,
  searchCandidates,
  clearCandidates,
  sendFriendRequest,
  hasOutgoingRequest,
  openChatWith,
} = useChatStore();

const keyword = ref('');
const searched = ref(false);
const sendingId = ref<number | null>(null);

const result = computed<ChatUser | null>(() => candidateUsers.value[0] || null);

watch(keyword, () => {
  searched.value = false;
  if (candidateUsers.value.length > 0) {
    clearCandidates();
  }
});

watch(() => props.visible, (visible) => {
  if (visible) {
    keyword.value = '';
    searched.value = false;
    clearCandidates();
  }
});

const runSearch = async () => {
  const value = keyword.value.trim();
  if (!value || candidateLoading.value) return;
  searched.value = false;
  await searchCandidates(value);
  searched.value = true;
};

const clearKeyword = () => {
  keyword.value = '';
  searched.value = false;
  clearCandidates();
};

const isFriend = (userId: number) => contacts.value.some(item => item.id === userId);

const close = () => {
  emit('update:visible', false);
};

const startChat = async (user: ChatUser) => {
  await openChatWith(user);
  close();
};

const sendRequest = async (user: ChatUser) => {
  if (sendingId.value !== null) return;
  sendingId.value = user.id;
  try {
    await sendFriendRequest(user);
  } finally {
    sendingId.value = null;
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
  backdrop-filter: blur(4px);
}

.add-dialog {
  display: flex;
  flex-direction: column;
  width: 420px;
  height: 440px;
  max-height: 80vh;
  overflow: hidden;
  border: 1px solid var(--theme-border);
  border-radius: 10px;
  background: var(--theme-surface);
  box-shadow: var(--theme-shadow);
}

.dialog-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px 20px;
  border-bottom: 1px solid var(--theme-border);
}

.dialog-head h3 {
  margin: 0;
  color: var(--theme-text);
  font-size: 15px;
  font-weight: 600;
}

.close-btn {
  position: absolute;
  right: 14px;
  top: 50%;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  transform: translateY(-50%);
}

.close-btn:hover {
  color: var(--theme-text);
}

.dialog-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px 8px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--theme-border);
  border-radius: 6px;
  background: var(--chat-dialog-muted);
  transition: border-color 0.2s ease;
}

.search-box:focus-within {
  border-color: var(--theme-primary);
}

.search-icon {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  fill: var(--theme-text-muted);
}

.search-box input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.search-box input::placeholder {
  color: var(--theme-text-muted);
}

.clear-btn {
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--theme-border);
  color: var(--theme-text);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}

.search-btn {
  width: 84px;
  height: 38px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: #00c375;
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.search-btn:hover:not(:disabled) {
  opacity: 0.88;
}

.search-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dialog-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 20px;
}

.result-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: 8px;
  background: var(--chat-dialog-muted);
}

.result-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.result-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.result-name {
  color: var(--theme-text);
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-status {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.result-divider {
  height: 1px;
  background: var(--theme-border);
}

.add-btn {
  height: 34px;
  border: 1px solid var(--theme-border);
  border-radius: 6px;
  background: var(--theme-surface);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s ease, color 0.2s ease;
}

.add-btn:hover:not(:disabled) {
  border-color: var(--theme-primary);
  color: var(--theme-primary-text);
}

.add-btn.primary {
  border-color: #00c375;
  background: #00c375;
  color: #fff;
}

.add-btn.primary:hover {
  color: #fff;
  opacity: 0.88;
}

.add-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.requested {
  color: var(--theme-text-muted);
  font-size: 12px;
  text-align: center;
}

.dialog-empty {
  padding: 40px 20px;
  color: var(--theme-text-muted);
  font-size: 13px;
  text-align: center;
}
</style>
