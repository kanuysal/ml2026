<template>
  <component
    :is="to ? 'a' : 'button'"
    :href="to"
    :target="external ? '_blank' : undefined"
    :rel="external ? 'noreferrer' : undefined"
    :type="to ? undefined : 'button'"
    class="btn relative flex shrink-0 items-center justify-between overflow-hidden"
    :class="[
      variant === 'light' ? 'btn--light bg-[#FAF8F5] text-[#0D0D0D]' : 'bg-[#0D0D0D] text-[#FAF8F5]',
      compact ? 'w-fit' : 'w-fit',
    ]"
    :style="{
      height: '4rem',
      paddingInline: compact ? '1.35rem' : '1.5rem',
      gap: compact ? '1.4rem' : '4.2rem',
    }"
  >
    <span
      class="paper-mono font-normal uppercase"
      :class="variant === 'light' ? 'text-[#0D0D0D]' : 'text-[#FAF8F5]'"
      style="font-size: 1.15rem; line-height: 1; letter-spacing: 0.1em; white-space: nowrap;"
    >
      {{ label }}
    </span>

    <span
      class="glyph paper-mono flex shrink-0 items-center justify-center font-normal uppercase"
      :class="variant === 'light' ? 'text-[#FAF8F5]' : 'text-[#0D0D0D]'"
      style="width: 1.5rem; height: 1.5rem; font-size: 1.2rem; line-height: 1;"
    >
      {{ glyph || '+' }}
    </span>

    <span
      class="face pointer-events-none absolute inset-0"
      :class="variant === 'light' ? 'bg-[#0D0D0D]' : 'bg-[#FAF8F5]'"
      aria-hidden="true"
    >
      <span
        class="rider absolute inset-0 flex items-center justify-between"
        :class="variant === 'light' ? 'text-[#FAF8F5]' : 'text-[#0D0D0D]'"
        :style="{
          paddingInline: compact ? '1.35rem' : '1.5rem',
          gap: compact ? '1.4rem' : '4.2rem',
        }"
      >
        <span class="paper-mono font-normal uppercase" style="font-size: 1.15rem; line-height: 1; letter-spacing: 0.1em; white-space: nowrap;">
          {{ label }}
        </span>
        <span class="glyph paper-mono flex shrink-0 items-center justify-center font-normal uppercase" style="width: 1.5rem; height: 1.5rem; font-size: 1.2rem; line-height: 1;">
          {{ glyph || '+' }}
        </span>
      </span>
    </span>

    <span class="pointer-events-none absolute inset-0 border border-[#0D0D0D]" />
  </component>
</template>

<script setup lang="ts">
defineProps<{
  label: string;
  to?: string;
  external?: boolean;
  variant?: 'dark' | 'light';
  glyph?: string;
  compact?: boolean;
}>();
</script>

<style scoped>
.btn {
  --open: 0;
  --inset-x: 1.35rem;
  --inset-y: 1.25rem;
  --over: 0.3rem;
  --nudge: 0.45rem;
  --pivot: calc((1 - var(--open)) * (100% - 2.1rem) + var(--open) * 50%);
  transition: --open 680ms cubic-bezier(0.16, 1, 0.3, 1);
  cursor: pointer;
}

.btn:hover,
.btn:focus-visible {
  --open: 1;
}

.face {
  clip-path: inset(
    calc((1 - var(--open)) * var(--inset-y) - var(--open) * var(--over))
    calc((1 - var(--open)) * var(--inset-x) - var(--open) * var(--over))
    calc((1 - var(--open)) * var(--inset-y) - var(--open) * var(--over))
    calc((1 - var(--open)) * (100% - var(--inset-x) * 2) - var(--open) * var(--over))
  );
  transform: rotate(calc(var(--open) * 180deg));
  transform-origin: var(--pivot) 50%;
}

.rider {
  transform: rotate(calc(var(--open) * -180deg));
  transform-origin: var(--pivot) 50%;
}

.glyph {
  transform: translateX(calc(var(--open) * var(--nudge)));
}
</style>
