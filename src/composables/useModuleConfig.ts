import { ref, watch } from 'vue';

export interface ModuleConfig {
  enabled: boolean;
}

export interface DashboardModules {
  timeDate: ModuleConfig;
}

const savedConfig = localStorage.getItem('prism-nexus-dashboard-modules');
const defaultConfig: DashboardModules = {
  timeDate: { enabled: true },
};

const modulesConfig = ref<DashboardModules>(
  savedConfig ? JSON.parse(savedConfig) : defaultConfig
);

watch(
  modulesConfig,
  (newConfig) => {
    localStorage.setItem('prism-nexus-dashboard-modules', JSON.stringify(newConfig));
  },
  { deep: true }
);

export function useModuleConfig() {
  const toggleModule = (moduleName: keyof DashboardModules) => {
    modulesConfig.value[moduleName].enabled = !modulesConfig.value[moduleName].enabled;
  };

  const setModuleEnabled = (moduleName: keyof DashboardModules, enabled: boolean) => {
    modulesConfig.value[moduleName].enabled = enabled;
  };

  const resetConfig = () => {
    modulesConfig.value = { ...defaultConfig };
  };

  return {
    modulesConfig,
    toggleModule,
    setModuleEnabled,
    resetConfig,
  };
}