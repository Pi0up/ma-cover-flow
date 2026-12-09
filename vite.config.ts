import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

const devMaUrl = process.env.VITE_MA_URL?.trim().replace(/\/+$/, "");

export default defineConfig({
  // Relative base ensures assets resolve cleanly under `/` and Home Assistant Ingress sub-paths
  base: "./",
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@plugins": fileURLToPath(new URL("./src/plugins", import.meta.url)),
      "@components": fileURLToPath(new URL("./src/components", import.meta.url)),
      "@views": fileURLToPath(new URL("./src/views", import.meta.url)),
    },
  },
  server: {
    port: 3000,
    host: true,
    proxy: devMaUrl
      ? {
          "/ws": {
            target: devMaUrl,
            ws: true,
            changeOrigin: true,
          },
          "/imageproxy": {
            target: devMaUrl,
            changeOrigin: true,
          },
          "/api": {
            target: devMaUrl,
            changeOrigin: true,
          },
        }
      : undefined,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules/three")) {
            return "vendor-three";
          }
          return undefined;
        },
      },
    },
  },
});
