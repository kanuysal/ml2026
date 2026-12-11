<template>
  <section class="relative flex h-svh flex-col" style="padding: 2rem;">
    <div class="relative flex flex-1 flex-col items-center justify-center md:flex-row" style="gap: 2.5rem;">
      <!-- Expanding Portal Box (FeaturedPanel grows smoothly out of this exact DOM rect) -->
      <div
        ref="band"
        class="aspect-[18/13] shrink-0 bg-[#0D0D0D] gpu:bg-transparent touch:hidden"
        style="width: clamp(12rem, 14vw, 18rem);"
      />

      <gl-text
        tag="h1"
        :reveal="false"
        :lang="locale"
        class="hero-word paper-cinzel shrink-0 font-medium"
      >
        {{ masthead }}
      </gl-text>
    </div>

    <!-- Bottom-aligned Couture Experience Line Switcher (Klasik vs Tesettür) -->
    <div class="relative z-10 mx-auto flex w-full max-w-[120rem] flex-col items-start justify-between border-t border-[rgba(13,13,13,0.12)] pt-6 md:flex-row md:items-center" style="gap: 2rem; padding-top: 2rem;">
      <p class="paper-mono uppercase text-[#0D0D0D]/70" style="font-size: 1.15rem; letter-spacing: 0.08em;">
        {{ heroSubline }}
      </p>

      <div class="flex flex-wrap items-center" style="gap: 1rem;">
        <button
          type="button"
          class="paper-mono cursor-pointer border border-[#0D0D0D] uppercase transition-colors"
          style="padding: 1rem 1.8rem; font-size: 1.15rem; letter-spacing: 0.08em;"
          :class="activeLine === 'classic' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'bg-transparent text-[#0D0D0D] hover:bg-[#F3EFEA]'"
          @click="$emit('change-line', 'classic')"
        >
          01 // {{ classicLabel }} ({{ classicCount }})
        </button>

        <button
          type="button"
          class="paper-mono cursor-pointer border border-[#0D0D0D] uppercase transition-colors"
          style="padding: 1rem 1.8rem; font-size: 1.15rem; letter-spacing: 0.08em;"
          :class="activeLine === 'modest' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'bg-transparent text-[#0D0D0D] hover:bg-[#F3EFEA]'"
          @click="$emit('change-line', 'modest')"
        >
          02 // {{ modestLabel }} ({{ modestCount }})
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{
  locale: string;
  activeLine: 'classic' | 'modest';
  heroSubline: string;
  classicLabel: string;
  modestLabel: string;
  classicCount: number;
  modestCount: number;
}>();

const masthead = computed(() =>
  props.locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'Mina Lidya'.toUpperCase()
);

defineEmits<{
  (e: 'change-line', line: 'classic' | 'modest'): void;
}>();

const band = ref<HTMLElement | null>(null);
defineExpose({ band });
</script>

<style scoped>
.hero-word {
  font-size: clamp(3.8rem, 11vw, 5.4rem);
  line-height: 0.92;
  letter-spacing: 0.04em;
}

@media (width >= 650px) {
  .hero-word {
    font-size: clamp(7.2rem, 10.5vw, 14.5rem);
    letter-spacing: 0.03em;
  }
}
</style>
