<template>
  <!--
    媒体消息占位（视频 / 文件）
    本阶段只保留视觉占位入口，后续阶段再深度开发。
    遵循主题 token + 3px 圆角 + L2 阴影。
  -->
  <div class="media-fallback" :class="type">
    <svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path v-if="type === 'video'" d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM10 16.5v-9l6 4.5-6 4.5z" />
      <path v-else d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2 5 5h-5V4zM6 20V4h6v6h6v10H6z" />
    </svg>
    <div class="media-meta">
      <span class="media-label">{{ type === 'video' ? '视频' : '文件' }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  type: 'video' | 'file';
  content?: string;
}>(), {
  content: '',
});
</script>

<style scoped>
.media-fallback {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 140px;
  padding: 10px 14px;
  background: var(--theme-bubble);
  border-radius: var(--theme-radius);
  box-shadow: var(--theme-shadow-l2);
  color: var(--theme-text);
  font-size: 13px;
  font-weight: var(--theme-font-body);
  transition: transform var(--theme-transition-fast) ease,
              box-shadow var(--theme-transition-fast) ease;
}
.media-fallback:hover {
  box-shadow: var(--theme-shadow-l3);
}
.media-icon {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  fill: var(--theme-primary-text);
}
.media-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.media-label {
  color: var(--theme-text-muted);
  font-size: 12px;
}
</style>
