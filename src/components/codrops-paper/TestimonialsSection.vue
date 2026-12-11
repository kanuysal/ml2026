<template>
  <section class="relative">
    <gl-solid class="pointer-events-none absolute inset-x-0 bottom-0 -mt-px bg-[#FAF8F5]" style="top: 30rem;" />

    <seam-band to="rule" />

    <div class="relative flex flex-col" style="gap: 3rem; padding-top: 4rem; padding-bottom: 12rem;">
      <div class="flex items-center" style="gap: 4rem; padding-inline: clamp(2rem, 8vw, 12rem);">
        <gl-text tag="span" class="paper-mono shrink-0 font-normal uppercase" style="font-size: 1.2rem; line-height: 1;">
          {{ eyebrow }}
        </gl-text>
        <div class="h-px w-full bg-[rgba(13,13,13,0.12)]" />
      </div>

      <site-marquee :text="marqueeText" />

      <div style="margin-top: 3rem; padding-inline: clamp(2rem, 8vw, 12rem);">
        <article
          ref="drag"
          class="testimonial-card flex w-full touch-pan-y flex-col select-none md:flex-row has-hover:cursor-grab has-hover:active:cursor-grabbing"
        >
          <div ref="crop" class="relative aspect-[4/5] w-full shrink-0 overflow-hidden md:h-full md:w-auto">
            <gl-media
              v-for="(item, i) in quotes"
              :key="i"
              :ref="(el: unknown) => setFrame(i, el)"
              class="will-change-transform"
              material="slide"
              position="50% 15%"
              :src="item.image"
              :alt="item.badge"
            />
          </div>

          <div class="relative flex w-full flex-1 flex-col justify-between bg-[#FFFFFF] gpu:bg-transparent" style="gap: 6rem; padding: clamp(2rem, 4vw, 6rem);">
            <gl-solid class="pointer-events-none absolute inset-0 bg-[#FFFFFF]" />

            <div class="flex items-center" style="gap: 3rem;">
              <span class="paper-mono shrink-0 font-normal uppercase tabular-nums" style="width: 5rem; font-size: 1.2rem; line-height: 1;">
                {{ counter }}
              </span>

              <div class="relative h-px w-full overflow-hidden bg-[rgba(13,13,13,0.12)]">
                <div ref="fill" class="absolute inset-y-0 left-0 w-full origin-left bg-[#0D0D0D]" />
                <div ref="flush" class="absolute inset-y-0 left-0 w-full origin-right bg-[#0D0D0D]" />
              </div>

              <div class="flex shrink-0 items-center" style="gap: 1rem;">
                <button
                  type="button"
                  class="flex items-center justify-center bg-[#0D0D0D] text-[#FFFFFF] transition-opacity duration-350 ease-out hover:opacity-70 cursor-pointer"
                  style="width: 2.2rem; height: 2.2rem;"
                  aria-label="Previous"
                  @click="previous"
                >
                  <svg viewBox="0 0 5 8" fill="none" stroke="currentColor" stroke-width="1.2" class="rotate-180" style="height: 0.9rem; width: auto;">
                    <path d="M1 1 4 4 1 7" />
                  </svg>
                </button>

                <button
                  type="button"
                  class="flex items-center justify-center bg-[#0D0D0D] text-[#FFFFFF] transition-opacity duration-350 ease-out hover:opacity-70 cursor-pointer"
                  style="width: 2.2rem; height: 2.2rem;"
                  aria-label="Next"
                  @click="next"
                >
                  <svg viewBox="0 0 5 8" fill="none" stroke="currentColor" stroke-width="1.2" style="height: 0.9rem; width: auto;">
                    <path d="M1 1 4 4 1 7" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="grid w-full items-end">
              <div
                v-for="(item, i) in quotes"
                :key="i"
                class="flex flex-col [grid-area:1/1]"
                style="gap: 3rem;"
                :aria-hidden="i === target ? undefined : 'true'"
              >
                <p
                  :ref="(el: unknown) => setBlock(i, 0, el)"
                  class="w-full max-w-[60rem] font-medium text-pretty text-[#0D0D0D]"
                  style="font-size: 2.6rem; line-height: 1.2; letter-spacing: -0.025em;"
                >
                  {{ item.quote }}
                </p>

                <p
                  :ref="(el: unknown) => setBlock(i, 1, el)"
                  class="paper-mono font-normal uppercase text-[#0D0D0D]/70"
                  style="font-size: 1.15rem; line-height: 1.2; letter-spacing: 0.08em;"
                >
                  {{ item.badge }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between border-t border-[rgba(13,13,13,0.12)]" style="gap: 1.2rem; padding-top: 2rem;">
              <a
                :href="reviewsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="paper-mono inline-flex items-center border border-[#0D0D0D] bg-[#0D0D0D] uppercase text-[#FAF8F5] hover:bg-[#C5A880] hover:border-[#C5A880] hover:text-[#0D0D0D] transition-colors"
                style="padding: 0.8rem 1.4rem; font-size: 1.1rem; letter-spacing: 0.14em; gap: 0.8rem;"
              >
                <span>{{ readAllLabel }}</span>
                <span>↗</span>
              </a>

              <a
                :href="writeReviewUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="paper-mono inline-flex items-center border border-[rgba(13,13,13,0.28)] uppercase text-[#0D0D0D] hover:border-[#0D0D0D] transition-colors"
                style="padding: 0.8rem 1.4rem; font-size: 1.1rem; letter-spacing: 0.14em; gap: 0.8rem;"
              >
                <span>{{ writeLabel }}</span>
                <span>↗</span>
              </a>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { fontsReady } from '@lama/domgl';
import { LamaSplit, type Line } from '@lama/split';
import SeamBand from './SeamBand.vue';
import SiteMarquee from './SiteMarquee.vue';
import { onWrite, snappy, useDragCarousel } from './runtime';

export interface BridalQuote {
  quote: string;
  badge: string;
  image: string;
}

const props = defineProps<{
  eyebrow: string;
  marqueeText: string;
  quotes: BridalQuote[];
  reviewsUrl: string;
  writeReviewUrl: string;
  readAllLabel: string;
  writeLabel: string;
}>();

const IN = { at: 0.15, dur: 0.65, step: 0.075, from: 105 };
const OUT = { dur: 0.3 };

const power1Out = (t: number) => 1 - (1 - t) ** 2;
const power2Out = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const dom = (el: unknown): HTMLElement | null => {
  const node = el && typeof el === 'object' && '$el' in el ? (el as { $el: unknown }).$el : el;
  return node instanceof HTMLElement ? node : null;
};

const drag = ref<HTMLElement | null>(null);
const fill = ref<HTMLElement | null>(null);
const flush = ref<HTMLElement | null>(null);
const crop = ref<HTMLElement | null>(null);

const blocks: (HTMLElement | null)[][] = props.quotes.map(() => [null, null]);
const frames: (HTMLElement | null)[] = props.quotes.map(() => null);

const setBlock = (i: number, j: number, el: unknown) => {
  if (!blocks[i]) blocks[i] = [null, null];
  blocks[i]![j] = dom(el);
};
const setFrame = (i: number, el: unknown) => {
  frames[i] = dom(el);
};

let lines: Line[][] = [];
let split: LamaSplit | null = null;

type Phase = 'gone' | 'in' | 'out';
const phase: Phase[] = props.quotes.map((_, i) => (i === 0 ? 'in' : 'gone'));
const clock: number[] = props.quotes.map(() => 999);
const alpha: number[] = props.quotes.map((_, i) => (i === 0 ? 1 : 0));

const paint = (j: number, a: number) => {
  const el = blocks[j]?.[0]?.parentElement;
  if (el) el.style.opacity = `${a}`;
};

const park = (j: number) => {
  lines[j]?.forEach((line) => {
    line.el.style.transform = `translate3d(0, ${IN.from}%, 0)`;
  });
};

const swap = (to: number) => {
  props.quotes.forEach((_, j) => {
    if (j === to) {
      if (phase[j] !== 'in') {
        phase[j] = 'in';
        clock[j] = 0;
        park(j);
      }
      return;
    }
    if (phase[j] !== 'in') return;
    phase[j] = 'out';
    clock[j] = 0;
  });
};

const words = (dt: number) => {
  props.quotes.forEach((_, j) => {
    const run = lines[j];
    if (!run?.length || phase[j] === 'gone') return;
    const at = (clock[j] = (clock[j] ?? 0) + dt);
    if (phase[j] === 'in') {
      if (alpha[j] !== 1) {
        alpha[j] = 1;
        paint(j, 1);
      }
      const done = IN.at + IN.dur + (run.length - 1) * IN.step;
      if (at > done + dt) return;
      run.forEach((line, k) => {
        const t = power2Out(clamp01((at - IN.at - k * IN.step) / IN.dur));
        line.el.style.transform = `translate3d(0, ${IN.from * (1 - t)}%, 0)`;
      });
      return;
    }
    const a = 1 - power1Out(clamp01(at / OUT.dur));
    if (a !== alpha[j]) {
      alpha[j] = a;
      paint(j, a);
    }
    if (at >= OUT.dur) {
      phase[j] = 'gone';
      park(j);
    }
  });
};

const width = ref(1);

const track = (uVal: number) => {
  const w = width.value;
  const span = props.quotes.length * w;
  frames.forEach((el, j) => {
    if (!el || span <= 0) return;
    const x = ((((j - uVal) * w + w) % span) + span) % span - w;
    el.style.transform = `translate3d(${x}px, 0, 0)`;
    el.style.setProperty('--gl-slide', `${x / w}`);
  });
};

const { u, target, active, visible, next, previous } = useDragCarousel({
  elRef: drag,
  count: () => props.quotes.length,
  step: () => width.value,
  onMotion: track,
});

const counter = computed(
  () => `${String(target.value + 1).padStart(2, '0')}/${String(props.quotes.length).padStart(2, '0')}`
);

watch(target, swap);

const measure = () => {
  const box = crop.value;
  if (box) width.value = Math.max(1, box.getBoundingClientRect().width);
};

const cut = () => {
  const targets = blocks.flat().filter((el): el is HTMLElement => !!el);
  if (!targets.length) return;
  split = new LamaSplit(targets, { type: 'lines', mask: 'lines', pad: '.5em' });
  lines = blocks.map(([quote, name]) => [
    ...(quote ? split!.linesOf(quote) : []),
    ...(name ? split!.linesOf(name) : []),
  ]);
  props.quotes.forEach((_, j) => {
    if (j === target.value) return;
    park(j);
    paint(j, 0);
  });
};

const again = () => {
  measure();
  track(u.value);
  split?.revert();
  split = null;
  cut();
};

let frame = 0;
const onResize = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(again);
};

const HOLD = 5;
const SWEEP = 0.5;
type Beat = 'hold' | 'finish' | 'clear';
let beat: Beat = 'hold';
let tick = 0;
let held = 0;
let drawn = [-1, -1];

const rule = (a: number, b: number) => {
  if (fill.value && drawn[0] !== a) fill.value.style.transform = `scaleX(${a})`;
  if (flush.value && drawn[1] !== b) flush.value.style.transform = `scaleX(${b})`;
  drawn = [a, b];
};

const begin = (to: Beat) => {
  beat = to;
  tick = 0;
  if (to === 'clear') rule(0, 1);
  if (to === 'hold') rule(0, 0);
};

const finish = () => {
  if (beat !== 'hold') return;
  held = clamp01(tick / HOLD);
  begin('finish');
};

watch(target, finish);

const onTick = (ratio: number) => {
  const dt = Math.max(ratio, 0.25) / 60;
  words(dt);
  if (beat === 'hold') {
    if (!visible.value || active.value) return;
    tick += dt;
    if (tick < HOLD) return rule(clamp01(tick / HOLD), 0);
    rule(1, 0);
    next();
    begin('clear');
    return;
  }
  tick += dt;
  const t = snappy(tick / SWEEP);
  if (beat === 'finish') {
    rule(held + (1 - held) * t, 0);
    if (tick >= SWEEP) begin('clear');
    return;
  }
  rule(0, 1 - t);
  if (tick >= SWEEP) begin('hold');
};

let unWrite: (() => void) | null = null;
let alive = true;

onMounted(async () => {
  await nextTick();
  rule(0, 0);
  unWrite = onWrite(onTick);
  await fontsReady();
  if (!alive) return;
  measure();
  track(u.value);
  cut();
  window.addEventListener('resize', onResize);
  document.fonts?.addEventListener('loadingdone', onResize);
});

onBeforeUnmount(() => {
  alive = false;
  cancelAnimationFrame(frame);
  window.removeEventListener('resize', onResize);
  document.fonts?.removeEventListener('loadingdone', onResize);
  unWrite?.();
  split?.revert();
});
</script>

<style scoped>
@media (width >= 650px) {
  .testimonial-card {
    height: 55rem;
  }
}
</style>
