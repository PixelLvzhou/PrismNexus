<template>
  <div class="home-container">
    <DynamicParticleBackground />
    
    <nav class="navbar-wrapper">
      <Navbar :nav-items="navbarItems" />
      <NavbarRight />
    </nav>
    
    <div class="main-content" :class="{ 'is-chat-page': isChatPage }">
      <router-view></router-view>
    </div>
    
    <!-- Tab 键侧面板 -->
    <TabSidePanel v-model="showPanel" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import Navbar from '@/components/Navbar.vue';
import NavbarRight from '@/components/NavbarRight.vue';
import DynamicParticleBackground from '@/components/DynamicParticleBackground.vue';
import TabSidePanel from '@/components/TabSidePanel.vue';
import { getNavigationMenu } from '@/api/navigation';

const router = useRouter();
const route = useRoute();

interface MenuItem {
  menu_id: number;
  navigation_id: number;
  sort_order: number;
  id: number;
  name: string;
  route: string;
  permission: string[];
  status: number;
}

const showPanel = ref(false);
const navigationMenu = ref<MenuItem[]>([]);

/** 聊天页需要自行控制四边统一留白，单独标记 */
const isChatPage = computed(() => route.name === 'HomeChatRoom');

const navbarItems = computed(() => {
  return navigationMenu.value
    .filter(item => item.status === 1)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(item => {
      const routePath = item.route.replace(/^\//, '');
      return {
        key: `nav-${item.navigation_id}`,
        label: item.name,
        route: routePath ? `/home/${routePath}` : '/home'
      };
    });
});

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Tab') {
    event.preventDefault();
    showPanel.value = !showPanel.value;
  }
  
  if (event.key === 'Escape' && showPanel.value) {
    showPanel.value = false;
  }
};

const fetchNavigationMenuData = async () => {
  try {
    const data = await getNavigationMenu();
    navigationMenu.value = data.menu || [];
    
    const enabledMenus = navigationMenu.value
      .filter(item => item.status === 1)
      .sort((a, b) => a.sort_order - b.sort_order);
    
    if (enabledMenus.length > 0 && route.path === '/home') {
      const firstMenuRoute = enabledMenus[0].route.replace(/^\//, '');
      router.push(`/home/${firstMenuRoute || 'dashboard'}`);
    }
  } catch (err) {
    console.error('获取导航菜单失败:', err);
    navigationMenu.value = [];
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
  fetchNavigationMenuData();
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<style scoped>
.home-container {
  height: 100vh;
  width: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 18px;
}

.navbar-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 40px;
  margin: 15px 0;
  z-index: 1000;
  flex-shrink: 0;
}

.main-content {
  display: flex;
  flex-direction: column;
  gap: 15px;
  padding: 0 40px;
  width: 100%;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
  z-index: 1;
}

/* 聊天页自带四边等距留白：取消通用左右内边距，并抵扣导航栏 15px 下间距 */
.main-content.is-chat-page {
  padding: 0;
  margin-top: -15px;
}

@media (max-width: 1024px) {
  .navbar-wrapper {
    padding: 0 20px;
  }
  
  .main-content {
    padding: 0 20px;
  }
}

@media (max-width: 768px) {
  .navbar-wrapper {
    padding: 0 20px;
  }
}

@media (max-width: 480px) {
  .navbar-wrapper {
    padding: 0 15px;
  }
  
  .main-content {
    padding: 0 15px;
  }
}
</style>