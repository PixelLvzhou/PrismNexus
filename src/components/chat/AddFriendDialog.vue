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
              placeholder="输入绿洲・Handle"
              spellcheck="false"
              @input="directUser = null"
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
                <span v-if="result.account" class="result-account">{{ result.account }}</span>
                <span class="result-status">{{ result.online ? '在线' : '离线' }}</span>
              </div>
            </div>
            <label v-if="canAddContact(result.id)" class="verify-field">
              <span class="verify-label">验证信息</span>
              <input
                v-model="verifyMessage"
                class="verify-input"
                type="text"
                maxlength="100"
                placeholder="介绍一下自己，让对方知道你的来意（选填）"
                @keydown.enter="sendRequest(result)"
              />
            </label>
            <span v-if="chatError" class="dialog-error">{{ chatError }}</span>
            <button class="add-btn primary" @click="startChat(result)">发消息</button>
            <template v-if="canAddContact(result.id)">
              <button
                class="add-btn"
                :disabled="sendingId === result.id"
                @click="sendRequest(result)"
              >
                {{ sendingId === result.id ? '发送中...' : '添加到通讯录' }}
              </button>
            </template>
            <span v-else-if="hasOutgoingRequest(result.id)" class="requested">已发送申请，等待对方验证</span>
          </div>

          <div v-else-if="candidateLoading" class="dialog-empty"><Loader text="搜索中..." /></div>
          <div v-else-if="searched && keyword.trim()" class="dialog-empty">
            没有找到该用户，请检查绿洲・Handle是否正确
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
import Loader from '@/components/Loader.vue';

const props = defineProps<{
  visible: boolean;
  /** 从聊天详情打开时直接定位当前对象，仍保留搜索与验证信息流程 */
  targetUser?: ChatUser | null;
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
  chatError,
} = useChatStore();

const keyword = ref('');
const searched = ref(false);
const sendingId = ref<number | null>(null);
const verifyMessage = ref('');
const directUser = ref<ChatUser | null>(null);

const result = computed<ChatUser | null>(() => directUser.value || candidateUsers.value[0] || null);

watch(keyword, () => {
  searched.value = false;
  if (candidateUsers.value.length > 0) {
    clearCandidates();
  }
});

watch(result, () => {
  verifyMessage.value = '';
});

watch(() => props.visible, (visible) => {
  if (visible) {
    directUser.value = props.targetUser || null;
    keyword.value = props.targetUser?.account || props.targetUser?.username || '';
    searched.value = false;
    verifyMessage.value = '';
    clearCandidates();
  }
});

const runSearch = async () => {
  const value = keyword.value.trim();
  if (!value || candidateLoading.value) return;
  directUser.value = null;
  searched.value = false;
  await searchCandidates(value);
  searched.value = true;
};

const clearKeyword = () => {
  keyword.value = '';
  directUser.value = null;
  searched.value = false;
  clearCandidates();
};

const isFriend = (userId: number) => contacts.value.some(item => item.id === userId);

/** 非好友且没有待处理申请时，才展示验证信息与「添加到通讯录」 */
const canAddContact = (userId: number) => !isFriend(userId) && !hasOutgoingRequest(userId);

const close = () => {
  emit('update:visible', false);
};

const startChat = async (user: ChatUser) => {
  // 打开会话失败时保留弹窗并展示原因，避免用户以为点击无效
  const opened = await openChatWith(user);
  if (opened) close();
};

const sendRequest = async (user: ChatUser) => {
  if (sendingId.value !== null) return;
  sendingId.value = user.id;
  try {
    await sendFriendRequest(user, verifyMessage.value.trim());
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
}

.add-dialog {
  /* teleport 到 body 后不再继承聊天页的 4px 圆角，这里重新声明 */
  --theme-radius: 4px;

  display: flex;
  flex-direction: column;
  width: 420px;
  height: 440px;
  max-height: 80vh;
  overflow: hidden;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: var(--theme-panel-surface);
  box-shadow: var(--theme-shadow-l4);
}

.dialog-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 20px;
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
  padding: 0 20px 8px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 10px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--chat-search-bg);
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
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, opacity 0.2s ease;
}

.search-btn:hover:not(:disabled) {
  background: var(--theme-gradient-primary-hover);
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
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  background: transparent;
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

.result-account {
  color: var(--theme-text-muted);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-status {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.add-btn {
  height: 34px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.add-btn:hover:not(:disabled) {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.add-btn.primary {
  border: none;
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
}

.add-btn.primary:hover {
  background: var(--theme-gradient-primary-hover);
  color: var(--theme-button-text);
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

.dialog-error {
  color: #d64545;
  font-size: 12px;
  text-align: center;
}

.verify-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.verify-label {
  color: var(--theme-text-muted);
  font-size: 12px;
  letter-spacing: 0.3px;
}

.verify-input {
  height: 34px;
  padding: 0 10px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-surface-muted);
  color: var(--theme-text);
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.verify-input::placeholder {
  color: var(--theme-text-muted);
}

.dialog-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  padding: 20px;
  color: var(--theme-text-muted);
  font-size: 13px;
  text-align: center;
}
</style>
