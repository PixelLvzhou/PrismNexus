<template>
  <div class="notification-card">
    <div class="notification-header">
      <span class="card-title">消息通知中心</span>
      <span class="view-more-btn">查看更多</span>
    </div>
    
    <div class="unread-count" v-if="unreadCount > 0">
      <span class="unread-dot"></span>
      <span class="unread-text">{{ unreadCount }}条未读</span>
    </div>
    
    <div class="notification-content" v-if="notifications.length > 0">
      <div 
        class="notification-item" 
        v-for="notification in notifications" 
        :key="notification.id"
        :class="{ 'unread': isUnread(notification), 'read': !isUnread(notification) }"
        @mouseenter="showTooltip(notification.id, notification.title)"
        @mouseleave="hideTooltip"
      >
        <span class="status-dot"></span>
        <span class="notification-type" :class="getTypeClass(notification.type)">
          [{{ getTypeLabel(notification.type) }}]
        </span>
        <span class="notification-text">{{ notification.title }}</span>
        <span 
          v-if="notification.type === 'task' && notification.task_status === 'pending'" 
          class="action-btn"
          @click.stop="handleAction(notification)"
        >
          去处理
        </span>
      </div>
    </div>
    
    <div class="notification-empty" v-else>
      <span class="empty-text">暂无消息</span>
    </div>
    
    <Teleport to="body">
      <div 
        class="notification-tooltip" 
        v-show="tooltipVisible" 
        :style="tooltipStyle"
      >
        {{ tooltipContent }}
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { getNotifications, getUnreadCount, type Notification } from '@/api/notification';

const router = useRouter();
const notifications = ref<Notification[]>([]);
const unreadCount = ref(0);
const tooltipVisible = ref(false);
const tooltipContent = ref('');
const tooltipPosition = ref({ top: 0, left: 0 });
let refreshInterval: number | null = null;
let tooltipTimeout: number | null = null;

const tooltipStyle = computed(() => ({
  top: `${tooltipPosition.value.top}px`,
  left: `${tooltipPosition.value.left}px`,
}));

const isUnread = (notification: Notification): boolean => {
  if (notification.type === 'task') {
    return notification.task_status === 'pending';
  }
  return notification.is_read === 0;
};

const getTypeClass = (type: string): string => {
  const typeClassMap: Record<string, string> = {
    'system': 'type-system',
    'broadcast': 'type-broadcast',
    'task': 'type-task'
  };
  return typeClassMap[type] || 'type-system';
};

const getTypeLabel = (type: string): string => {
  const typeLabelMap: Record<string, string> = {
    'system': '系统',
    'broadcast': '广播',
    'task': '代办'
  };
  return typeLabelMap[type] || '系统';
};

const handleAction = (notification: Notification) => {
  const route = notification.route || '/permission-manage';
  router.push(route);
};

const showTooltip = (id: number, content: string) => {
  if (tooltipTimeout) {
    clearTimeout(tooltipTimeout);
  }
  
  tooltipTimeout = window.setTimeout(() => {
    tooltipContent.value = content;
    tooltipVisible.value = true;
    
    const element = document.querySelector(`.notification-item:nth-child(${getNotificationIndex(id)})`);
    if (element) {
      const rect = element.getBoundingClientRect();
      tooltipPosition.value = {
        top: rect.top - 35,
        left: rect.left
      };
    }
  }, 500);
};

const hideTooltip = () => {
  if (tooltipTimeout) {
    clearTimeout(tooltipTimeout);
    tooltipTimeout = null;
  }
  tooltipVisible.value = false;
};

const getNotificationIndex = (id: number): number => {
  return notifications.value.findIndex(n => n.id === id) + 1;
};

const fetchNotifications = async () => {
  try {
    const response = await getNotifications({ page: 1, page_size: 5 });
    notifications.value = response.notifications || [];
  } catch (error) {
    console.error('获取通知失败:', error);
    notifications.value = [];
  }
};

const fetchUnreadCount = async () => {
  try {
    const response = await getUnreadCount();
    unreadCount.value = response.count || 0;
  } catch (error) {
    console.error('获取未读数量失败:', error);
    unreadCount.value = 0;
  }
};

const refreshAll = async () => {
  await Promise.all([fetchNotifications(), fetchUnreadCount()]);
};

onMounted(() => {
  refreshAll();
  refreshInterval = window.setInterval(refreshAll, 60000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
  if (tooltipTimeout) {
    clearTimeout(tooltipTimeout);
  }
});
</script>

<style scoped>
.notification-card {
  width: 100%;
  background-color: var(--theme-surface);
  display: flex;
  flex-direction: column;
  padding: 10px;
  margin-bottom: 10px;
  position: relative;
  box-shadow: var(--theme-shadow);
}

.notification-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 1px solid var(--theme-primary);
  border-left: 1px solid var(--theme-primary);
}

.notification-card::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-bottom: 1px solid var(--theme-primary);
  border-right: 1px solid var(--theme-primary);
}

.notification-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.card-title {
  font-size: 14px;
  color: var(--theme-text);
}

.view-more-btn {
  font-size: 12px;
  color: var(--theme-primary);
  cursor: pointer;
}

.view-more-btn:hover {
  text-decoration: underline;
}

.unread-count {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
}

.unread-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: #ff4d4f;
  flex-shrink: 0;
}

.unread-text {
  font-size: 12px;
  color: #ff4d4f;
}

.notification-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notification-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  line-height: 1.4;
  padding: 2px 4px;
  border-radius: 2px;
  transition: background-color 0.2s;
  cursor: pointer;
}

.notification-item:hover {
  background-color: var(--theme-hover);
}

.notification-item .status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-right: 2px;
}

.notification-item.unread .status-dot {
  background-color: #ff4d4f;
}

.notification-item.read .status-dot {
  background-color: var(--theme-primary);
}

.notification-type {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
}

.type-system {
  color: #4dabf7;
}

.type-broadcast {
  color: #51cf66;
}

.type-task {
  color: #a855f7;
}

.notification-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notification-item.unread .notification-text {
  color: var(--theme-text);
}

.notification-item.read .notification-text {
  color: var(--theme-text-muted);
}

.action-btn {
  flex-shrink: 0;
  font-size: 11px;
  padding: 2px 8px;
  background-color: var(--theme-primary-soft);
  color: var(--theme-text);
  border: none;
  cursor: pointer;
  transition: background-color 0.2s;
}

.action-btn:hover {
  background-color: var(--theme-hover);
}

.notification-empty {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60px;
}

.empty-text {
  font-size: 13px;
  color: var(--theme-text-muted);
}
</style>

<style>
.notification-tooltip {
  position: fixed;
  z-index: 9999;
  max-width: 300px;
  padding: 4px 8px;
  background-color: var(--theme-surface-glass);
  border: 0.5px solid var(--theme-border);
  border-radius: 4px;
  font-size: 10px;
  color: var(--theme-text);
  line-height: 1.5;
  box-shadow: var(--theme-shadow);
  pointer-events: none;
  white-space: normal;
}
</style>
