<template>
  <span
    class="chat-avatar"
    :style="avatarStyle"
    :title="user.username"
  >
    <img
      v-if="hasImage"
      :src="imageUrl"
      :alt="user.username"
      class="avatar-image"
    />
    <span v-else class="avatar-initial">{{ initial }}</span>
    <span v-if="showStatus" :class="['status-dot', { online: user.online }]"></span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ChatUser } from '@/composables/useChatStore';

const props = withDefaults(defineProps<{
  user: ChatUser;
  size?: number;
  showStatus?: boolean;
}>(), {
  size: 40,
  showStatus: false,
});

const imageUrl = computed(() => props.user.avatar_url || '');
const hasImage = computed(() => !!imageUrl.value && imageUrl.value !== '👤');

const initial = computed(() => {
  const name = (props.user.username || '?').trim();
  return name.charAt(0).toUpperCase();
});

const avatarStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  fontSize: `${Math.max(12, Math.round(props.size * 0.4))}px`,
}));
</script>

<style scoped>
.chat-avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 6px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
  color: var(--theme-primary-text);
  font-weight: 700;
  line-height: 1;
  user-select: none;
}

.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-initial {
  transform: translateY(-1px);
}

.status-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid var(--theme-surface);
  background: var(--theme-text-muted);
}

.status-dot.online {
  background: var(--theme-primary);
}
</style>
