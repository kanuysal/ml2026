<template>
  <a :href="href" class="group card flex flex-col text-inherit no-underline" style="gap: 1rem;">
    <div
      ref="media"
      class="relative overflow-hidden transition-[--gl-hover] duration-350 ease-out group-hover:[--gl-hover:1]"
      :class="tall ? 'aspect-[3/4]' : 'aspect-[4/5]'"
    >
      <gl-media :src="src" material="lens" position="50% 15%" :alt="title" />

      <span
        v-if="hasRunway"
        class="paper-mono absolute top-3 right-3 z-10 bg-[#C5A880] text-[#0D0D0D] uppercase"
        style="padding: 0.4rem 0.8rem; font-size: 1rem; letter-spacing: 0.14em;"
      >
        ▶ {{ runwayLabel }}
      </span>

      <div class="rise absolute inset-x-0 bottom-0" style="padding: 1.5rem;">
        <div class="relative flex items-center justify-between" style="gap: 1.5rem; padding: 1rem 1rem 1rem 1.5rem;">
          <div class="plate absolute bg-[#FAF8F5]" />
          <span class="shift-in relative font-medium text-[#0D0D0D]" style="font-size: 1.6rem; line-height: 1.2;">
            {{ title }}
          </span>
          <span
            class="shift-out relative flex shrink-0 items-center justify-center bg-[#0D0D0D] font-medium text-[#FAF8F5]"
            style="width: 2rem; height: 2rem; font-size: 1.6rem;"
          >
            +
          </span>
        </div>
      </div>
    </div>

    <div class="overflow-hidden">
      <div class="fall flex items-center justify-between" style="gap: 1.5rem;">
        <span class="shift-in font-medium text-[#FAF8F5]" style="font-size: 1.6rem; line-height: 1.2;">
          {{ title }} <span class="paper-mono opacity-55" style="font-size: 1.1rem; margin-left: 0.6rem;">{{ code }}</span>
        </span>
        <span
          class="shift-out flex shrink-0 items-center justify-center bg-[#FAF8F5] font-medium text-[#0D0D0D]"
          style="width: 2rem; height: 2rem; font-size: 1.6rem;"
        >
          +
        </span>
      </div>
    </div>
  </a>
</template>

<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
  src: string;
  title: string;
  code: string;
  href: string;
  tall?: boolean;
  hasRunway?: boolean;
  runwayLabel: string;
}>();

const media = ref<HTMLElement | null>(null);
defineExpose({ media });
</script>

<style scoped>
.card {
  --open: 0;
  --travel: 5.5rem;
  --gutter: 1.5rem;
  --pad: 1rem;
  --shift-in: 3rem;
  --shift-out: 2.5rem;
  transition: --open 700ms cubic-bezier(0.16, 1, 0.3, 1);
}

.card:hover {
  --open: 1;
}

.rise {
  transform: translateY(calc((1 - var(--open)) * var(--travel)));
}

.fall {
  transform: translateY(calc(var(--open) * var(--travel) * -1));
}

.plate {
  left: calc((var(--open) - 1) * var(--gutter));
  right: calc((var(--open) - 1) * var(--gutter));
  top: calc((1 - var(--open)) * var(--pad));
  bottom: calc((1 - var(--open)) * var(--pad));
}

.shift-in {
  transform: translateX(calc((var(--open) - 1) * var(--shift-in)));
}

.shift-out {
  transform: translateX(calc((1 - var(--open)) * var(--shift-out)));
}

.fall .shift-in {
  transform: translateX(calc(var(--open) * var(--shift-in)));
}

.fall .shift-out {
  transform: translateX(calc(var(--open) * var(--shift-out) * -1));
}
</style>
