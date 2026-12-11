<template>
  <div class="flex flex-col" style="gap: 8rem; padding-inline: clamp(2rem, 8vw, 12rem);">
    <div
      v-for="(row, r) in rows"
      :key="r"
      class="grid items-start"
      style="gap: clamp(4rem, 7vw, 12rem);"
      :class="r === 0 ? 'md:grid-cols-[1fr_0.85fr]' : 'md:grid-cols-[0.85fr_1fr]'"
    >
      <featured-card
        v-for="(cell, j) in row"
        :key="cell.slug + '-' + j"
        :ref="(c) => setCard(r * 2 + j, c)"
        :src="cell.coverImage"
        :title="cell.title"
        :code="cell.code"
        :href="cell.href"
        :tall="(r * 2 + j) % 2 === 0"
        :has-runway="cell.hasRunway"
        :runway-label="runwayLabel"
        @pointermove="track(r * 2 + j, $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { SpringSet } from '@domgl/motion';
import FeaturedCard from './FeaturedCard.vue';
import { onWrite, useParallax } from './runtime';

export interface FeaturedPaperItem {
  slug: string;
  code: string;
  title: string;
  coverImage: string;
  href: string;
  hasRunway: boolean;
}

const props = defineProps<{
  items: FeaturedPaperItem[];
  runwayLabel: string;
}>();

const cells = computed(() => props.items.slice(0, 4));
const rows = computed(() => [cells.value.slice(0, 2), cells.value.slice(2, 4)].filter((r) => r.length > 0));

const SHIFT = 0.07;
const cards: (HTMLElement | null)[] = [null, null, null, null];
const media: (HTMLElement | null)[] = [null, null, null, null];

const setCard = (i: number, c: unknown) => {
  const card = c as { $el?: HTMLElement; media?: HTMLElement | null } | null;
  cards[i] = card?.$el ?? null;
  media[i] = card?.media ?? null;
};

const drift = useParallax();
const pos = new SpringSet(4, 2, { response: 0.25, dampingRatio: 1 });
const settling = [false, false, false, false];
const applied = [0, 0, 0, 0];
const onScreen = new Set<Element>();

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const track = (i: number, e: PointerEvent) => {
  const el = media[i] ?? cards[i];
  if (!el) return;
  const box = el.getBoundingClientRect();
  pos.setTargets(i, clamp01((e.clientX - box.left) / box.width), clamp01((e.clientY - box.top) / box.height));
};

const writeCard = (i: number) => {
  const el = cards[i];
  if (!el) return;
  el.style.setProperty('--gl-mx', `${pos.get(i, 0)}`);
  el.style.setProperty('--gl-my', `${pos.get(i, 1)}`);
};

const parallax = () => {
  if (!drift.value) {
    for (let i = 0; i < 4; i++) {
      if (!applied[i]) continue;
      applied[i] = 0;
      const el = cards[i];
      if (el) el.style.transform = '';
    }
    return;
  }

  if (!onScreen.size) return;
  const vh = window.innerHeight;

  for (let i = 0; i < 4; i++) {
    if (i % 2 === 0) continue;
    const el = cards[i];
    if (!el) continue;
    const box = el.getBoundingClientRect();
    const mid = box.top - applied[i]! + box.height * 0.5;
    const p = Math.max(-1, Math.min(1, (mid - vh * 0.5) / ((vh + box.height) * 0.5)));
    applied[i] = p * vh * SHIFT;
    el.style.transform = `translate3d(0, ${applied[i]!.toFixed(2)}px, 0)`;
  }
};

let unWrite: (() => void) | null = null;
let io: IntersectionObserver | null = null;

onMounted(() => {
  for (let i = 0; i < 4; i++) pos.snap(i, 0.5, 0.5);
  io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (e.isIntersecting) onScreen.add(e.target);
        else onScreen.delete(e.target);
      }
    },
    { rootMargin: '25% 0px' }
  );

  for (const el of cards) if (el) io.observe(el);

  unWrite = onWrite((ratio: number) => {
    parallax();
    if (!pos.active) return;
    pos.step(Math.max(ratio, 0.25) / 60);
    for (let i = 0; i < 4; i++) {
      const awake = pos.awake[i] === 1;
      if (awake || settling[i]) writeCard(i);
      settling[i] = awake;
    }
  });
});

onBeforeUnmount(() => {
  unWrite?.();
  io?.disconnect();
});
</script>
