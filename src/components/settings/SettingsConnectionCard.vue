<template>
  <section class="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-sky-400"
        >
          <Server class="h-4 w-4" />
        </div>
        <div>
          <h2 class="text-base font-semibold text-white">
            {{ t("settings.sections.connection.title") }}
          </h2>
          <p class="text-xs text-zinc-400">
            {{ t("settings.sections.connection.subtitle") }}
          </p>
        </div>
      </div>

      <span
        class="inline-flex items-center gap-2 rounded-full border border-white/12 bg-zinc-950/70 px-3 py-1 text-xs text-zinc-300"
      >
        <span
          :class="
            cn('h-2 w-2 rounded-full', store.mode === 'connected' ? 'bg-emerald-400' : 'bg-sky-400')
          "
        />
        {{
          store.mode === "connected"
            ? t("albums.connected_to", { url: store.serverUrl })
            : t("albums.demo_mode")
        }}
      </span>
    </div>

    <form class="mt-5 space-y-4" @submit.prevent="handleConnect">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label class="space-y-1.5">
          <span class="block text-xs font-medium text-zinc-300">
            {{ t("albums.server_url_label") }}
          </span>
          <input
            v-model="serverUrlInput"
            type="url"
            required
            class="h-10 w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-sky-400"
            :placeholder="t('albums.server_url_placeholder')"
          />
        </label>

        <label class="space-y-1.5">
          <span class="block text-xs font-medium text-zinc-300">
            {{ t("albums.token_label") }}
          </span>
          <input
            v-model="tokenInput"
            type="password"
            class="h-10 w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-sky-400"
            :placeholder="t('albums.token_placeholder')"
          />
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="submit"
          :disabled="isConnecting"
          class="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
        >
          {{ isConnecting ? t("albums.connecting") : t("albums.connect_action") }}
        </button>

        <button
          type="button"
          class="inline-flex h-10 items-center rounded-full border border-white/15 bg-white/6 px-4 text-xs font-medium text-zinc-200 transition hover:bg-white/14"
          @click="switchToDemo"
        >
          {{ t("albums.use_demo") }}
        </button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { Server } from "@lucide/vue";
import { cn } from "@/lib/utils";
import { api } from "@/plugins/api";
import { store } from "@/plugins/store";

const { t } = useI18n();

const serverUrlInput = ref(api.getSavedServerUrl() || "http://localhost:8095");
const tokenInput = ref(api.getSavedToken());
const isConnecting = ref(false);

async function handleConnect(): Promise<void> {
  isConnecting.value = true;
  try {
    await api.connect(serverUrlInput.value, tokenInput.value.trim() || undefined);
    toast.success(t("coverflow.toasts.connected"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.connection_failed", { error: message }));
  } finally {
    isConnecting.value = false;
  }
}

async function switchToDemo(): Promise<void> {
  await api.enableDemoMode();
  toast.success(t("settings.toasts.demo_enabled"));
}
</script>
