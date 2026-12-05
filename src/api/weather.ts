import request from '@/utils/request';

export interface LocationInfo {
  cityCode: string;
  province: string;
  city: string;
  district: string;
  fullAddress: string;
}

export interface CurrentWeather {
  temperature: number;
  weather: string;
  weatherRaw: string;
  humidity: number;
  windDirection: string;
  windPower: string;
  windSpeed: number;
  icon: string;
}

export interface TodayForecast {
  date: string;
  weekday: string;
  highTemperature: number | null;
  lowTemperature: number | null;
  dayWeather: string;
  nightWeather: string;
}

export interface WeatherData {
  location: LocationInfo;
  current: CurrentWeather;
  forecast: TodayForecast;
  updateTime: string;
  source: string;
}

export interface LocationData {
  latitude: number;
  longitude: number;
}

export interface IpLocation {
  province: string;
  city: string;
  adcode: string;
}

const CITY_OVERRIDE_KEY = 'weather_city_override';

export const getCityOverride = (): string | null => {
  try {
    return localStorage.getItem(CITY_OVERRIDE_KEY);
  } catch {
    return null;
  }
};

export const setCityOverride = (city: string | null) => {
  try {
    if (city) {
      localStorage.setItem(CITY_OVERRIDE_KEY, city);
    } else {
      localStorage.removeItem(CITY_OVERRIDE_KEY);
    }
  } catch {
    // 忽略存储异常
  }
};

export const getIpLocation = async (): Promise<IpLocation> => {
  return request<IpLocation>('/api/weather/ip-location', {
    method: 'GET',
    auth: false,
  });
};

const normalizeCityName = (name: string) => name.trim().replace(/[市区县省]$/g, '');

const isSameCity = (
  browserLocation: { province: string; city: string },
  ipLocation: IpLocation
): boolean => {
  const browserCity = normalizeCityName(browserLocation.city || browserLocation.province || '');
  const ipCity = normalizeCityName(ipLocation.city || ipLocation.province || '');
  if (!browserCity || !ipCity) return true;
  return browserCity === ipCity ||
    browserCity.startsWith(ipCity) ||
    ipCity.startsWith(browserCity);
};

export const getCurrentLocation = (): Promise<LocationData> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('浏览器不支持地理位置功能'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        let errorMessage = '获取位置失败';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = '用户拒绝了位置请求';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = '位置信息不可用';
            break;
          case error.TIMEOUT:
            errorMessage = '获取位置超时';
            break;
        }
        reject(new Error(errorMessage));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  });
};

export const getWeather = async (options?: {
  lat?: number;
  lon?: number;
  city?: string;
}): Promise<WeatherData> => {
  const params = new URLSearchParams();
  if (options?.lat) params.append('lat', options.lat.toString());
  if (options?.lon) params.append('lon', options.lon.toString());
  if (options?.city) params.append('city', options.city);

  const data = await request<WeatherData>(
    `/api/weather?${params.toString()}`,
    {
      method: 'GET',
      auth: false,
    }
  );

  return data;
};

export const getWeatherWithLocation = async (): Promise<WeatherData> => {
  const override = getCityOverride();
  if (override) {
    return await getWeather({ city: override });
  }

  const [locationResult, ipResult] = await Promise.allSettled([
    getCurrentLocation(),
    getIpLocation()
  ]);

  if (locationResult.status === 'fulfilled') {
    const { latitude, longitude } = locationResult.value;
    const browserData = await getWeather({ lat: latitude, lon: longitude });

    if (
      ipResult.status === 'fulfilled' &&
      ipResult.value.city &&
      !isSameCity(browserData.location, ipResult.value)
    ) {
      console.warn(
        `[Weather] 浏览器定位(${browserData.location.city})与IP定位(${ipResult.value.city})不一致，改用IP定位`
      );
      try {
        return await getWeather({ city: ipResult.value.city });
      } catch {
        return browserData;
      }
    }

    return browserData;
  }

  console.warn('获取浏览器位置失败，尝试IP定位:', locationResult.reason);
  if (ipResult.status === 'fulfilled' && ipResult.value.city) {
    return await getWeather({ city: ipResult.value.city });
  }

  return await getWeather();
};

export interface WeatherForecastItem {
  date: string;
  weekday: string;
  dayWeather: string;
  nightWeather: string;
  highTemperature: number;
  lowTemperature: number;
  dayWind: string;
  nightWind: string;
  dayPower: string;
  nightPower: string;
}

export const getWeatherForecast = async (options?: {
  city?: string;
  lat?: number;
  lon?: number;
}): Promise<WeatherForecastItem[]> => {
  const params = new URLSearchParams();
  if (options?.city) params.append('city', options.city);
  if (options?.lat) params.append('lat', options.lat.toString());
  if (options?.lon) params.append('lon', options.lon.toString());

  const data = await request<WeatherForecastItem[]>(
    `/api/weather/forecast?${params.toString()}`,
    {
      method: 'GET',
      auth: false,
    }
  );

  return data;
};