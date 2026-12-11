<template>
  <section ref="sectionEl" class="relative flex h-svh flex-col overflow-hidden" style="padding: 2rem;">
    <div class="ml-hero-fallback-aura pointer-events-none absolute inset-0" aria-hidden="true" />

    <div
      ref="centerWrap"
      class="relative z-10 flex flex-1 flex-col items-center justify-center md:flex-row"
      style="gap: 2.2rem;"
    >
      <div
        ref="band"
        class="ml-hero-portal relative aspect-[18/13] shrink-0 overflow-hidden bg-[#0D0D0D] gpu:bg-transparent"
        style="width: clamp(14.5rem, 38vw, 18rem);"
      >
        <!-- Always-alive couture hairline & champagne silk sheen (works on real mobile regardless of GPU quirks) -->
        <div
          class="pointer-events-none absolute inset-0 border border-[#C5A880]/55"
          aria-hidden="true"
        />
        <div
          ref="shimmerEl"
          class="pointer-events-none absolute inset-y-0 left-0 w-3/4 opacity-60"
          style="background: linear-gradient(110deg, transparent 10%, rgba(197,168,128,0.34) 50%, transparent 90%);"
          aria-hidden="true"
        />
        <div
          class="ml-mobile-pulse pointer-events-none absolute inset-2 border border-[#FAF8F5]/15"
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
import { getScrollY, isMouseMode, onWrite } from './runtime';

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
const shimmerEl = ref<HTMLElement | null>(null);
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
        { scale: 0.82, opacity: 0, y: 20 },
        { scale: 1, opacity: 1, y: 0, duration: 1.25 },
        0.05
      );
    }

    if (titleWrap.value) {
      tl.fromTo(
        titleWrap.value,
        { y: 28, opacity: 0, filter: 'blur(6px)' },
        { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.35, clearProps: 'filter' },
        0.14
      );
    }

    if (bottomBar.value) {
      tl.fromTo(
        bottomBar.value,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.1 },
        0.32
      );
    }

    if (shimmerEl.value) {
      gsap.fromTo(
        shimmerEl.value,
        { xPercent: -120 },
        {
          xPercent: 220,
          duration: 3.0,
          repeat: -1,
          repeatDelay: 1.8,
          ease: 'power2.inOut',
        }
      );
    }
  }, sectionEl.value ?? undefined);

  if (!mouse) {
    let lastY = -1;
    unScroll = onWrite(() => {
      const y = getScrollY();
      if (y === lastY || !titleWrap.value || !bottomBar.value) return;
      lastY = y;
      const vh = Math.max(window.innerHeight, 1);
      const p = Math.min(1, Math.max(0, y / (vh * 0.85)));
      titleWrap.value.style.transform = `translate3d(0, ${Math.round(p * -28)}px, 0)`;
      titleWrap.value.style.opacity = `${Math.max(0.15, 1 - p * 0.95)}`;
      bottomBar.value.style.opacity = `${Math.max(0, 1 - p * 1.35)}`;
      if (band.value) {
        band.value.style.transform = `translate3d(0, ${Math.round(p * 18)}px, 0) scale(${(1 + p * 0.08).toFixed(3)})`;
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

.ml-mobile-pulse {
  animation: mlChampagneBreathe 3.6s ease-in-out infinite;
}

@keyframes mlChampagneBreathe {
  0%, 100% {
    opacity: 0.35;
    transform: scale(1);
  }
  50% {
    opacity: 0.85;
    transform: scale(0.96);
  }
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