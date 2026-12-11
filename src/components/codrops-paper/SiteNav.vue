<template>
  <nav class="fixed inset-x-0 top-0 z-30 flex justify-center text-[#0D0D0D]" style="padding: 2rem;">
    <div ref="bar" class="bar flex items-center justify-between">
      <a :href="homePath" class="wordmark shrink-0 inline-flex items-center gap-2 font-medium" style="font-size: 1.6rem; line-height: 1.2; letter-spacing: 0.04em;">
        <svg :viewBox="BRAND_LOGO_VIEWBOX" fill="currentColor" aria-hidden="true" class="shrink-0" style="width: 1.6rem; height: 2rem;">
          <g transform="translate(0,426) scale(0.1,-0.1)">
            <path :d="BRAND_LOGO_PATH" />
          </g>
        </svg>
        <span class="paper-cinzel" :lang="locale">
          {{ locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'Mina Lidya'.toUpperCase() }}<span class="stop">.</span>
        </span>
      </a>

      <div class="flex items-center" style="gap: 2rem;">
        <div class="hidden items-center md:flex" style="gap: 2.4rem;">
          <a
            href="#featured"
            class="shrink-0 font-medium hover:opacity-60 transition-opacity"
            style="font-size: 1.5rem; line-height: 1.2;"
            @click.prevent="go('featured')"
          >
            {{ navLabels.featured }}
          </a>
          <a
            href="#categories"
            class="shrink-0 font-medium hover:opacity-60 transition-opacity"
            style="font-size: 1.5rem; line-height: 1.2;"
            @click.prevent="go('categories')"
          >
            {{ navLabels.categories }}
          </a>
          <a
            :href="galleryHref"
            class="shrink-0 font-medium hover:opacity-60 transition-opacity"
            style="font-size: 1.5rem; line-height: 1.2;"
          >
            {{ navLabels.sphere }}
          </a>
        </div>

        <!-- Attribute Switcher: Klasik <-> Tesettür -->
        <div class="inline-flex border border-[#0D0D0D] bg-[#FAF8F5] paper-mono uppercase" style="font-size: 1.05rem;">
          <button
            type="button"
            class="cursor-pointer transition-colors"
            style="padding: 0.55rem 0.9rem;"
            :class="activeLine === 'classic' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'text-[#0D0D0D]'"
            @click="$emit('change-line', 'classic')"
          >
            {{ navLabels.classic }}
          </button>
          <button
            type="button"
            class="cursor-pointer transition-colors"
            style="padding: 0.55rem 0.9rem;"
            :class="activeLine === 'modest' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'text-[#0D0D0D]'"
            @click="$emit('change-line', 'modest')"
          >
            {{ navLabels.modest }}
          </button>
        </div>

        <!-- Language Switcher + Matched-Width Live Spotlight Search Trigger -->
        <div class="flex flex-col items-stretch" style="gap: 0.35rem;">
          <div class="inline-flex border border-[rgba(13,13,13,0.16)] paper-mono uppercase" style="font-size: 1.05rem;">
            <a
              v-for="loc in locales"
              :key="loc.code"
              :href="loc.href"
              style="padding: 0.45rem 0.75rem;"
              :class="loc.code === locale ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'text-[#0D0D0D]'"
            >
              {{ loc.label }}
            </a>
          </div>
          <button
            type="button"
            data-spotlight-trigger
            :data-spotlight-locale="locale"
            class="w-full cursor-pointer border border-[#0D0D0D] bg-[#FAF8F5] text-center paper-mono uppercase text-[#0D0D0D] hover:bg-[#0D0D0D] hover:text-[#FAF8F5] transition-colors"
            style="padding: 0.3rem 0.5rem; font-size: 0.95rem; letter-spacing: 0.14em;"
          >
            ⌕ {{ navLabels.search }}
          </button>
        </div>

        <site-button :label="navLabels.appointment" :to="whatsappUrl" :external="true" class="hidden sm:flex" />
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Spring } from '@domgl/motion';
import SiteButton from './SiteButton.vue';
import { getScrollY, onWrite, scrollToTarget } from './runtime';
import { BRAND_LOGO_PATH, BRAND_LOGO_VIEWBOX } from '../../lib/brand-logo';

defineProps<{
  locale: string;
  homePath: string;
  galleryHref: string;
  whatsappUrl: string;
  activeLine: 'classic' | 'modest';
  locales: Array<{ code: string; label: string; href: string }>;
  navLabels: {
    featured: string;
    categories: string;
    sphere: string;
    classic: string;
    modest: string;
    appointment: string;
    search: string;
  };
}>();

defineEmits<{
  (e: 'change-line', line: 'classic' | 'modest'): void;
}>();

const ON = 60;
const OFF = 20;

const bar = ref<HTMLElement | null>(null);
const stick = new Spring(0, { response: 0.5, dampingRatio: 1 });
let stuck = false;
let unWrite: (() => void) | null = null;

const go = (id: string) => {
  const el = document.getElementById(id);
  if (el) scrollToTarget(el);
};

onMounted(() => {
  unWrite = onWrite((ratio: number) => {
    const y = getScrollY();
    if (!stuck && y > ON) {
      stuck = true;
      stick.setTarget(1);
    } else if (stuck && y < OFF) {
      stuck = false;
      stick.setTarget(0);
    }
    if (stick.sleeping) return;
    stick.step(Math.max(ratio, 0.25) / 60);
    bar.value?.style.setProperty('--stick', `${stick.value}`);
  });
});

onBeforeUnmount(() => unWrite?.());
</script>

<style scoped>
.bar {
  --wide: 100%;
  --tight: 112rem;
  --pad-x: 2rem;
  --pad-r: 1rem;
  --pad-y: 1rem;
  width: min(100%, calc(var(--wide) + var(--stick, 0) * (var(--tight) - var(--wide))));
  padding-left: calc(var(--stick, 0) * var(--pad-x));
  padding-right: calc(var(--stick, 0) * var(--pad-r));
  padding-block: calc(var(--stick, 0) * var(--pad-y));
  background-color: color-mix(in srgb, #FFFFFF calc(var(--stick, 0) * 100%), transparent);
  border: 1px solid color-mix(in srgb, rgba(13, 13, 13, 0.14) calc(var(--stick, 0) * 100%), transparent);
}

.wordmark,
.stop {
  --stick: inherit;
}

.stop {
  opacity: var(--stick, 0);
}
</style>
