<template>
  <div class="relative h-full w-full overflow-hidden bg-[#050608] text-zinc-100">
    <RouterView />
    <Toaster
      position="top-center"
      :offset="72"
      theme="dark"
      :toast-options="{
        class: 'border border-white/15 bg-zinc-950/90 text-zinc-100 backdrop-blur-xl shadow-2xl',
      }"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { RouterView } from "vue-router";
import { Toaster } from "vue-sonner";
import "vue-sonner/style.css";
import { updateViewportLayout } from "@/plugins/store";

onMounted(() => {
  updateViewportLayout();
  window.addEventListener("resize", updateViewportLayout, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", updateViewportLayout);
});
</script>
