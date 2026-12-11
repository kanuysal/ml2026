<template>
  <section ref="sectionEl" class="relative flex h-svh flex-col overflow-hidden" style="padding: 2rem;">
    <div
      ref="centerWrap"
      class="relative z-10 flex flex-1 flex-col items-center justify-center md:flex-row"
      style="gap: 2.2rem;"
    >
      <div
        ref="band"
        class="ml-hero-portal relative aspect-[18/13] shrink-0 overflow-hidden bg-[#0D0D0D] gpu:bg-transparent"
        style="width: clamp(13.5rem, 34vw, 18rem);"
      >
        <div
          class="pointer-events-none absolute inset-0 border border-[#C5A880]/25 gpu:hidden"
          aria-hidden="true"
        />
      </div>

      <div ref="titleWrap" class="shrink-0 text-center md:text-left">
        <gl-text
          tag="h1"
          :reveal="true"
          :lang="locale"
          class="hero-word paper-cinzel shrink-0 font-medium"
        >
          {{ masthead }}
        </gl-text>
      </div>
    </div>

    <div
      ref="bottomBar"
      class="relative z-10 mx-auto flex w-full max-w-[120rem] flex-col items-start justify-between border-t border-[rgba(13,13,13,0.12)] pt-6 md:flex-row md:items-center"
      style="gap: 2rem; padding-top: 2rem;"
    >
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
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import gsap from 'gsap';
import { getHand, getScrollY, isMouseMode, onWrite } from './runtime';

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

const sectionEl = ref<HTMLElement | null>(null);
const centerWrap = ref<HTMLElement | null>(null);
const band = ref<HTMLElement | null>(null);
const titleWrap = ref<HTMLElement | null>(null);
const bottomBar = ref<HTMLElement | null>(null);

defineExpose({ band });

let ctx: gsap.Context | null = null;
let unScroll: (() => void) | null = null;

onMounted(() => {
  const mouse = isMouseMode();

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

    if (band.value) {
      tl.fromTo(
        band.value,
        { scale: 0.86, opacity: 0, y: 16 },
        { scale: 1, opacity: 1, y: 0, duration: 1.2 },
        0.05
      );
    }

    if (titleWrap.value) {
      tl.fromTo(
        titleWrap.value,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.25 },
        0.14
      );
    }

    if (bottomBar.value) {
      tl.fromTo(
        bottomBar.value,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.05 },
        0.28
      );
    }
  }, sectionEl.value ?? undefined);

  if (!mouse) {
    let lastSig = '';
    unScroll = onWrite(() => {
      const y = getScrollY();
      const hand = getHand();
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      const nx = ((hand.x / w) - 0.5) * 2;
      const ny = ((hand.y / h) - 0.5) * 2;
      const pull = Math.min(1, Math.max(0, hand.pull));

      const sig = `${Math.round(y)}:${nx.toFixed(2)}:${ny.toFixed(2)}:${pull.toFixed(2)}`;
      if (sig === lastSig || !titleWrap.value || !bottomBar.value) return;
      lastSig = sig;

      const vh = Math.max(window.innerHeight, 1);
      const p = Math.min(1, Math.max(0, y / (vh * 0.85)));
      const ghostX = Math.round(nx * 10 * pull);
      const ghostY = Math.round(ny * 8 * pull);

      titleWrap.value.style.transform = `translate3d(${ghostX}px, ${Math.round(p * -24) + ghostY}px, 0)`;
      titleWrap.value.style.opacity = `${Math.max(0.15, 1 - p * 0.95)}`;
      bottomBar.value.style.opacity = `${Math.max(0, 1 - p * 1.35)}`;

      if (band.value) {
        band.value.style.transform = `translate3d(${-ghostX}px, ${ghostY}px, 0)`;
      }
    });
  }
});

onBeforeUnmount(() => {
  unScroll?.();
  ctx?.revert();
});
</script>

<style scoped>
.hero-word {
  font-size: clamp(4.1rem, 11.4vw, 5.8rem);
  line-height: 0.92;
  letter-spacing: 0.04em;
}

@media (width >= 650px) {
  .ml-hero-portal {
    width: clamp(12rem, 14vw, 18rem) !important;
  }

  .hero-word {
    font-size: clamp(7.2rem, 10.5vw, 14.5rem);
    letter-spacing: 0.03em;
  }
}
</style>