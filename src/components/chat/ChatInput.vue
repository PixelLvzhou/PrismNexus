<template>
  <div ref="rootRef" class="chat-input">
    <div class="input-card">
      <div v-if="showEmoji" class="emoji-panel">
        <div class="emoji-tabs">
          <button
            v-for="group in emojiGroups"
            :key="group.key"
            :class="['emoji-tab', { active: activeGroup === group.key }]"
            @click="activeGroup = group.key"
          >
            {{ group.label }}
          </button>
        </div>
        <div class="emoji-grid">
          <button
            v-for="emoji in currentEmojis"
            :key="emoji"
            class="emoji-btn"
            @click="insertEmoji(emoji)"
          >
            {{ emoji }}
          </button>
        </div>
      </div>

      <div v-if="pendingImage" class="image-preview">
        <img
          :src="pendingImage.dataUrl"
          alt="待发送图片"
          @click="showPendingPreview = true"
        />
        <button class="remove-image" title="移除" @click="clearPendingImage">×</button>
      </div>

      <div v-if="quotedMessage" class="quote-bar">
        <div class="quote-bar-info">
          <span class="quote-bar-name">{{ quotedSenderName }}</span>
          <span class="quote-bar-text">{{ quotedSummary }}</span>
        </div>
        <button class="quote-bar-close" title="取消引用" @click="clearQuoteMessage">×</button>
      </div>

      <textarea
        ref="inputRef"
        v-model="draft"
        class="message-input"
        rows="1"
        placeholder="输入消息，Enter 发送，Shift + Enter 换行"
        @keydown="handleKeydown"
        @paste="handlePaste"
        @blur="emit('typing-change', false)"
      ></textarea>

      <div class="input-toolbar">
        <div class="toolbar-left">
          <button
            class="tool-btn"
            :class="{ active: showEmoji }"
            title="表情"
            @click="showEmoji = !showEmoji"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 17.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z" />
            </svg>
          </button>

          <button class="tool-btn" title="发送图片" @click="pickImage">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5zM8 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
            </svg>
          </button>

          <input
            ref="imageInput"
            class="file-input"
            type="file"
            accept="image/*"
            @change="handleImageChange"
          />
        </div>

        <div class="toolbar-right">
          <button
            class="send-btn"
            :disabled="!draft.trim() && !pendingImage"
            @click="submit"
          >
            发送
          </button>
        </div>
      </div>
    </div>

    <ImagePreview
      v-if="pendingImage"
      v-model:visible="showPendingPreview"
      :src="pendingImage.dataUrl"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ImagePreview from './ImagePreview.vue';
import { useChatStore } from '@/composables/useChatStore';

const {
  quotedMessage,
  clearQuoteMessage,
  currentUserId,
  activeConversationId,
  getMessageDraft,
  setMessageDraft,
} = useChatStore();

const quotedSenderName = computed(() => {
  const quoted = quotedMessage.value;
  if (!quoted) return '';
  return quoted.senderId === currentUserId.value ? '我' : (quoted.senderName || '对方');
});

const quotedSummary = computed(() => {
  const quoted = quotedMessage.value;
  if (!quoted) return '';
  return quoted.type === 'image' ? '[图片]' : quoted.content;
});

watch(activeConversationId, () => {
  if (quotedMessage.value) clearQuoteMessage();
});

const emit = defineEmits<{
  (e: 'send', content: string): void;
  (e: 'send-image', imageBase64: string): void;
  (e: 'typing-change', typing: boolean): void;
}>();

interface EmojiGroup {
  key: string;
  label: string;
  emojis: string[];
}

const emojiGroups: EmojiGroup[] = [
  {
    key: 'smile',
    label: '笑脸',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉',
      '😍', '🥰', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑',
      '🤗', '🤭', '🤫', '🤔', '🤐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥',
      '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵',
      '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁',
      '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭',
      '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬',
      '😈', '👿', '💀', '💩', '🤡', '👹', '👺', '👻', '👽', '🤖', '😺', '😸',
      '😹', '😻', '😼', '😽', '🙀', '😿', '😾',
    ],
  },
  {
    key: 'gesture',
    label: '手势',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘',
      '🤙', '👈', '👉', '👆', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜',
      '👏', '🙌', '👐', '🤲', '🤝', '🙏', '💪', '🦾', '🖕', '🤝', '👯', '🕺',
      '💃', '🦵', '🦶', '👂', '👃', '🧠', '🦷', '👀', '👁️', '👅', '👄',
    ],
  },
  {
    key: 'heart',
    label: '爱心',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕',
      '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️', '💌', '💋', '💯', '💢',
      '💥', '💫', '💦', '💨', '💬', '💭', '💤', '🎵', '🎶', '✨', '⭐', '🌟',
    ],
  },
  {
    key: 'animal',
    label: '动物',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮',
      '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣',
      '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋',
      '🐌', '🐞', '🐜', '🦟', '🦗', '🕷️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕',
      '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈',
      '🐊', '🐅', '🐆', '🦓', '🦍', '🦧', '🐘', '🦛', '🦏', '🐪', '🐫', '🦒',
      '🦘', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦙', '🐐', '🦌', '🐕',
      '🐩', '🦮', '🐈', '🐓', '🦃', '🦚', '🦜', '🦢', '🦩', '🕊️', '🐇', '🦝',
      '🦨', '🦡', '🦦', '🦥', '🐁', '🐀', '🐿️', '🦔',
    ],
  },
  {
    key: 'food',
    label: '食物',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑',
      '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🌽',
      '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚',
      '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟',
      '🍕', '🥪', '🥙', '🧆', '🌮', '🌯', '🥗', '🥘', '🥫', '🍝', '🍜', '🍲',
      '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮',
      '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬',
      '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '☕', '🍵', '🧃',
      '🥤', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾',
    ],
  },
  {
    key: 'activity',
    label: '活动',
    emojis: [
      '⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🏓', '🏸',
      '🏒', '🏑', '🥍', '🏏', '🥅', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋',
      '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂', '🏋️', '🤼',
      '🤸', '⛹️', '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄', '🏊', '🤽', '🚣', '🧗',
      '🚵', '🚴', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🏵️', '🎗️', '🎫', '🎟️',
      '🎪', '🤹', '🎭', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🎷', '🎺',
      '🎸', '🎻', '🎲', '♟️', '🎯', '🎳', '🎮', '🎰', '🧩',
    ],
  },
];

const draft = ref(
  activeConversationId.value === null ? '' : getMessageDraft(activeConversationId.value)
);
const showEmoji = ref(false);
const activeGroup = ref('smile');
const inputRef = ref<HTMLTextAreaElement | null>(null);
const rootRef = ref<HTMLElement | null>(null);
const imageInput = ref<HTMLInputElement | null>(null);
const pendingImage = ref<{ dataUrl: string; base64: string } | null>(null);
const showPendingPreview = ref(false);

const handleOutsideClick = (event: MouseEvent) => {
  if (!showEmoji.value) return;
  const target = event.target as Node;
  if (rootRef.value && !rootRef.value.contains(target)) {
    showEmoji.value = false;
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleOutsideClick);
});

onBeforeUnmount(() => {
  emit('typing-change', false);
  document.removeEventListener('mousedown', handleOutsideClick);
});

const currentEmojis = computed(
  () => emojiGroups.find(group => group.key === activeGroup.value)?.emojis || []
);

let restoringDraft = false;

watch(draft, (value) => {
  const conversationId = activeConversationId.value;
  if (conversationId !== null) {
    setMessageDraft(conversationId, value);
  }
  if (!restoringDraft) {
    emit('typing-change', value.trim().length > 0);
  }
});

watch(activeConversationId, (conversationId, previousConversationId) => {
  if (previousConversationId !== null) {
    setMessageDraft(previousConversationId, draft.value);
  }

  restoringDraft = true;
  showEmoji.value = false;
  showPendingPreview.value = false;
  pendingImage.value = null;
  if (imageInput.value) imageInput.value.value = '';

  draft.value = conversationId === null ? '' : getMessageDraft(conversationId);
  emit('typing-change', false);

  nextTick(() => {
    restoringDraft = false;
    const input = inputRef.value;
    if (!input) return;
    input.focus();
    input.selectionStart = input.selectionEnd = draft.value.length;
  });
});

const focusInput = () => {
  nextTick(() => inputRef.value?.focus());
};

const insertEmoji = (emoji: string) => {
  const el = inputRef.value;
  if (!el) {
    draft.value += emoji;
    return;
  }

  const start = el.selectionStart ?? draft.value.length;
  const end = el.selectionEnd ?? start;
  draft.value = draft.value.slice(0, start) + emoji + draft.value.slice(end);

  showEmoji.value = false;

  nextTick(() => {
    el.focus();
    el.selectionStart = el.selectionEnd = start + emoji.length;
  });
};

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('读取图片失败'));
  reader.readAsDataURL(file);
});

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('加载图片失败'));
  image.src = src;
});

const compressImage = async (file: File) => {
  const original = await readAsDataUrl(file);

  if (file.type === 'image/gif') {
    return original;
  }

  try {
    const image = await loadImage(original);
    const maxSize = 1600;
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return original;

    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return original;
  }
};

const applyImageFile = async (file: File) => {
  if (!file.type.startsWith('image/')) return;

  if (file.size > 10 * 1024 * 1024) {
    return;
  }

  const conversationId = activeConversationId.value;
  const base64 = await compressImage(file);
  if (conversationId !== activeConversationId.value) return;

  pendingImage.value = { dataUrl: base64, base64 };
  focusInput();
};

const pickImage = () => {
  imageInput.value?.click();
};

const handleImageChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) {
    await applyImageFile(file);
  }
};

const handlePaste = async (event: ClipboardEvent) => {
  const items = event.clipboardData?.items;
  if (!items) return;

  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        event.preventDefault();
        await applyImageFile(file);
        return;
      }
    }
  }
};

const clearPendingImage = () => {
  pendingImage.value = null;
  showPendingPreview.value = false;
};

const submit = () => {
  const content = draft.value.trim();
  const image = pendingImage.value;

  if (!content && !image) return;

  if (image) {
    emit('send-image', image.base64);
    pendingImage.value = null;
  }

  if (content) {
    emit('send', content);
  }

  emit('typing-change', false);
  draft.value = '';
  showEmoji.value = false;
  focusInput();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && showEmoji.value) {
    showEmoji.value = false;
    return;
  }

  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  submit();
};
</script>

<style scoped>
/* ============ 输入模块（无底色悬浮卡片 · 仅外层 16px 内边距）============ */
.chat-input {
  position: relative;
  flex-shrink: 0;
  padding: 16px;
  background: transparent;
  border: 1px solid var(--theme-panel-border);
  border-radius: var(--theme-radius);
  backdrop-filter: blur(10px);
  box-shadow: var(--theme-shadow-l3), 0 20px 48px -20px rgba(0, 0, 0, 0.5);
}

.input-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 156px;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
}

.message-input {
  flex: 1;
  width: 100%;
  min-height: 106px;
  max-height: 220px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--theme-text);
  font-family: inherit;
  font-size: 15px;
  line-height: 1.6;
  resize: none;
  outline: none;
}

.message-input::placeholder {
  color: var(--theme-text-muted);
}

.file-input {
  display: none;
}

.image-preview {
  position: relative;
  align-self: flex-start;
  margin: 0;
}

.image-preview img {
  display: block;
  width: 108px;
  height: 108px;
  object-fit: cover;
  border: 1px solid var(--theme-border);
  border-radius: var(--theme-radius);
  cursor: zoom-in;
}

.remove-image {
  position: absolute;
  top: -6px;
  right: -6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.quote-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 6px 10px;
  border-left: 2px solid var(--theme-primary);
  border-radius: var(--theme-radius);
  background: var(--theme-hover);
}

.quote-bar-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.quote-bar-name {
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.3;
}

.quote-bar-text {
  overflow: hidden;
  color: var(--theme-text);
  font-size: 13px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quote-bar-close {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.quote-bar-close:hover {
  background: var(--theme-hover);
  color: var(--theme-text);
}

.input-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: color 0.2s ease, background 0.2s ease;
}

.tool-btn:hover:not(:disabled),
.tool-btn.active {
  color: var(--theme-primary-text);
  background: var(--theme-primary-soft);
}

.tool-btn:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.tool-btn svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}

.send-btn {
  height: 36px;
  padding: 0 22px;
  border: none;
  border-radius: var(--theme-radius);
  background: var(--theme-gradient-primary);
  color: var(--theme-button-text);
  font-family: inherit;
  font-size: 14px;
  font-weight: var(--theme-font-heading);
  cursor: pointer;
  box-shadow: var(--theme-shadow-l1);
  transition: transform var(--theme-transition-fast) ease,
              box-shadow var(--theme-transition-fast) ease,
              background var(--theme-transition-fast) ease;
}

.send-btn:hover:not(:disabled) {
  background: var(--theme-gradient-primary-hover);
  box-shadow: var(--theme-shadow-l2);
}

.send-btn:active:not(:disabled) {
  transform: translateY(1px);
}

.send-btn:disabled {
  background: var(--theme-surface-muted);
  box-shadow: none;
  color: var(--theme-text-muted);
  cursor: not-allowed;
  opacity: 0.4;
}

.emoji-panel {
  position: absolute;
  left: 8px;
  bottom: 56px;
  z-index: 10;
  width: 360px;
  overflow: hidden;
  border: 1px solid var(--theme-border);
  border-radius: var(--theme-radius);
  background: var(--theme-surface);
  box-shadow: var(--theme-shadow-l2);
}

.emoji-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--theme-panel-border);
}

.emoji-tab {
  flex: 1;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  color: var(--theme-text-muted);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.emoji-tab:hover {
  background: var(--theme-hover);
}

.emoji-tab.active {
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
}

.emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 2px;
  max-height: 220px;
  padding: 8px;
  overflow-y: auto;
}

.emoji-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: var(--theme-radius);
  background: transparent;
  font-size: 23px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.emoji-btn:hover {
  background: var(--theme-hover);
  transform: scale(1.08);
}
</style>
