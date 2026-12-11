<template>
  <div ref="track" class="culture-row flex w-max shrink-0 will-change-transform" style="gap: 1.5rem;">
    <a
      v-for="(cat, i) in repeated"
      :key="cat.slug + '-' + i"
      :href="cat.href"
      draggable="false"
      class="group relative h-full shrink-0 aspect-[3/4] block overflow-hidden text-inherit no-underline"
      @dragstart.prevent
    >
      <gl-media :src="cat.previewImage" material="lens" position="50% 15%" :alt="cat.label" />
      <div class="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#0D0D0D]/80 text-[#FAF8F5]" style="padding: 0.9rem 1.2rem;">
        <span class="font-medium uppercase" style="font-size: 1.35rem; letter-spacing: 0.02em;">{{ cat.label }}</span>
        <span class="paper-mono text-[#C5A880]" style="font-size: 1.1rem;">{{ String(cat.count).padStart(2, '0') }} ↗</span>
      </div>
    </a>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

export interface CategoryTile {
  slug: string;
  label: string;
  count: number;
  previewImage: string;
  href: string;
}

const props = defineProps<{
  categories: CategoryTile[];
  sets?: number;
}>();

const repeated = computed(() =>
  Array.from({ length: props.sets ?? 3 }, () => props.categories).flat()
);

const track = ref<HTMLElement | null>(null);

const span = () => {
  const kids = track.value?.children;
  const len = props.categories.length;
  if (!kids || kids.length <= len || len === 0) return 0;
  return (kids[len] as HTMLElement).offsetLeft - (kids[0] as HTMLElement).offsetLeft;
};

const write = (x: number) => {
  const el = track.value;
  if (!el) return;
  const w = span();
  const wrapped = w > 0 ? (((x % w) + w) % w) - w : x;
  el.style.transform = `translate3d(${wrapped}px, 0, 0)`;
};

defineExpose({ write });
</script>

<style scoped>
.culture-row {
  height: 22rem;
}

@media (width >= 650px) {
  .culture-row {
    height: 29rem;
  }
}
</style>
