<template>
  <div class="weather-panel" :class="{ 'weather-panel-visible': visible }">
    <div class="weather-location" @click="selectCity" title="定位不准？点击手动选择城市">
      <span class="city">{{ weatherData.location.district || weatherData.location.city }}</span>
      <span class="province" v-if="weatherData.location.province !== weatherData.location.city">
        · {{ weatherData.location.province }}
      </span>
      <span class="location-edit">✎</span>
    </div>
    
    <div class="weather-main">
      <span class="weather-icon">{{ weatherData.current.icon }}</span>
      <span class="weather-temp">{{ weatherData.current.temperature }}°</span>
    </div>
    
    <div class="weather-info">
      <span class="weather-condition">{{ weatherData.current.weather }}</span>
      <div class="weather-details">
        <span class="weather-detail">湿度 {{ weatherData.current.humidity }}%</span>
        <span class="weather-detail">
          {{ weatherData.current.windDirection }}风 
          <template v-if="weatherData.current.windPower !== '未知'">
            {{ weatherData.current.windPower }}
          </template>
        </span>
        <span class="weather-detail">风速 {{ weatherData.current.windSpeed }} m/s</span>
      </div>
    </div>
    
    <div class="weather-forecast" v-if="weatherData.forecast.highTemperature !== null">
      <span class="forecast-item">
        <span class="forecast-label">最高</span>
        <span class="forecast-value high">{{ weatherData.forecast.highTemperature }}°</span>
      </span>
      <span class="forecast-divider">|</span>
      <span class="forecast-item">
        <span class="forecast-label">最低</span>
        <span class="forecast-value low">{{ weatherData.forecast.lowTemperature }}°</span>
      </span>
    </div>
    
    <div class="weather-update-time">
      <span class="update-label">更新:</span>
      <span class="update-time">{{ formatUpdateTime(weatherData.updateTime) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useTheme } from '@/composables/useTheme';
import { getWeatherWithLocation, getCityOverride, setCityOverride, type WeatherData as WeatherDataType } from '@/api/weather';

const { themeColors } = useTheme();
const visible = ref(false);
let weatherInterval: number | null = null;

const weatherData = ref<WeatherDataType>({
  location: {
    cityCode: '',
    province: '',
    city: '',
    district: '加载中...',
    fullAddress: ''
  },
  current: {
    temperature: 0,
    weather: '加载中',
    weatherRaw: '',
    humidity: 0,
    windDirection: '',
    windPower: '',
    windSpeed: 0,
    icon: '⏳'
  },
  forecast: {
    date: '',
    weekday: '',
    highTemperature: null,
    lowTemperature: null,
    dayWeather: '',
    nightWeather: ''
  },
  updateTime: '',
  source: '加载中'
});

const formatUpdateTime = (time: string) => {
  if (!time) return '—';
  const parts = time.split(' ');
  if (parts.length === 2) {
    return parts[1];
  }
  return time;
};

const fetchWeather = async () => {
  try {
    console.log('正在获取位置和天气...');
    const data = await getWeatherWithLocation();
    console.log('天气数据已更新:', data);
    weatherData.value = data;
  } catch (error) {
    console.error('获取天气失败:', error);
  }
};

const selectCity = async () => {
  const current = getCityOverride();
  const input = window.prompt(
    current
      ? `当前手动指定城市：${current}\n输入新的城市名（如：廊坊市），留空则恢复自动定位`
      : '请输入城市名称（如：廊坊市），留空则取消',
    current || ''
  );
  if (input === null) return;

  const city = input.trim();
  setCityOverride(city || null);
  await fetchWeather();
};

onMounted(() => {
  fetchWeather();
  weatherInterval = window.setInterval(fetchWeather, 30 * 60 * 1000);
  
  setTimeout(() => {
    visible.value = true;
  }, 100);
});

onUnmounted(() => {
  if (weatherInterval) {
    clearInterval(weatherInterval);
  }
});
</script>

<style scoped>
.weather-panel {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 18px 24px;
  min-width: 260px;
  background: var(--theme-surface-glass);
  backdrop-filter: blur(20px);
  border: 1px solid var(--theme-border);
  border-radius: 8px;
  transition: transform 0.3s ease, box-shadow 0.3s ease, opacity 0.6s ease-out;
  opacity: 0;
  transform: translateX(-50px);
}

.weather-panel-visible {
  opacity: 1;
  transform: translateX(0);
}

.weather-panel:hover {
  transform: translateX(5px);
  box-shadow: var(--theme-shadow);
}

.weather-location {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
  cursor: pointer;
}

.location-edit {
  font-size: 12px;
  color: v-bind('themeColors.secondary');
  opacity: 0.5;
  transition: opacity 0.2s ease;
}

.weather-location:hover .location-edit {
  opacity: 1;
}

.weather-location .city {
  font-family: 'Rajdhani', sans-serif;
  font-size: 14px;
  color: v-bind('themeColors.secondary');
  font-weight: 600;
  letter-spacing: 0.5px;
}

.weather-location .province {
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
  color: v-bind('themeColors.secondary');
  opacity: 0.7;
}

.weather-main {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.weather-icon {
  font-size: 32px;
}

.weather-temp {
  font-family: 'Orbitron', 'Rajdhani', sans-serif;
  font-size: 32px;
  color: v-bind('themeColors.primaryText');
  font-weight: 700;
  text-shadow: v-bind('`0 0 15px ${themeColors.primary}80`');
}

.weather-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 8px;
}

.weather-condition {
  font-family: 'Rajdhani', sans-serif;
  font-size: 15px;
  color: v-bind('themeColors.text');
  font-weight: 600;
}

.weather-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.weather-detail {
  font-family: 'Rajdhani', sans-serif;
  font-size: 12px;
  color: v-bind('themeColors.secondary');
  font-weight: 500;
}

.weather-forecast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--theme-hover);
  border-radius: 6px;
  margin-bottom: 8px;
}

.forecast-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.forecast-label {
  font-family: 'Rajdhani', sans-serif;
  font-size: 11px;
  color: v-bind('themeColors.secondary');
  opacity: 0.8;
}

.forecast-value {
  font-family: 'Orbitron', 'Rajdhani', sans-serif;
  font-size: 14px;
  font-weight: 600;
}

.forecast-value.high {
  color: #ff6b6b;
}

.forecast-value.low {
  color: #4dabf7;
}

.forecast-divider {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.weather-update-time {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: 'Rajdhani', sans-serif;
  font-size: 11px;
  color: v-bind('themeColors.secondary');
  opacity: 0.7;
}

.update-label {
  font-weight: 400;
}

.update-time {
  font-weight: 500;
}

@media (max-width: 1024px) {
  .weather-panel {
    padding: 12px 16px;
  }
  
  .weather-temp {
    font-size: 28px;
  }
}

@media (max-width: 768px) {
  .weather-panel {
    padding: 15px 20px;
    min-width: 150px;
  }
  
  .weather-temp {
    font-size: 24px;
  }
}

@media (max-width: 480px) {
  .weather-panel {
    width: 90%;
    align-items: center;
    text-align: center;
  }
  
  .weather-location .city {
    font-size: 13px;
  }
  
  .weather-icon {
    font-size: 28px;
  }
  
  .weather-temp {
    font-size: 22px;
  }
  
  .weather-condition {
    font-size: 14px;
  }
  
  .weather-detail {
    font-size: 11px;
  }
  
  .weather-update-time {
    font-size: 10px;
  }
}
</style>