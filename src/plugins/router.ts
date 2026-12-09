import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";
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
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
