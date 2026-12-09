<template>
  <div class="relative h-full w-full overflow-hidden">
    <div
      v-if="webglAvailable"
      ref="canvasContainer"
      :class="
        isInspecting
          ? 'h-full w-full cursor-pointer'
          : 'h-full w-full cursor-grab active:cursor-grabbing'
      "
      role="region"
      :aria-label="t('coverflow.title')"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @wheel.prevent="onWheel"
    />

    <!-- Graceful fallback when WebGL is unavailable -->
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-5 px-6 text-center"
    >
      <div
        class="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-300"
      >
        <AlertTriangle class="h-8 w-8" />
      </div>
      <div class="max-w-md space-y-2">
        <h2 class="text-xl font-semibold text-white">
          {{ t("coverflow.fallback.webgl_unavailable_title") }}
        </h2>
        <p class="text-sm text-zinc-400">
          {{ t("coverflow.fallback.webgl_unavailable_description") }}
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200"
        @click="emit('returnToAlbums')"
      >
        <ArrowLeft class="h-4 w-4" />
        {{ t("coverflow.fallback.return_to_albums") }}
      </button>
    </div>

    <!-- Subtle banner during temporary WebGL context loss -->
    <div
      v-if="webglAvailable && contextLost"
      class="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-4"
    >
      <div
        class="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-zinc-950/85 px-4 py-2 text-xs text-amber-200 backdrop-blur-xl"
      >
        <AlertTriangle class="h-3.5 w-3.5" />
        {{ t("coverflow.fallback.context_lost") }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { AlertTriangle, ArrowLeft } from "@lucide/vue";

const CLICK_DRAG_THRESHOLD_PX = 7;

const props = defineProps<{
  webglAvailable: boolean;
  contextLost: boolean;
  isInspecting?: boolean;
  mountScene: (el: HTMLElement) => void;
  unmountScene: () => void;
  pickCoverIndex: (clientX: number, clientY: number) => number | null;
}>();

const emit = defineEmits<{
  startDrag: [];
  updateDrag: [deltaPx: number, dtSeconds: number];
  endDrag: [];
  wheel: [deltaX: number, deltaY: number];
  coverClicked: [index: number];
  backgroundClicked: [];
  returnToAlbums: [];
}>();

const { t } = useI18n();
const canvasContainer = ref<HTMLElement | null>(null);

let activePointerId: number | null = null;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastTime = 0;
let movedBeyondClick = false;
let dragStarted = false;

onMounted(() => {
  if (canvasContainer.value) {
    props.mountScene(canvasContainer.value);
  }
});

onBeforeUnmount(() => {
  props.unmountScene();
});

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  activePointerId = event.pointerId;
  startX = event.clientX;
  startY = event.clientY;
  lastX = event.clientX;
  lastTime = performance.now();
  movedBeyondClick = false;
  dragStarted = false;
  (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);

  // While the tracklist panel is open, defer drag initiation until the user actually drags
  // so a simple click on the cover area closes the tracklist cleanly instead of reopening it.
  if (!props.isInspecting) {
    dragStarted = true;
    emit("startDrag");
  }
}

function onPointerMove(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  const now = performance.now();
  const dx = event.clientX - lastX;
  const dtSeconds = Math.max(0.001, (now - lastTime) / 1000);

  if (
    !movedBeyondClick &&
    Math.hypot(event.clientX - startX, event.clientY - startY) > CLICK_DRAG_THRESHOLD_PX
  ) {
    movedBeyondClick = true;
    if (!dragStarted) {
      dragStarted = true;
      emit("startDrag");
    }
  }

  lastX = event.clientX;
  lastTime = now;

  if (dragStarted) {
    emit("updateDrag", dx, dtSeconds);
  }
}

function finishPointer(event: PointerEvent, allowClick: boolean): void {
  if (activePointerId !== event.pointerId) return;
  activePointerId = null;

  if (dragStarted) {
    dragStarted = false;
    emit("endDrag");
  }

  if (allowClick && !movedBeyondClick) {
    if (props.isInspecting) {
      emit("backgroundClicked");
      return;
    }

    const picked = props.pickCoverIndex(event.clientX, event.clientY);
    if (picked !== null) {
      emit("coverClicked", picked);
    } else {
      emit("backgroundClicked");
    }
  }
}

function onPointerUp(event: PointerEvent): void {
  finishPointer(event, true);
}

function onPointerCancel(event: PointerEvent): void {
  finishPointer(event, false);
}

function onWheel(event: WheelEvent): void {
  emit("wheel", event.deltaX, event.deltaY);
}
</script>
