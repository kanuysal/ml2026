<template>
  <div>
    <div ref="viewport" class="w-full overflow-hidden">
      <div ref="track" class="flex w-max items-center" style="gap: 8rem; padding-left: 2rem;">
        <template v-for="i in COPIES" :key="i">
          <gl-text
            tag="span"
            :reveal="false"
            class="marquee-word shrink-0 font-medium whitespace-nowrap capitalize"
          >
            {{ text }}
          </gl-text>

          <gl-solid class="shrink-0 bg-current" style="width: 1rem; height: 1rem;" />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { getScroller, isMouseMode, onWrite } from './runtime';

defineProps<{ text: string }>();

const SPEED = 0.055;
const COPIES = 5;

const viewport = ref<HTMLElement | null>(null);
const track = ref<HTMLElement | null>(null);

let unit = 0;
let offset = 0;
let visible = false;

const measure = () => {
  const kids = track.value?.children;
  if (!kids || kids.length < 3) return;
  unit = (kids[2] as HTMLElement).offsetLeft - (kids[0] as HTMLElement).offsetLeft;
  if (unit > 0) offset %= unit;
};

const write = () => {
  if (!track.value) return;
  track.value.style.transform = `translate3d(${offset}px, 0, 0)`;
};

const onTick = (ratio: number) => {
  if (!visible || unit <= 0) return;
  offset -= unit * SPEED * (Math.max(ratio, 0.25) / 60);
  offset %= unit;
  write();
};

let unTick: (() => void) | null = null;
let io: IntersectionObserver | null = null;
let ro: ResizeObserver | null = null;

onMounted(async () => {
  await nextTick();
  measure();
  write();
  unTick = onWrite(onTick);

  if (track.value) {
    ro = new ResizeObserver(() => {
      measure();
      write();
    });
    ro.observe(track.value);
  }

  if (viewport.value) {
    io = new IntersectionObserver(
      ([e]) => {
        visible = !!e?.isIntersecting;
      },
      {
        root: isMouseMode() ? null : getScroller(),
        rootMargin: '100px',
      }
    );
    io.observe(viewport.value);
  }
});

onBeforeUnmount(() => {
  unTick?.();
  io?.disconnect();
  ro?.disconnect();
});
</script>

<style scoped>
.marquee-word {
  font-size: 5rem;
  line-height: 0.9;
  letter-spacing: -0.04em;
}

@media (width >= 650px) {
  .marquee-word {
    font-size: 8rem;
    line-height: 1;
  }
}
</style>
