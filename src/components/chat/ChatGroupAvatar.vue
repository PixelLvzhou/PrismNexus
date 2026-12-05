<template>
  <span
    class="group-avatar"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${Math.max(12, Math.round(size * 0.38))}px`,
    }"
  >
    <img v-if="avatarUrl" :src="avatarUrl" alt="" />
    <template v-else>{{ initial }}</template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  name: string;
  size?: number;
  avatarUrl?: string | null;
}>(), {
  size: 40,
  avatarUrl: '',
});

const initial = computed(() => (props.name || '群').slice(0, 1));
</script>

<style scoped>
.group-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--theme-primary), #7c3aed);
  color: #fff;
  font-weight: 600;
  user-select: none;
  overflow: hidden;
}

.group-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
