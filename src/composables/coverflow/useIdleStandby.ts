import { getCurrentInstance, onBeforeUnmount, ref, watch, type Ref } from "vue";

export const DEFAULT_STANDBY_DELAY_MS = 15000;

export interface IdleStandbyOptions {
  /** When true (e.g. tracklist open or search active), standby stays paused and never activates. */
  blocked: Ref<boolean>;
  /** Inactivity timeout before entering standby mode (ms). */
  delayMs?: number;
  /** Optional callback triggered right as standby activates (e.g. focus playing album). */
  onEnterStandby?: () => void;
}

export function useIdleStandby(options: IdleStandbyOptions) {
  const delayMs = options.delayMs ?? DEFAULT_STANDBY_DELAY_MS;
  const isStandby = ref(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function schedule(): void {
    clearTimer();
    if (options.blocked.value) {
      isStandby.value = false;
      return;
    }
    timer = setTimeout(() => {
      if (options.blocked.value) return;
      isStandby.value = true;
      options.onEnterStandby?.();
    }, delayMs);
  }

  function notifyActivity(): void {
    if (isStandby.value) {
      isStandby.value = false;
    }
    schedule();
  }

  function enterStandbyNow(): void {
    if (options.blocked.value) return;
    clearTimer();
    isStandby.value = true;
    options.onEnterStandby?.();
  }

  watch(
    () => options.blocked.value,
    (isBlocked) => {
      if (isBlocked) {
        clearTimer();
        isStandby.value = false;
      } else {
        schedule();
      }
    },
  );

  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      clearTimer();
    });
  }

  return {
    isStandby,
    notifyActivity,
    enterStandbyNow,
    start: schedule,
    stop: clearTimer,
  };
}
