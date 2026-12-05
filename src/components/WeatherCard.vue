<template>
  <div class="weather-card" v-if="weatherData">
    <div class="weather-header">
      <span class="weather-title">天气信息</span>
      <span class="weather-location">{{ locationText }}</span>
    </div>
    
    <div class="weather-content" v-if="isDefaultData">
      <div class="fallback-tip">
        <svg class="tip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span class="tip-text">当前网络信号较差，请刷新尝试获取最新天气信息</span>
      </div>
    </div>
    <div class="weather-body" v-else>
      <div class="weather-temp">
        <span class="temp-value">{{ weatherData.current.temperature }}</span>
        <span class="temp-unit">°C</span>
      </div>
      
      <div class="weather-info">
        <div class="info-item">
          <span class="info-icon">{{ weatherData.current.icon }}</span>
          <span class="info-text">{{ weatherData.current.weather }}</span>
        </div>
        
        <div class="info-item">
          <span class="info-label">{{ weatherData.current.windDirection }}风 {{ weatherData.current.windPower }}</span>
          <span class="info-label">{{ weatherData.current.windSpeed }} m/s</span>
        </div>
        
        <div class="info-item">
          <span class="info-label">最高 {{ weatherData.forecast.highTemperature }}°</span>
          <span class="info-label">最低 {{ weatherData.forecast.lowTemperature }}°</span>
        </div>
      </div>
    </div>

    <div class="weather-footer">
      <span class="update-time">更新时间 {{ formattedUpdateTime }}</span>
    </div>
  </div>
  
  <div class="weather-card weather-loading" v-else>
    <div class="loading-text">天气加载中...</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useWeatherStore } from '@/composables/useWeatherStore';

const { weatherData, isDefaultData } = useWeatherStore();

const locationText = computed(() => {
  if (!weatherData.value) return '';
  if (isDefaultData.value) return '暂无位置信息';
  const loc = weatherData.value.location;
  if (loc.district && loc.district !== loc.city) {
    return `${loc.city} ${loc.district}`;
  }
  return loc.city || loc.province || '未知位置';
});

const formattedUpdateTime = computed(() => {
  if (!weatherData.value?.updateTime) return '';
  const date = new Date(weatherData.value.updateTime);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
});
</script>

<style scoped>
.weather-card {
  width: 100%;
  background-color: var(--theme-surface);
  display: flex;
  flex-direction: column;
  padding: 10px;
  margin-bottom: 10px;
  position: relative;
  box-shadow: var(--theme-shadow);
}

.weather-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 1px solid var(--theme-primary);
  border-left: 1px solid var(--theme-primary);
}

.weather-card::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-bottom: 1px solid var(--theme-primary);
  border-right: 1px solid var(--theme-primary);
}

.weather-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.weather-title {
  font-size: 14px;
  color: var(--theme-text);
}

.weather-location {
  font-size: 14px;
  color: var(--theme-primary);
}

.weather-body {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 15px;
}

.weather-temp {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  font-family: 'Orbitron', monospace;
  color: var(--theme-primary);
}

.temp-value {
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
}

.temp-unit {
  font-size: 25px;
  margin-left: 2px;
  margin-bottom: 2px;
}

.weather-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  color: var(--theme-secondary);
}

.info-icon {
  font-size: 18px;
}

.info-text {
  color: var(--theme-text);
}

.info-label {
  color: var(--theme-text-muted);
}

.weather-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
}

.fallback-tip {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tip-icon {
  width: 16px;
  height: 16px;
  color: var(--theme-text-muted);
  flex-shrink: 0;
}

.tip-text {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.weather-footer {
  margin-top: 10px;
}

.update-time {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.weather-loading {
  justify-content: center;
  align-items: center;
  min-height: 120px;
}

.loading-text {
  color: var(--theme-text-muted);
  font-size: 14px;
}
</style>