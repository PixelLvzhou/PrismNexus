import { ref } from 'vue';
import { getSystemStatus, type SystemStatus } from '@/api/health';

const systemStatus = ref<SystemStatus | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);

let refreshInterval: number | null = null;

export function useSystemStatus() {
  const fetchStatus = async () => {
    loading.value = true;
    error.value = null;
    try {
      systemStatus.value = await getSystemStatus();
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取系统状态失败';
    } finally {
      loading.value = false;
    }
  };

  const startAutoRefresh = (intervalMs: number = 30000) => {
    if (refreshInterval) {
      clearInterval(refreshInterval);
    }
    fetchStatus();
    refreshInterval = window.setInterval(fetchStatus, intervalMs);
  };

  const stopAutoRefresh = () => {
    if (refreshInterval) {
      clearInterval(refreshInterval);
      refreshInterval = null;
    }
  };

  return {
    systemStatus,
    loading,
    error,
    fetchStatus,
    startAutoRefresh,
    stopAutoRefresh
  };
}
