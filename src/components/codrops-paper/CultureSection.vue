<template>
  <section id="categories" class="flex flex-col" style="scroll-margin-top: 8rem; gap: 3rem; padding-top: 4rem; padding-bottom: 8rem;">
    <div class="flex flex-col" style="gap: 3rem; padding-inline: clamp(2rem, 8vw, 12rem);">
      <div class="flex items-center" style="gap: 4rem;">
        <gl-text tag="span" class="paper-mono shrink-0 font-normal uppercase" style="font-size: 1.2rem; line-height: 1;">
          {{ eyebrow }}
        </gl-text>
        <div class="h-px w-full bg-[rgba(13,13,13,0.12)]" />
      </div>

      <div class="flex flex-col items-start justify-between md:flex-row" style="gap: 3rem; padding-bottom: 4rem;">
        <gl-text tag="h2" class="culture-h2 whitespace-pre-line font-medium">
          {{ headline }}
        </gl-text>

        <div class="flex w-full max-w-[50rem] shrink-0 flex-col items-start" style="gap: 2.2rem;">
          <gl-text tag="p" class="w-full text-[#0D0D0D]/65" style="font-size: 2rem; line-height: 1.25;">
            {{ description }}
          </gl-text>

          <p
            ref="sloganEl"
            class="atelier-script-slogan text-[#0D0D0D]/80"
            :class="{ 'is-visible': sloganVisible }"
          >
            {{ scriptSlogan }}
          </p>

          <site-button :label="ctaLabel" :to="sphereHref" />
        </div>
      </div>

      <!-- Direct Editorial Index Pills for all 10 Couture Sub-Categories -->
      <div class="flex flex-wrap border-t border-[rgba(13,13,13,0.12)] pt-4" style="gap: 0.8rem; padding-top: 2rem;">
        <a
          v-for="cat in categories"
          :key="cat.slug"
          :href="cat.href"
          class="paper-mono inline-flex items-center border border-[rgba(13,13,13,0.2)] bg-[#FAF8F5] uppercase text-[#0D0D0D] hover:bg-[#0D0D0D] hover:text-[#FAF8F5] transition-colors"
          style="gap: 0.8rem; padding: 0.7rem 1.2rem; font-size: 1.1rem;"
        >
          <span>{{ cat.label }}</span>
          <span class="opacity-60">{{ String(cat.count).padStart(2, '0') }}</span>
        </a>
      </div>
    </div>

    <div ref="frame" class="w-full">
      <div
        ref="area"
        class="w-full cursor-grab overflow-hidden will-change-transform select-none active:cursor-grabbing [&_img]:pointer-events-none"
      >
        <div class="flex flex-col" style="gap: 1.5rem;">
          <culture-row ref="left" :categories="firstHalf" />
          <culture-row ref="right" :categories="secondHalf" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { Spring } from '@domgl/motion';
import { bindDrag } from '@domgl/motion/dom';
import SiteButton from './SiteButton.vue';
import CultureRow, { type CategoryTile } from './CultureRow.vue';
import { getScroller, isMouseMode, onWrite } from './runtime';

const props = defineProps<{
  eyebrow: string;
  headline: string;
  description: string;
  scriptSlogan: string;
  ctaLabel: string;
  sphereHref: string;
  categories: CategoryTile[];
}>();

const firstHalf = computed(() => {
  const half = Math.ceil(props.categories.length / 2);
  return props.categories.slice(0, half);
});
const secondHalf = computed(() => {
  const half = Math.ceil(props.categories.length / 2);
  const rest = props.categories.slice(half);
  return rest.length > 0 ? rest : props.categories;
});

const LAG = 640;
const LAG_MAX = 0.55;
const DRIFT = 18;
const FULL = 34;
const PRESS = 0.35;
const WARP = 0.16;

const frame = ref<HTMLElement | null>(null);
const area = ref<HTMLElement | null>(null);
const sloganEl = ref<HTMLElement | null>(null);
const sloganVisible = ref(false);
const left = ref<{ write: (x: number) => void } | null>(null);
const right = ref<{ write: (x: number) => void } | null>(null);

const drag = new Spring(0, { response: 0.4, dampingRatio: 1 });
const open = new Spring(0, { response: 0.25, dampingRatio: 1 });

let pressed = false;
let idle = 0;
let last = 0;
let visible = false;

const paint = () => {
  const x = idle + drag.value;
  left.value?.write(x);
  right.value?.write(-x);
  const speed = Math.abs(x - last);
  last = x;
  open.setTarget(Math.max(pressed ? PRESS : 0, Math.min(1, speed / FULL)));
  area.value?.style.setProperty('--gl-hover', `${open.value}`);
  area.value?.style.setProperty('--gl-warp', `${open.value * WARP}`);
};

const lag = () => {
  const box = frame.value;
  const el = area.value;
  if (!box || !el) return;
  const vh = window.innerHeight;
  const cap = Math.min(LAG, vh * LAG_MAX);
  const b = box.getBoundingClientRect();
  const p = Math.max(0, Math.min(1, (vh - b.top) / (b.height + vh + cap)));
  el.style.transform = `translate3d(0, ${p * p * cap}px, 0)`;
};

const tick = (ratio: number) => {
  if (!visible) return;
  lag();
  const dt = Math.max(ratio, 0.25) / 60;
  idle += DRIFT * dt;
  if (!drag.sleeping) drag.step(dt);
  if (!open.sleeping) open.step(dt);
  paint();
};

const primary = (e: PointerEvent) => e.isPrimary && e.button === 0;
const onPress = (e: PointerEvent) => {
  if (primary(e)) pressed = true;
};
const onRelease = () => {
  pressed = false;
};

let release: (() => void) | null = null;
let unWrite: (() => void) | null = null;
let io: IntersectionObserver | null = null;
let sloganIo: IntersectionObserver | null = null;

onMounted(async () => {
  await nextTick();
  paint();
  if (sloganEl.value) {
    sloganIo = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          sloganVisible.value = true;
          sloganIo?.disconnect();
        }
      },
      {
        root: isMouseMode() ? null : getScroller(),
        threshold: 0.25,
      }
    );
    sloganIo.observe(sloganEl.value);
  }
  if (area.value) {
    release = bindDrag(area.value, { x: drag, lock: true, accept: primary, threshold: 10 });
    area.value.addEventListener('pointerdown', onPress);
    window.addEventListener('pointerup', onRelease);
    window.addEventListener('pointercancel', onRelease);

    io = new IntersectionObserver(
      ([e]) => {
        visible = !!e?.isIntersecting;
      },
      {
        root: isMouseMode() ? null : getScroller(),
        rootMargin: '50% 0px',
      }
    );
    io.observe(area.value);
  }
  unWrite = onWrite(tick);
});

onBeforeUnmount(() => {
  release?.();
  unWrite?.();
  io?.disconnect();
  sloganIo?.disconnect();
  area.value?.removeEventListener('pointerdown', onPress);
  window.removeEventListener('pointerup', onRelease);
  window.removeEventListener('pointercancel', onRelease);
});
</script>

<style scoped>
.culture-h2 {
  font-size: 5rem;
  line-height: 0.9;
  letter-spacing: -0.04em;
}

@media (width >= 650px) {
  .culture-h2 {
    font-size: 8rem;
    line-height: 1;
  }
}

.atelier-script-slogan {
  font-family: 'Cormorant', 'Cormorant Garamond', Georgia, serif;
  font-style: italic;
  font-weight: 400;
  font-size: clamp(2.4rem, 3.2vw, 3.3rem);
  line-height: 1.25;
  letter-spacing: 0.015em;
  border-left: 1px solid #C5A880;
  padding-left: 1.6rem;
  opacity: 0;
  transform: translate3d(0, 1.2rem, 0);
  transition: opacity 950ms cubic-bezier(0.16, 1, 0.3, 1), transform 950ms cubic-bezier(0.16, 1, 0.3, 1);
}

.atelier-script-slogan.is-visible {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

@media (prefers-reduced-motion: reduce) {
  .atelier-script-slogan {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
