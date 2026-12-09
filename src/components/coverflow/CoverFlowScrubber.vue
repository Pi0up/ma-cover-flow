<template>
  <div
    v-if="total > 1"
    :class="
      cn(
        'pointer-events-none relative mx-auto flex w-full max-w-[260px] flex-col items-center px-4 transition-all ease-out sm:max-w-[320px]',
        hidden ? 'translate-y-3 opacity-0 duration-1000' : 'translate-y-0 opacity-100 duration-500',
      )
    "
  >
    <div
      ref="trackEl"
      :class="
        cn(
          'group relative flex h-7 w-full cursor-pointer items-center touch-none select-none',
          hidden ? 'pointer-events-none' : 'pointer-events-auto',
        )
      "
      role="slider"
      tabindex="0"
      :aria-label="t('coverflow.scrubber.aria_label')"
      :aria-valuemin="1"
      :aria-valuemax="total"
      :aria-valuenow="activeIndex + 1"
      :aria-valuetext="marker"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <!-- Floating dynamic marker pill tracking the capsule position during scrubbing -->
      <div
        :class="
          cn(
            'pointer-events-none absolute -top-7 -translate-x-1/2 rounded-full border border-white/15 bg-zinc-950/90 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-zinc-100 shadow-lg backdrop-blur-xl transition-opacity duration-200',
            isScrubbing ? 'opacity-100' : 'opacity-0',
          )
        "
        :style="{ left: `${progressPercent}%` }"
      >
        {{ marker }}
      </div>

      <!-- Whisper-thin 1px hairline track -->
      <div
        class="h-px w-full rounded-full bg-white/14 transition-colors duration-200 group-hover:bg-white/24"
      />

      <!-- Subtle precision capsule indicator (no chunky round thumb) -->
      <div
        :class="
          cn(
            'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150',
            isScrubbing
              ? 'h-1 w-8 bg-white shadow-[0_0_10px_rgba(255,255,255,0.55)]'
              : 'h-[3px] w-6 bg-white/60 group-hover:h-1 group-hover:w-7 group-hover:bg-white/90',
          )
        "
        :style="{ left: `${progressPercent}%` }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { cn } from "@/lib/utils";

const props = defineProps<{
  scrollPosition: number;
  activeIndex: number;
  total: number;
  marker: string;
  hidden: boolean;
}>();

const emit = defineEmits<{
  scrub: [normalized: number];
  scrubEnd: [];
}>();

const { t } = useI18n();
const trackEl = ref<HTMLElement | null>(null);
const isScrubbing = ref(false);
let activePointerId: number | null = null;

const progressPercent = computed(() => {
  if (props.total <= 1) return 0;
  const clamped = Math.max(0, Math.min(props.total - 1, props.scrollPosition));
  return (clamped / (props.total - 1)) * 100;
});

function updateFromClientX(clientX: number): void {
  const el = trackEl.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return;
  const normalized = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  emit("scrub", normalized);
}

function onPointerDown(event: PointerEvent): void {
  activePointerId = event.pointerId;
  isScrubbing.value = true;
  (event.currentTarget as HTMLElement | null)?.setPointerCapture(event.pointerId);
  updateFromClientX(event.clientX);
}

function onPointerMove(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  updateFromClientX(event.clientX);
}

function onPointerUp(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  activePointerId = null;
  isScrubbing.value = false;
  emit("scrubEnd");
}
</script>
