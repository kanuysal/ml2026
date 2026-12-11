<template>
  <section id="featured" ref="sectionEl" class="relative">
    <div ref="slot" class="w-full touch:hidden" :style="{ height: height ? `${height}px` : undefined }" />

    <div
      ref="panel"
      class="fixed top-0 left-0 z-0 h-0 w-0 overflow-hidden touch:relative touch:h-auto touch:w-full touch:overflow-visible"
    >
      <gl-solid class="pointer-events-none absolute inset-0 bg-[#0D0D0D]" />

      <div ref="world" class="absolute top-0 left-0 h-screen w-screen touch:static touch:h-auto touch:w-auto">
        <div
          ref="content"
          class="absolute inset-x-0 top-0 flex flex-col text-[#FAF8F5] touch:static"
          style="gap: 6rem; padding-top: 12rem; padding-bottom: 4rem;"
        >
          <site-marquee :text="marqueeText" />
          <featured-grid :items="items" :runway-label="runwayLabel" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import SiteMarquee from './SiteMarquee.vue';
import FeaturedGrid, { type FeaturedPaperItem } from './FeaturedGrid.vue';
import { getScrollY, isMouseMode, onWrite } from './runtime';

const props = defineProps<{
  from: HTMLElement | null;
  marqueeText: string;
  items: FeaturedPaperItem[];
  runwayLabel: string;
}>();

const mouse = isMouseMode();

const sectionEl = ref<HTMLElement | null>(null);
const slot = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const world = ref<HTMLElement | null>(null);
const content = ref<HTMLElement | null>(null);
const height = ref(0);

let last = Number.NaN;
let fromBox = { x: 0, y: 0, w: 0, h: 0 };
let toBox = { x: 0, y: 0, w: 0, h: 0 };
const box = { x: 0, y: 0, w: 0, h: 0 };

// Touch portal reveal metrics
let touchRevealDist = 0;
let touchInitialSideInset = 24;

const docRect = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top + getScrollY(), w: r.width, h: r.height };
};

const slotWatched = (el: HTMLElement) =>
  [el, el.parentElement, ...(el.parentElement ? [...el.parentElement.children] : [])].filter(
    (n, i, all): n is HTMLElement => n instanceof HTMLElement && all.indexOf(n) === i
  );

let ro: ResizeObserver | null = null;
const watchSlot = (el: HTMLElement) => {
  for (const n of slotWatched(el)) ro?.observe(n);
};
const unwatchSlot = (el: HTMLElement) => {
  for (const n of slotWatched(el)) ro?.unobserve(n);
};

const measure = async () => {
  if (!mouse) {
    if (!panel.value || !sectionEl.value) return;
    const vw = Math.max(window.innerWidth, 1);
    const bandWidth = props.from ? props.from.getBoundingClientRect().width : vw * 0.42;
    touchInitialSideInset = Math.max(12, Math.round((vw - Math.max(bandWidth, vw * 0.56)) * 0.5));
    touchRevealDist = Math.max(260, Math.round(window.innerHeight * 0.62));
    last = Number.NaN;
    return;
  }

  if (!props.from || !slot.value || !content.value) return;
  height.value = content.value.offsetHeight;
  await nextTick();
  fromBox = docRect(props.from);
  toBox = docRect(slot.value);
  if (world.value) world.value.style.width = `${toBox.w}px`;
  last = Number.NaN;
};

const write = (scroll: number) => {
  if (!panel.value || !world.value || !content.value) return;
  const x = box.x;
  const y = box.y - scroll;
  panel.value.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  panel.value.style.width = `${box.w}px`;
  panel.value.style.height = `${box.h}px`;
  world.value.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
  content.value.style.transform = `translate3d(0, ${toBox.y - scroll}px, 0)`;
};

const writeTouch = (scroll: number) => {
  if (!panel.value || !content.value) return;
  const p = touchRevealDist > 0 ? Math.min(1, Math.max(0, scroll / touchRevealDist)) : 1;
  const eased = 1 - Math.pow(1 - p, 3);
  const side = Math.round(touchInitialSideInset * (1 - eased));
  const topInset = Math.round(28 * (1 - eased));
  if (side <= 0 && topInset <= 0) {
    panel.value.style.clipPath = 'none';
  } else {
    panel.value.style.clipPath = `inset(${topInset}px ${side}px 0px ${side}px)`;
  }
  const lift = Math.round((1 - eased) * 24);
  content.value.style.transform = lift > 0 ? `translate3d(0, ${lift}px, 0)` : '';
};

const onTick = () => {
  const scroll = getScrollY();
  if (scroll === last) return;
  last = scroll;

  if (!mouse) {
    writeTouch(scroll);
    return;
  }

  const p = toBox.y > 0 ? Math.min(1, Math.max(0, scroll / toBox.y)) : 0;
  box.x = fromBox.x + (toBox.x - fromBox.x) * p;
  box.y = fromBox.y + (toBox.y - fromBox.y) * p;
  box.w = fromBox.w + (toBox.w - fromBox.w) * p;
  box.h = fromBox.h + (toBox.h - fromBox.h) * p;
  write(scroll);
};

watch(
  () => props.from,
  (el, was) => {
    if (was) unwatchSlot(was);
    if (el) watchSlot(el);
    void measure();
  }
);

watch(
  () => props.items,
  async () => {
    await nextTick();
    await measure();
    last = Number.NaN;
    onTick();
  }
);

let unTick: (() => void) | null = null;
const onFonts = () => void measure();
const onResize = () => {
  void measure();
  last = Number.NaN;
  onTick();
};

onMounted(async () => {
  await nextTick();
  await measure();
  onTick();
  unTick = onWrite(onTick);
  if (mouse) {
    ro = new ResizeObserver(() => requestAnimationFrame(() => void measure()));
    if (content.value) ro.observe(content.value);
    if (props.from) watchSlot(props.from);
  }
  document.fonts.addEventListener('loadingdone', onFonts);
  void document.fonts.ready.then(onFonts);
  window.addEventListener('resize', onResize);
});

onBeforeUnmount(() => {
  unTick?.();
  ro?.disconnect();
  document.fonts.removeEventListener('loadingdone', onFonts);
  window.removeEventListener('resize', onResize);
});
</script>