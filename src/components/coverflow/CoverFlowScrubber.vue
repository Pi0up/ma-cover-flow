<template>
  <div
    v-if="total > 1"
    :class="
      cn(
        'pointer-events-none relative mx-auto flex w-full max-w-md flex-col items-center px-6 transition-all ease-out',
        hidden ? 'translate-y-3 opacity-0 duration-1000' : 'translate-y-0 opacity-100 duration-500',
      )
    "
  >
    <!-- Floating dynamic marker pill (A-Z / Year / Index) while scrubbing -->
    <div
      :class="
        cn(
          'pointer-events-none absolute -top-7 rounded-full border border-white/20 bg-zinc-950/90 px-3 py-0.5 text-xs font-semibold tracking-wide text-white shadow-xl backdrop-blur-xl transition-opacity duration-200',
          isScrubbing ? 'opacity-100' : 'opacity-0',
        )
      "
    >
      {{ marker }}
    </div>

    <div
      ref="trackEl"
      :class="
        cn(
          'group relative flex h-6 w-full cursor-pointer items-center touch-none select-none',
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
      <div class="h-1 w-full overflow-hidden rounded-full bg-white/14 transition group-hover:h-1.5">
        <div class="h-full rounded-full bg-white/75" :style="{ width: `${progressPercent}%` }" />
      </div>

      <div
        class="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/50 bg-white shadow-md shadow-black/60 transition-transform group-hover:scale-125"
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
