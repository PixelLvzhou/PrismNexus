import { ref, computed } from 'vue';
import { getWeatherWithLocation, type WeatherData } from '@/api/weather';

const STORAGE_KEY = 'weather_data';
const REFRESH_INTERVAL = 30 * 60 * 1000;

const weatherData = ref<WeatherData | null>(null);
const isLoading = ref(false);
const isLoaded = ref(false);
const isDefaultData = ref(false);
const lastUpdateTime = ref<number>(0);
let loadPromise: Promise<WeatherData> | null = null;
let refreshTimer: number | null = null;

const loadFromStorage = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored);
      weatherData.value = data;
      isLoaded.value = true;
      isDefaultData.value = data.source === '默认数据';
      lastUpdateTime.value = data.updateTime ? new Date(data.updateTime).getTime() : 0;
      console.log('[WeatherStore] 从本地存储恢复数据');
      return true;
    }
  } catch (error) {
    console.warn('[WeatherStore] 读取本地存储失败:', error);
  }
  return false;
};

const saveToStorage = (data: WeatherData) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    console.log('[WeatherStore] 数据已保存到本地存储');
  } catch (error) {
    console.warn('[WeatherStore] 保存到本地存储失败:', error);
  }
};

const shouldRefresh = () => {
  if (!isLoaded.value || !weatherData.value) return true;
  const now = Date.now();
  return (now - lastUpdateTime.value) > REFRESH_INTERVAL;
};

const loadWeather = async (force = false): Promise<WeatherData | null> => {
  if (!force) {
    const hasStored = loadFromStorage();
    if (!shouldRefresh()) {
      console.log('[WeatherStore] 数据未过期，跳过刷新');
      return weatherData.value;
    }
  }

  if (isLoading.value && loadPromise) {
    return loadPromise;
  }

  isLoading.value = true;
  loadPromise = (async () => {
    try {
      const data = await getWeatherWithLocation();
      weatherData.value = data;
      isLoaded.value = true;
      isDefaultData.value = data.source === '默认数据';
      lastUpdateTime.value = Date.now();
      saveToStorage(data);
      console.log('[WeatherStore] 天气数据加载成功:', data.location.district);
      return data;
    } catch (error) {
      console.error('[WeatherStore] 天气数据加载失败:', error);
      if (weatherData.value) {
        return weatherData.value;
      }
      throw error;
    } finally {
      isLoading.value = false;
      loadPromise = null;
    }
  })();

  return loadPromise;
};

const startAutoRefresh = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
  refreshTimer = window.setInterval(() => {
    console.log('[WeatherStore] 定时刷新天气数据...');
    loadWeather(true);
  }, REFRESH_INTERVAL);
};

const stopAutoRefresh = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
};

const initWeather = async () => {
  const hasStored = loadFromStorage();
  await loadWeather(true);
  
  if (isLoaded.value) {
    startAutoRefresh();
  }
};

const clearWeather = () => {
  weatherData.value = null;
  isLoaded.value = false;
  isDefaultData.value = false;
  isLoading.value = false;
  lastUpdateTime.value = 0;
  loadPromise = null;
  stopAutoRefresh();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('[WeatherStore] 清除本地存储失败:', error);
  }
};

export function useWeatherStore() {
  return {
    weatherData: computed(() => weatherData.value),
    isLoading: computed(() => isLoading.value),
    isLoaded: computed(() => isLoaded.value),
    isDefaultData: computed(() => isDefaultData.value),
    lastUpdateTime: computed(() => lastUpdateTime.value),
    loadWeather,
    initWeather,
    startAutoRefresh,
    stopAutoRefresh,
    clearWeather
  };
}