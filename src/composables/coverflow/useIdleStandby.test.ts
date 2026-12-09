import { describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { useIdleStandby } from "@/composables/coverflow/useIdleStandby";

describe("useIdleStandby", () => {
  it("enters standby smoothly after the configured inactivity delay and wakes on activity", () => {
    vi.useFakeTimers();
    const blocked = ref(false);
    const onEnterStandby = vi.fn();

    const standby = useIdleStandby({
      blocked,
      delayMs: 10000,
      onEnterStandby,
    });

    standby.start();
    expect(standby.isStandby.value).toBe(false);

    vi.advanceTimersByTime(9999);
    expect(standby.isStandby.value).toBe(false);

    vi.advanceTimersByTime(1);
    expect(standby.isStandby.value).toBe(true);
    expect(onEnterStandby).toHaveBeenCalledTimes(1);

    // Any user activity wakes from standby and resets the timer
    standby.notifyActivity();
    expect(standby.isStandby.value).toBe(false);

    vi.advanceTimersByTime(5000);
    expect(standby.isStandby.value).toBe(false);

    vi.advanceTimersByTime(5000);
    expect(standby.isStandby.value).toBe(true);
    expect(onEnterStandby).toHaveBeenCalledTimes(2);

    standby.stop();
    vi.useRealTimers();
  });

  it("never enters standby while blocked (e.g. inspecting tracklist or searching)", async () => {
    vi.useFakeTimers();
    const blocked = ref(true);
    const standby = useIdleStandby({
      blocked,
      delayMs: 5000,
    });

    standby.start();
    vi.advanceTimersByTime(15000);
    expect(standby.isStandby.value).toBe(false);

    // Unblocking resumes the idle countdown
    blocked.value = false;
    await nextTick();
    vi.advanceTimersByTime(5000);
    expect(standby.isStandby.value).toBe(true);

    // Re-blocking immediately wakes from standby
    blocked.value = true;
    await nextTick();
    expect(standby.isStandby.value).toBe(false);

    standby.stop();
    vi.useRealTimers();
  });
});
