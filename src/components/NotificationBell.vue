<template>
  <div class="notification-bell" @click="toggleDropdown">
    <div class="bell-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
      <span v-if="unreadCount > 0" class="badge">{{ unreadCount }}</span>
    </div>

    <Transition name="dropdown">
      <div v-if="isOpen" class="dropdown-panel">
        <div class="dropdown-header">
          <span class="header-title">通知中心</span>
          <button class="mark-all-read" @click.stop="handleMarkAllRead">
            全部已读
          </button>
        </div>

        <div v-if="loading" class="loading-state">
          <div class="spinner"></div>
          <span>加载中...</span>
        </div>

        <div v-else-if="error" class="error-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <span>{{ error }}</span>
        </div>

        <div v-else-if="notifications.length === 0" class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 14.66V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.34"></path>
            <path d="M18 9A6 6 0 0 0 6 9c0-1.7 1.02-3.29 2.5-4.03"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span>暂无通知</span>
        </div>

        <div v-else class="notification-list">
          <div
            v-for="notification in notifications"
            :key="notification.id"
            :class="['notification-item', { unread: !notification.read }]"
            @click.stop="handleNotificationClick(notification)"
          >
            <div class="notification-icon" :class="notification.type">
              <svg v-if="notification.type === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <svg v-else-if="notification.type === 'warning'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <svg v-else-if="notification.type === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="15" y1="9" x2="9" y2="15"></line>
                <line x1="9" y1="9" x2="15" y2="15"></line>
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
              </svg>
            </div>
            <div class="notification-content">
              <span class="notification-title">{{ notification.title }}</span>
              <span class="notification-message">{{ notification.message }}</span>
              <span class="notification-time">{{ formatTime(notification.createdAt) }}</span>
            </div>
          </div>
        </div>

        <div v-if="notifications.length > 0" class="dropdown-footer">
          <button class="view-all" @click.stop="handleViewAll">
            查看全部
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useTheme } from '@/composables/useTheme';

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
  read: boolean;
  createdAt: string;
}

interface Props {
  notifications?: Notification[];
  loading?: boolean;
  error?: string;
}

const props = withDefaults(defineProps<Props>(), {
  notifications: () => [],
  loading: false,
  error: ''
});

const emit = defineEmits<{
  (e: 'click'): void;
  (e: 'notification-click', notification: Notification): void;
  (e: 'mark-all-read'): void;
  (e: 'view-all'): void;
}>();

const { themeColors } = useTheme();
const isOpen = ref(false);

const unreadCount = computed(() => {
  return props.notifications.filter(n => !n.read).length;
});

const toggleDropdown = () => {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    emit('click');
  }
};

const handleNotificationClick = (notification: Notification) => {
  emit('notification-click', notification);
};

const handleMarkAllRead = () => {
  emit('mark-all-read');
};

const handleViewAll = () => {
  isOpen.value = false;
  emit('view-all');
};

const formatTime = (dateStr: string) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 60) {
    return `${diffMinutes}分钟前`;
  } else if (diffHours < 24) {
    return `${diffHours}小时前`;
  } else if (diffDays <= 7) {
    return `${diffDays}天前`;
  } else {
    return date.toLocaleDateString('zh-CN');
  }
};

const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as HTMLElement;
  if (!target.closest('.notification-bell')) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});
</script>

<style scoped>
.notification-bell {
  position: relative;
  cursor: pointer;
}

.bell-icon {
  position: relative;
  width: 24px;
  height: 24px;
  color: v-bind('themeColors.secondary');
  transition: color 0.3s ease;
}

.bell-icon:hover {
  color: v-bind('themeColors.primaryText');
}

.bell-icon svg {
  width: 100%;
  height: 100%;
}

.badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  background: linear-gradient(135deg, #ff3366 0%, #ff0055 100%);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dropdown-panel {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  width: 360px;
  background: var(--theme-surface);
  border: 1px solid v-bind('themeColors.primary');
  border-radius: 0;
  box-shadow: var(--theme-shadow);
  z-index: 100;
  overflow: hidden;
}

.dropdown-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--theme-border);
}

.header-title {
  font-family: 'Rajdhani', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: v-bind('themeColors.primaryText');
}

.mark-all-read {
  padding: 4px 10px;
  background: transparent;
  border: 1px solid var(--theme-border);
  color: v-bind('themeColors.secondary');
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.mark-all-read:hover {
  background: var(--theme-hover);
  border-color: v-bind('themeColors.primary');
}

.notification-list {
  max-height: 360px;
  overflow-y: auto;
}

.notification-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background-color 0.3s ease;
}

.notification-item:hover {
  background: var(--theme-hover);
}

.notification-item.unread {
  background: var(--theme-primary-soft);
}

.notification-icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0;
}

.notification-icon svg {
  width: 16px;
  height: 16px;
}

.notification-icon.success {
  background: rgba(34, 197, 94, 0.2);
  color: #22c55e;
}

.notification-icon.warning {
  background: rgba(234, 179, 8, 0.2);
  color: #eab308;
}

.notification-icon.error {
  background: rgba(239, 68, 68, 0.2);
  color: #ef4444;
}

.notification-icon.info {
  background: rgba(59, 130, 246, 0.2);
  color: #3b82f6;
}

.notification-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.notification-title {
  font-family: 'Rajdhani', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: v-bind('themeColors.text');
}

.notification-message {
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
  color: v-bind('themeColors.secondary');
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.notification-time {
  font-family: 'Rajdhani', sans-serif;
  font-size: 11px;
  color: var(--theme-text-muted);
}

.dropdown-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--theme-border);
  text-align: center;
}

.view-all {
  padding: 6px 20px;
  background: var(--theme-primary-soft);
  border: 1px solid v-bind('themeColors.primary');
  color: v-bind('themeColors.primaryText');
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.view-all:hover {
  background: var(--theme-hover);
}

.loading-state,
.error-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  gap: 12px;
}

.loading-state svg,
.error-state svg,
.empty-state svg {
  width: 40px;
  height: 40px;
  color: v-bind('themeColors.primaryText');
}

.loading-state span,
.error-state span,
.empty-state span {
  font-family: 'Rajdhani', sans-serif;
  font-size: 14px;
  color: v-bind('themeColors.secondary');
}

.spinner {
  width: 40px;
  height: 40px;
  border: 2px solid var(--theme-primary-soft);
  border-top-color: v-bind('themeColors.primary');
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.3s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.notification-list::-webkit-scrollbar {
  width: 6px;
}

.notification-list::-webkit-scrollbar-track {
  background: var(--theme-hover);
}

.notification-list::-webkit-scrollbar-thumb {
  background: var(--theme-border);
  border-radius: 3px;
}

.notification-list::-webkit-scrollbar-thumb:hover {
  background: var(--theme-text-muted);
}
</style>