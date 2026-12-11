<template>
  <component
    :is="to ? 'a' : 'button'"
    :href="to"
    :target="external ? '_blank' : undefined"
    :rel="external ? 'noreferrer' : undefined"
    :type="to ? undefined : 'button'"
    class="btn relative flex w-fit shrink-0 items-center justify-center overflow-hidden bg-[#0D0D0D]"
    style="height: 4rem; padding-inline: 1.5rem; gap: 5rem;"
  >
    <span class="paper-mono font-normal uppercase text-[#FAF8F5]" style="font-size: 1.2rem; line-height: 1; letter-spacing: -0.02em;">
      {{ label }}
    </span>

    <span class="glyph paper-mono flex shrink-0 items-center justify-center font-normal uppercase text-[#0D0D0D]" style="width: 1.5rem; height: 1.5rem; font-size: 1.2rem; line-height: 1;">
      +
    </span>

    <span class="face absolute inset-0 bg-[#FAF8F5]" aria-hidden="true">
      <span class="rider absolute inset-0 flex items-center justify-center text-[#0D0D0D]" style="padding-inline: 1.5rem; gap: 5rem;">
        <span class="paper-mono font-normal uppercase" style="font-size: 1.2rem; line-height: 1; letter-spacing: -0.02em;">
          {{ label }}
        </span>
        <span class="glyph paper-mono flex shrink-0 items-center justify-center font-normal uppercase" style="width: 1.5rem; height: 1.5rem; font-size: 1.2rem; line-height: 1;">
          +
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
}>();
</script>

<style scoped>
.btn {
  --open: 0;
  --inset-x: 1.5rem;
  --inset-y: 1.25rem;
  --over: 0.3rem;
  --nudge: 0.47rem;
  --pivot: calc((1 - var(--open)) * (100% - 2.25rem) + var(--open) * 50%);
  transition: --open 700ms cubic-bezier(0.16, 1, 0.3, 1);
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
