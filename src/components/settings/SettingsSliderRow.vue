<template>
  <div :class="cn('py-3.5', disabled && 'pointer-events-none opacity-45')">
    <div class="flex items-baseline justify-between gap-3">
      <label :for="inputId" class="text-sm font-medium text-zinc-100">
        {{ label }}
      </label>
      <span
        class="rounded-full border border-white/12 bg-white/6 px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-200"
      >
        {{ formattedValue }}
      </span>
    </div>
    <p v-if="description" class="mt-0.5 text-xs text-zinc-400">{{ description }}</p>

    <input
      :id="inputId"
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      :disabled="disabled"
      class="mt-3 h-1.5 w-full cursor-pointer accent-sky-400"
      @input="emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { cn } from "@/lib/utils";

const props = withDefaults(
  defineProps<{
    modelValue: number;
    label: string;
    description?: string;
    min: number;
    max: number;
    step?: number;
    unit?: string;
    disabled?: boolean;
  }>(),
  {
    step: 1,
    unit: "",
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: number];
}>();

const inputId = useId();
const formattedValue = computed(() =>
  props.unit ? `${props.modelValue}${props.unit}` : String(props.modelValue),
);
</script>
