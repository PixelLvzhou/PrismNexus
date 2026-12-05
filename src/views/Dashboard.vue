<template>
  <div class="dashboard-container">
    <div class="dashboard-left">
      <TimeDateCard v-if="modulesConfig.timeDate.enabled" />
      <WeatherCard />
      <SystemStatusCard />
      <NotificationCenter />
      <ActivityCenter />
    </div>
    <div class="dashboard-right"></div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import TimeDateCard from '../components/TimeDateCard.vue';
import WeatherCard from '../components/WeatherCard.vue';
import NotificationCenter from '../components/NotificationCenter.vue';
import SystemStatusCard from '../components/SystemStatusCard.vue';
import ActivityCenter from '../components/ActivityCenter.vue';
import { useModuleConfig } from '../composables/useModuleConfig';
import { useWeatherStore } from '@/composables/useWeatherStore';

const { modulesConfig } = useModuleConfig();
const { initWeather, startAutoRefresh, stopAutoRefresh } = useWeatherStore();

onMounted(async () => {
  try {
    await initWeather();
  } catch (error) {
    console.error('[Dashboard] 天气数据初始化失败:', error);
  }
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<style scoped>
.dashboard-container {
  display: flex;
  height: 100%;
  gap: 10px;
}

.dashboard-left {
  width: 20%;
  max-height: 100%;
  padding: 10px;
  background-color: var(--theme-surface-glass);
  border: 1px solid var(--theme-border);
  box-shadow: var(--theme-shadow);
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.dashboard-left::-webkit-scrollbar {
  display: none;
}

.dashboard-right {
  width: 80%;
  height: 100%;
  padding: 10px;
  background-color: var(--theme-surface-glass);
  border: 1px solid var(--theme-border);
  box-shadow: var(--theme-shadow);
}
</style>