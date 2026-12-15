import { createRouter, createWebHashHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";

const Home = () => import("@/views/Home.vue");
const LoginRegister = () => import("@/views/LoginRegister.vue");
const LoadingPage = () => import("@/views/LoadingPage.vue");
const PersonalInfo = () => import("@/views/PersonalInfo.vue");
const AccountManage = () => import("@/views/AccountManage.vue");
const NavigationManage = () => import("@/views/NavigationManage.vue");
const PermissionManage = () => import("@/views/PermissionManage.vue");
const Lab = () => import("@/views/Lab.vue");
const Settings = () => import("@/views/Settings.vue");

import { useUserStore } from "@/composables/useUserStore";

const routes: Array<RouteRecordRaw> = [
  {
    path: "/",
    redirect: "/home",
  },
  {
    path: "/home",
    name: "Home",
    component: Home,
    children: [
      {
        path: "dashboard",
        name: "HomeDashboard",
        component: () => import("@/views/Dashboard.vue"),
      },
      {
        path: "chat-room",
        name: "HomeChatRoom",
        component: () => import("@/views/ChatRoom.vue"),
      },
      {
        path: "toolbox",
        name: "HomeToolbox",
        component: () => import("@/views/Toolbox.vue"),
      },
      {
        path: "toolbox/file-editor",
        name: "HomeFileEditor",
        component: () => import("@/views/tools/FileEditor.vue"),
      },
      {
        path: ":routePath(.*)*",
        name: "HomeChild",
        component: () => import("@/views/Dashboard.vue"),
      },
    ],
  },
  {
    path: "/login",
    name: "LoginRegister",
    component: LoginRegister,
  },
  {
    path: "/loading",
    name: "LoadingPage",
    component: LoadingPage,
  },
  {
    path: "/personal-info",
    name: "PersonalInfo",
    component: PersonalInfo,
  },
  {
    path: "/account-manage",
    name: "AccountManage",
    component: AccountManage,
    meta: { requiredRoles: ['admin', 'developer'], requiredPermission: 'ACCOUNT_MANAGE' }
  },
  {
    path: "/navigation-manage",
    name: "NavigationManage",
    component: NavigationManage,
    meta: { requiredRoles: ['admin', 'developer'], requiredPermission: 'NAV_MANAGE' }
  },
  {
    path: "/permission-manage",
    name: "PermissionManage",
    component: PermissionManage,
    meta: { requiredRoles: ['developer'] }
  },
  {
    path: "/lab",
    name: "Lab",
    component: Lab,
  },
  {
    path: "/settings",
    name: "Settings",
    component: Settings,
  },
];

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const token = localStorage.getItem("token");
  const publicRoutes = ["/login", "/loading"];

  if (!token && !publicRoutes.includes(to.path)) {
    next("/login");
    return;
  }

  if (token && to.path === "/login") {
    next("/");
    return;
  }

  if (token && !publicRoutes.includes(to.path)) {
    try {
      const { initUserInfo, isInitialized, currentRole, hasPermission } =
        useUserStore();

      if (!isInitialized.value) {
        await initUserInfo();
      }

      const userRole = currentRole.value;

      if (to.meta.requiredRoles && userRole) {
        const requiredRoles = to.meta.requiredRoles as string[];

        if (userRole === "developer") {
          return next();
        }

        if (requiredRoles.includes(userRole)) {
          return next();
        }

        if (to.meta.requiredPermission) {
          const requiredPermission = to.meta.requiredPermission as string;
          if (hasPermission(requiredPermission)) {
            return next();
          }
        }

        next("/");
        return;
      }
    } catch (error) {
      localStorage.removeItem("token");
      next("/login");
      return;
    }
  }

  next();
});

export default router;