<template>
  <div class="activity-center">
    <div class="activity-header">
      <span class="activity-title">用户活动中心</span>
      <span class="activity-more">查看更多</span>
    </div>

    <div class="activity-body">
      <div class="activity-empty" v-if="loading">
        <Loader />
      </div>
      <div class="activity-list" v-else-if="records.length > 0">
        <div class="activity-item" v-for="record in records" :key="record.id">
          <div class="user-info">
            <div class="avatar-wrapper">
              <img v-if="record.user_avatar" :src="record.user_avatar" :alt="record.user_name" class="user-avatar" />
              <div v-else class="avatar-placeholder">
                {{ getAvatarText(record.user_name) }}
              </div>
            </div>
            <span class="user-name">{{ record.user_name }}</span>
          </div>
          <div class="activity-detail">
            <span class="action-desc">{{ record.action }}</span>
            <span class="status-tag" :class="getStatusClass(record.status)">
              {{ getStatusText(record.status) }}
            </span>
            <span class="activity-time">{{ formatTime(record.created_at) }}</span>
          </div>
        </div>
      </div>
      <div class="activity-empty" v-else>
        <span>暂无活动记录</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getActivityRecords, type ActivityRecord } from '@/api/activity';
import Loader from '@/components/Loader.vue';

const records = ref<ActivityRecord[]>([]);
const loading = ref(false);

const fetchRecords = async () => {
  loading.value = true;
  try {
    const response = await getActivityRecords(4);
    records.value = response.records || [];
  } catch (error) {
    console.error('获取活动记录失败:', error);
    records.value = [];
  } finally {
    loading.value = false;
  }
};

const getAvatarText = (name: string): string => {
  if (!name) return '?';
  return name.charAt(0).toUpperCase();
};

const getStatusClass = (status: string): string => {
  if (status === 'success') return 'status-success';
  if (status === 'failed') return 'status-failed';
  return 'status-default';
};

const getStatusText = (status: string): string => {
  if (status === 'success') return '成功';
  if (status === 'failed') return '失败';
  return status || '未知';
};

const formatTime = (timeStr: string): string => {
  if (!timeStr) return '--:--';
  const date = new Date(timeStr);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
};

onMounted(() => {
  fetchRecords();
});
</script>

<style scoped>
.activity-center {
  width: 100%;
  background-color: var(--theme-surface);
  display: flex;
  flex-direction: column;
  padding: 10px;
  position: relative;
  box-shadow: var(--theme-shadow);
}

.activity-center::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 1px solid var(--theme-primary);
  border-left: 1px solid var(--theme-primary);
}

.activity-center::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-bottom: 1px solid var(--theme-primary);
  border-right: 1px solid var(--theme-primary);
}

.activity-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.activity-title {
  font-size: 14px;
  color: var(--theme-text);
}

.activity-more {
  font-size: 12px;
  color: var(--theme-primary);
  cursor: pointer;
}

.activity-more:hover {
  text-decoration: underline;
}

.activity-body {
  display: flex;
  flex-direction: column;
}

.activity-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.activity-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--theme-border);
  white-space: nowrap;
}

.activity-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.avatar-wrapper {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background-color: var(--theme-hover);
}

.user-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--theme-primary);
  color: var(--theme-button-text);
  font-size: 14px;
  font-weight: 600;
}

.user-name {
  font-size: 13px;
  color: var(--theme-text);
  white-space: nowrap;
}

.activity-detail {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.action-desc {
  font-size: 12px;
  color: var(--theme-secondary);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-tag {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 2px;
  flex-shrink: 0;
}

.status-success {
  background-color: rgba(82, 196, 26, 0.2);
  color: #52c41a;
}

.status-failed {
  background-color: rgba(255, 77, 79, 0.2);
  color: #ff4d4f;
}

.status-default {
  background-color: var(--theme-hover);
  color: var(--theme-text-muted);
}

.activity-time {
  font-size: 11px;
  color: var(--theme-text-muted);
  flex-shrink: 0;
}

.activity-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 150px;
  color: var(--theme-text-muted);
  font-size: 13px;
}
</style>
