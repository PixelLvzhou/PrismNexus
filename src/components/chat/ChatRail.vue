<template>
  <!--
    主导航侧边栏（第 ① 栏 · 固定宽度 · 常驻）
    结构：顶部品牌 Logo → 中间导航按钮 → 底部用户头像 + 设置
  -->
  <aside class="chat-rail">
    <!-- 品牌锚点 · 顶部（沿用登录页官方 Logo，无任何底色元素） -->
    <div class="rail-brand" title="PrismNexus">
      <BrandMark class="brand-mark" />
    </div>

    <!-- 导航按钮组（flex: 1 自动填充中间空间） -->
    <nav class="rail-nav">
      <button
        class="rail-btn"
        :class="{ active: mode === 'messages' }"
        data-tooltip="会话"
        aria-label="会话"
        @click="emit('update:mode', 'messages')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
        </svg>
        <span v-if="totalUnread > 0" class="rail-badge unread">{{ totalUnread > 99 ? '99+' : totalUnread }}</span>
      </button>

      <button
        class="rail-btn"
        :class="{ active: mode === 'contacts' }"
        data-tooltip="通讯录"
        aria-label="通讯录"
        @click="emit('update:mode', 'contacts')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm6 12H6v-1.5c0-2 4-3.1 6-3.1s6 1.1 6 3.1V18z" />
        </svg>
        <span v-if="pendingCount > 0" class="rail-badge">{{ pendingCount > 99 ? '99+' : pendingCount }}</span>
      </button>
    </nav>

    <!-- 底部区：设置 + 用户头像 -->
    <div class="rail-footer">
      <button class="rail-btn" title="设置" @click="goSettings">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.05-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.22-.07.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.05 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.05-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
        </svg>
      </button>
      <!-- 用户头像入口（侧边栏最底部） -->
      <button class="rail-profile" aria-label="查看我的名片" @click="openOwnCard">
        <ChatAvatar :user="currentUser" :size="44" />
      </button>
    </div>

    <ContactHoverCard
      :visible="ownCardVisible"
      :user="currentUser"
      :current-user-id="currentUser.id"
      :x="ownCardX"
      :y="ownCardY"
      @close="ownCardVisible = false"
    />
  </aside>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import BrandMark from '@/components/BrandMark.vue';
import ChatAvatar from './ChatAvatar.vue';
import ContactHoverCard from './ContactHoverCard.vue';
import type { ChatMode, ChatUser } from '@/composables/useChatStore';

defineProps<{
  currentUser: ChatUser;
  mode: ChatMode;
  totalUnread: number;
  pendingCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:mode', value: ChatMode): void;
}>();

const router = useRouter();
const ownCardVisible = ref(false);
const ownCardX = ref(0);
const ownCardY = ref(0);

const openOwnCard = (event: MouseEvent) => {
  ownCardX.value = event.clientX;
  ownCardY.value = event.clientY;
  ownCardVisible.value = true;
};

const goSettings = () => {
  router.push('/settings');
};
</script>

<style scoped>
.chat-rail {
  --corner-radius: var(--theme-radius);

  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  z-index: 10;
  height: 100%;
  padding: 0 0 16px;
  flex-shrink: 0;
  background: transparent;
  border: 0;
  border-right: 0;
  border-radius: 0;
  /* 用柔和投影替代 1px 分割线，与右侧列表区形成层次分隔 */
  box-shadow: 10px 0 18px -14px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

/* 品牌锚点区：高度与栏宽一致（正方形），logo 居中后四边留白完全相等；
   行高与右侧搜索框所在头部行共用同一变量，保证中心线严格对齐 */
.rail-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: var(--sidebar-header-height, 88px);
  flex-shrink: 0;
  padding: 0;
  background: transparent;
  animation: rail-brand-in var(--theme-transition-slow) ease-out both;
}

/* Logo 随栏宽等比放大：88px 栏宽下为 52px，四边留白各 18px */
.brand-mark {
  width: 59%;
  aspect-ratio: 1 / 1;
  height: auto;
}

@keyframes rail-brand-in {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.9);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.rail-nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 0;
  padding-top: var(--rail-nav-top-gap, 32px);
}

.rail-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 0;
  background: transparent;
  border: none;
  box-shadow: none;
}

.rail-profile {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: transparent;
  border: none;
  box-shadow: none;
  cursor: pointer;
}

.rail-profile :deep(.chat-avatar) {
  background: transparent;
  border-color: transparent;
}

.rail-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: color 0.2s ease;
}

.rail-btn:hover {
  color: var(--theme-text);
}

/* 选中态仅保留图标主题色，不叠加背景、边框、阴影或圆角 */
.rail-btn.active {
  color: var(--theme-primary-text);
}

.rail-btn svg {
  width: 30px;
  height: 30px;
  fill: currentColor;
}

.rail-badge {
  position: absolute;
  top: 3px;
  right: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: var(--theme-radius);
  background: var(--theme-primary);
  color: var(--theme-button-text);
  font-size: 10px;
  font-weight: var(--theme-font-heading);
  line-height: 1;
}

.rail-badge.unread {
  background: #ef4444;
  color: #fff;
}
</style>
