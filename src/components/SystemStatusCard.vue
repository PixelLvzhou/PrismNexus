<template>
  <div class="status-card">
    <div class="status-header">
      <span class="status-title">系统状态</span>
    </div>

    <div class="status-body">
      <div class="status-item">
        <div class="status-label">
          <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <line x1="8" y1="21" x2="16" y2="21"></line>
            <line x1="12" y1="17" x2="12" y2="21"></line>
          </svg>
          <span>服务器状态</span>
        </div>
        <div class="status-indicator">
          <span class="status-dot" :class="getStatusClass(statusData?.server)"></span>
          <span class="status-text" :class="getStatusClass(statusData?.server)">
            {{ getStatusText(statusData?.server) }}
          </span>
        </div>
      </div>

      <div class="status-item">
        <div class="status-label">
          <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
          </svg>
          <span>数据库状态</span>
        </div>
        <div class="status-indicator">
          <span class="status-dot" :class="getStatusClass(statusData?.database)"></span>
          <span class="status-text" :class="getStatusClass(statusData?.database)">
            {{ getStatusText(statusData?.database) }}
          </span>
        </div>
      </div>

      <div class="status-item">
        <div class="status-label">
          <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 20V10"></path>
            <path d="M12 20V4"></path>
            <path d="M6 20v-6"></path>
          </svg>
          <span>API服务</span>
        </div>
        <div class="status-indicator">
          <span class="status-dot" :class="getStatusClass(statusData?.api)"></span>
          <span class="status-text" :class="getStatusClass(statusData?.api)">
            {{ getStatusText(statusData?.api) }}
          </span>
        </div>
      </div>

      <div class="status-item">
        <div class="status-label">
          <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
            <polyline points="2 17 12 22 22 17"></polyline>
            <polyline points="2 12 12 17 22 12"></polyline>
          </svg>
          <span>缓存服务</span>
        </div>
        <div class="status-indicator">
          <span class="status-dot" :class="getStatusClass(statusData?.redis)"></span>
          <span class="status-text" :class="getStatusClass(statusData?.redis)">
            {{ getStatusText(statusData?.redis) }}
          </span>
        </div>
      </div>

      <div class="status-item online-item">
        <div class="status-label">
          <svg class="label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          <span>在线人数</span>
        </div>
        <div class="status-online">
          <span class="online-count">{{ statusData?.onlineUsers ?? 0 }}</span>
          <span class="online-unit">人</span>
        </div>
      </div>
    </div>

    <div class="status-footer">
      <span class="update-time">更新时间 {{ formattedUpdateTime }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted } from 'vue';
import { useSystemStatus } from '@/composables/useSystemStatus';

const { systemStatus, startAutoRefresh, stopAutoRefresh } = useSystemStatus();

const statusData = computed(() => systemStatus.value);

const formattedUpdateTime = computed(() => {
  if (!statusData.value?.timestamp) return '--:--';
  const date = new Date(statusData.value.timestamp);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
});

const getStatusClass = (status?: string) => {
  if (status === 'normal') return 'status-normal';
  if (status === 'error') return 'status-error';
  return 'status-unknown';
};

const getStatusText = (status?: string) => {
  if (status === 'normal') return '正常';
  if (status === 'error') return '异常';
  return '检测中';
};

startAutoRefresh(30000);

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<style scoped>
.status-card {
  width: 100%;
  background-color: var(--theme-surface);
  display: flex;
  flex-direction: column;
  padding: 10px;
  margin-bottom: 10px;
  position: relative;
  box-shadow: var(--theme-shadow);
}

.status-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 1px solid var(--theme-primary);
  border-left: 1px solid var(--theme-primary);
}

.status-card::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-bottom: 1px solid var(--theme-primary);
  border-right: 1px solid var(--theme-primary);
}

.status-header {
  margin-bottom: 10px;
}

.status-title {
  font-size: 14px;
  color: var(--theme-text);
}

.status-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 10px;
}

.status-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 6px;
  margin-left: 5px;
}

.status-item.online-item {
  grid-column: 1 / -1;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-right: 5px;
}

.status-label {
  font-size: 15px;
  color: var(--theme-text);
  display: flex;
  align-items: center;
  gap: 4px;
}

.label-icon {
  width: 18px;
  height: 18px;
  color: var(--theme-primary);
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status-dot.status-normal {
  background-color: var(--theme-primary);
  box-shadow: var(--theme-glow);
}

.status-dot.status-error {
  background-color: #ff4d4f;
  box-shadow: 0 0 6px #ff4d4f;
}

.status-dot.status-unknown {
  background-color: var(--theme-text-muted);
}

.status-text {
  font-size: 13px;
  color: var(--theme-text);
}

.status-text.status-normal {
  color: var(--theme-primary);
}

.status-text.status-error {
  color: #ff4d4f;
}

.status-text.status-unknown {
  color: var(--theme-text);
}

.status-online {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.online-count {
  font-size: 20px;
  font-weight: 600;
  color: var(--theme-primary);
  font-family: 'Orbitron', monospace;
}

.online-unit {
  font-size: 12px;
  color: var(--theme-text);
}

.status-footer {
  margin-top: 4px;
}

.update-time {
  font-size: 12px;
  color: var(--theme-text-muted);
}
</style>
