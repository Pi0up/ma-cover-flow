import { createRouter, createWebHashHistory, type RouteRecordRaw } from "vue-router";
import AlbumsEntryView from "@views/AlbumsEntryView.vue";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    redirect: "/flow",
  },
  {
    path: "/albums",
    name: "albums",
    component: AlbumsEntryView,
  },
  {
    path: "/flow",
    name: "coverflow",
    // Lazy-loaded so Three.js and WebGL shaders never impact the initial MA bundle
    component: () => import("@views/CoverFlowView.vue"),
  },
  {
    path: "/settings",
    name: "settings",
    component: () => import("@views/SettingsView.vue"),
  },
];

// Hash history ensures seamless compatibility with Home Assistant Ingress sub-paths
export const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
