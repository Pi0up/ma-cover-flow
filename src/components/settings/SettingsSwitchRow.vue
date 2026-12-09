<template>
  <div
    :class="
      cn(
        'flex items-center justify-between gap-4 py-3.5',
        disabled && 'pointer-events-none opacity-45',
      )
    "
  >
    <div class="min-w-0 pr-2">
      <p class="text-sm font-medium text-zinc-100">{{ label }}</p>
      <p v-if="description" class="mt-0.5 text-xs text-zinc-400">{{ description }}</p>
    </div>

    <button
      type="button"
      role="switch"
      :aria-checked="modelValue"
      :aria-label="label"
      :disabled="disabled"
      :class="
        cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400',
          modelValue
            ? 'border-sky-400/60 bg-sky-500'
            : 'border-white/15 bg-white/10 hover:bg-white/15',
        )
      "
      @click="emit('update:modelValue', !modelValue)"
    >
      <span
        :class="
          cn(
            'pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200',
            modelValue ? 'translate-x-5.5' : 'translate-x-0.5',
          )
        "
      />
    </button>
  </div>
</template>

<script setup lang="ts">
import { cn } from "@/lib/utils";

defineProps<{
  modelValue: boolean;
  label: string;
  description?: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();
</script>
