<template>
  <div
    ref="slot"
    class="relative -mt-px w-full gpu:bg-transparent"
    style="height: 30rem;"
    :class="to === 'dark' ? 'bg-[#FAF8F5]' : to === 'light' ? 'bg-[#0D0D0D]' : ''"
  >
    <gl-solid
      v-if="near"
      class="absolute inset-0 [--gl-seam-noise:0.18]"
      :class="{
        'bg-[#FAF8F5] [--gl-seam-light:#0D0D0D]': to === 'dark',
        'bg-[#0D0D0D] [--gl-seam-light:#FAF8F5]': to === 'light',
        'bg-[#FAF8F5] [--gl-seam-light:#FAF8F5] [--gl-seam-stroke:#0D0D0D] [--gl-seam-mask:1]': to === 'rule',
      }"
      material="seam"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { getHand, getScroller, isMouseMode, onWrite } from './runtime';

withDefaults(defineProps<{ to?: 'light' | 'dark' | 'rule' }>(), { to: 'light' });

const slot = ref<HTMLElement | null>(null);
const near = ref(false);
const last = { x: Number.NaN, y: Number.NaN, pull: Number.NaN };

const follow = () => {
  const el = slot.value;
  if (!near.value || !el) return;
  const hand = getHand();
  if (hand.x === last.x && hand.y === last.y && hand.pull === last.pull) return;
  last.x = hand.x;
  last.y = hand.y;
  last.pull = hand.pull;
  el.style.setProperty('--gl-px', `${hand.x}px`);
  el.style.setProperty('--gl-py', `${hand.y}px`);
  el.style.setProperty('--gl-pull', `${hand.pull}`);
};

let io: IntersectionObserver | null = null;
let unWrite: (() => void) | null = null;

onMounted(() => {
  if (!slot.value) return;
  io = new IntersectionObserver(
    ([e]) => {
      near.value = !!e?.isIntersecting;
    },
    {
      root: isMouseMode() ? null : getScroller(),
      rootMargin: '100% 0px',
    }
  );
  io.observe(slot.value);
  unWrite = onWrite(follow);
});

onBeforeUnmount(() => {
  io?.disconnect();
  unWrite?.();
});
</script>
