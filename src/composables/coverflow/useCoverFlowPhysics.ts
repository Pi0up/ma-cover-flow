import { computed, ref, type Ref } from "vue";

export interface CoverFlowPhysicsOptions {
  itemCount: Ref<number>;
  reducedMotion: Ref<boolean>;
  onUserActivity?: () => void;
}

const FRICTION_PER_SECOND = 6.2;
const SNAP_STIFFNESS = 14;
const MIN_SNAP_VELOCITY = 0.08;
const MAX_VELOCITY = 28;
const WHEEL_SENSITIVITY = 0.0032;
const DRAG_SENSITIVITY_PX = 210;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function useCoverFlowPhysics(options: CoverFlowPhysicsOptions) {
  const scrollPosition = ref(0);
  const targetPosition = ref<number | null>(null);
  const velocity = ref(0);
  const isDragging = ref(false);

  const maxIndex = computed(() => Math.max(0, options.itemCount.value - 1));
  const activeIndex = computed(() => clamp(Math.round(scrollPosition.value), 0, maxIndex.value));

  function clampScroll(value: number): number {
    return clamp(value, 0, maxIndex.value);
  }

  function scrollToIndex(index: number, immediate = false): void {
    const clamped = clampScroll(index);
    velocity.value = 0;
    if (immediate || options.reducedMotion.value) {
      scrollPosition.value = clamped;
      targetPosition.value = null;
    } else {
      targetPosition.value = clamped;
    }
  }

  function stepBy(delta: number): void {
    options.onUserActivity?.();
    const base = targetPosition.value ?? activeIndex.value;
    scrollToIndex(base + delta);
  }

  function scrubTo(normalized: number): void {
    options.onUserActivity?.();
    const clampedNorm = clamp(normalized, 0, 1);
    const pos = clampedNorm * maxIndex.value;
    velocity.value = 0;
    targetPosition.value = null;
    scrollPosition.value = pos;
  }

  function snapToNearest(): void {
    targetPosition.value = clampScroll(Math.round(scrollPosition.value));
    velocity.value = 0;
  }

  function startDrag(): void {
    options.onUserActivity?.();
    isDragging.value = true;
    targetPosition.value = null;
    velocity.value = 0;
  }

  function updateDrag(deltaPx: number, dtSeconds: number): void {
    if (!isDragging.value) return;
    const deltaIndex = -deltaPx / DRAG_SENSITIVITY_PX;
    scrollPosition.value = clampScroll(scrollPosition.value + deltaIndex);
    if (dtSeconds > 0.001) {
      const instantVelocity = clamp(deltaIndex / dtSeconds, -MAX_VELOCITY, MAX_VELOCITY);
      velocity.value = velocity.value * 0.45 + instantVelocity * 0.55;
    }
  }

  function endDrag(): void {
    if (!isDragging.value) return;
    isDragging.value = false;
    if (options.reducedMotion.value || Math.abs(velocity.value) < 0.35) {
      snapToNearest();
    }
  }

  function handleWheel(deltaX: number, deltaY: number): void {
    options.onUserActivity?.();
    const dominant = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (Math.abs(dominant) < 0.5) return;

    if (options.reducedMotion.value) {
      stepBy(dominant > 0 ? 1 : -1);
      return;
    }

    targetPosition.value = null;
    const impulse = clamp(dominant * WHEEL_SENSITIVITY, -2.5, 2.5);
    scrollPosition.value = clampScroll(scrollPosition.value + impulse);
    velocity.value = clamp(velocity.value + impulse * 6.5, -MAX_VELOCITY, MAX_VELOCITY);
  }

  /**
   * Advances inertial physics by `dtSeconds`. Returns true when visual state changed.
   */
  function step(dtSeconds: number): boolean {
    const dt = Math.min(dtSeconds, 0.05);
    if (maxIndex.value === 0 && scrollPosition.value !== 0) {
      scrollPosition.value = 0;
      velocity.value = 0;
      targetPosition.value = null;
      return true;
    }

    if (isDragging.value) {
      return true;
    }

    const prev = scrollPosition.value;

    if (targetPosition.value !== null) {
      const target = clampScroll(targetPosition.value);
      const diff = target - scrollPosition.value;
      if (Math.abs(diff) < 0.0015 || options.reducedMotion.value) {
        scrollPosition.value = target;
        targetPosition.value = null;
      } else {
        scrollPosition.value += diff * (1 - Math.exp(-SNAP_STIFFNESS * dt));
      }
      return Math.abs(scrollPosition.value - prev) > 0.0001;
    }

    if (Math.abs(velocity.value) > MIN_SNAP_VELOCITY) {
      scrollPosition.value = clampScroll(scrollPosition.value + velocity.value * dt);
      velocity.value *= Math.exp(-FRICTION_PER_SECOND * dt);

      // Hit boundary -> dampen cleanly
      if (scrollPosition.value <= 0 || scrollPosition.value >= maxIndex.value) {
        velocity.value *= 0.25;
      }

      if (Math.abs(velocity.value) <= MIN_SNAP_VELOCITY) {
        velocity.value = 0;
        targetPosition.value = clampScroll(Math.round(scrollPosition.value));
      }
      return Math.abs(scrollPosition.value - prev) > 0.0001;
    }

    // Gentle magnetic snap if resting between integers
    const nearest = clampScroll(Math.round(scrollPosition.value));
    if (Math.abs(scrollPosition.value - nearest) > 0.0015) {
      targetPosition.value = nearest;
      return true;
    }

    return false;
  }

  return {
    scrollPosition,
    activeIndex,
    isDragging,
    scrollToIndex,
    stepBy,
    scrubTo,
    snapToNearest,
    startDrag,
    updateDrag,
    endDrag,
    handleWheel,
    step,
  };
}
