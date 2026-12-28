<template>
  <nav class="fixed inset-x-0 top-0 z-30 flex justify-center text-[#0D0D0D]" style="padding: 1.6rem 2rem;">
    <div ref="bar" class="bar flex items-center justify-between gap-4">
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

      <div class="flex items-center" style="gap: 1.2rem;">
        <div class="hidden items-center lg:flex" style="gap: 2.2rem; margin-right: 0.6rem;">
          <a
            href="#featured"
            class="shrink-0 font-normal hover:opacity-60 transition-opacity"
            style="font-size: 1.45rem; line-height: 1.2;"
            @click.prevent="go('featured')"
          >
            {{ navLabels.featured }}
          </a>
          <a
            href="#categories"
            class="shrink-0 font-normal hover:opacity-60 transition-opacity"
            style="font-size: 1.45rem; line-height: 1.2;"
            @click.prevent="go('categories')"
          >
            {{ navLabels.categories }}
          </a>
          <a
            :href="galleryHref"
            class="shrink-0 font-normal hover:opacity-60 transition-opacity"
            style="font-size: 1.45rem; line-height: 1.2;"
          >
            {{ navLabels.sphere }}
          </a>
        </div>

        <!-- Klasik / Tesettür Toggle matching Randevu Al height & clip-path animation -->
        <div class="hidden md:flex items-center" style="gap: 0.45rem;" role="group" :aria-label="navLabels.classic">
          <site-button
            compact
            :label="navLabels.classic"
            :variant="activeLine === 'classic' ? 'dark' : 'light'"
            glyph="+"
            @click="$emit('change-line', 'classic')"
          />
          <site-button
            compact
            :label="navLabels.modest"
            :variant="activeLine === 'modest' ? 'dark' : 'light'"
            glyph="+"
            @click="$emit('change-line', 'modest')"
          />
        </div>

        <!-- Clear ARA (Search) Button matching Randevu Al height & animation -->
        <site-button
          compact
          :label="navLabels.search"
          variant="light"
          glyph="⌕"
          data-spotlight-trigger
          :data-spotlight-locale="locale"
          :aria-label="navLabels.search"
        />

        <!-- Side Menu / Language Switcher Trigger -->
        <site-button
          compact
          :label="navLabels.menu"
          variant="light"
          :glyph="menuOpen ? '✕' : '☰'"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        />

        <site-button
          compact
          :label="navLabels.appointment"
          :to="whatsappUrl"
          :external="true"
          class="hidden sm:flex"
        />
      </div>
    </div>
  </nav>

  <!-- Expandable Atelier Side Menu (Categories, Line Switcher, TR/EN/ES Language Switcher) -->
  <Teleport to="body">
    <div
      v-if="menuOpen"
      data-lenis-prevent
      class="fixed inset-0 z-[80] flex justify-end bg-[#0D0D0D]/55 backdrop-blur-sm"
      @click.self="menuOpen = false"
    >
      <aside
        data-lenis-prevent
        class="h-dvh w-full max-w-[420px] overflow-y-auto border-l border-[#0D0D0D] bg-[#FAF8F5] text-[#0D0D0D] flex flex-col justify-between"
        style="padding: 28px; gap: 28px;"
      >
        <div class="flex flex-col" style="gap: 24px;">
          <div class="flex items-center justify-between border-b border-[rgba(13,13,13,0.14)] pb-4">
            <span class="paper-cinzel text-[16px] tracking-[0.16em]" :lang="locale">
              {{ locale === 'tr' ? 'MİNA LİDYA' : 'MINA LIDYA' }}
            </span>
            <button
              type="button"
              class="ml-btn ml-btn--light"
              style="height: 36px; padding: 0 12px; gap: 12px;"
              @click="menuOpen = false"
            >
              <span>✕</span>
              <span class="ml-btn__glyph" aria-hidden="true">✕</span>
              <span class="ml-btn__face" aria-hidden="true">
                <span class="ml-btn__rider" style="padding: 0 12px; gap: 12px;">
                  <span>✕</span>
                  <span class="ml-btn__glyph">✕</span>
                </span>
              </span>
              <span class="ml-btn__border" aria-hidden="true" />
            </button>
          </div>

          <nav class="flex flex-col border-b border-[rgba(13,13,13,0.12)] pb-5" style="gap: 12px;">
            <a
              href="#featured"
              class="font-serif text-[26px] leading-tight hover:text-[#C5A880] transition-colors"
              @click.prevent="go('featured'); menuOpen = false"
            >
              {{ navLabels.featured }}
            </a>
            <a
              href="#categories"
              class="font-serif text-[26px] leading-tight hover:text-[#C5A880] transition-colors"
              @click.prevent="go('categories'); menuOpen = false"
            >
              {{ navLabels.categories }}
            </a>
            <a
              :href="galleryHref"
              class="font-serif text-[26px] leading-tight hover:text-[#C5A880] transition-colors"
            >
              {{ navLabels.sphere }} ↗
            </a>
          </nav>

          <!-- Line Switcher inside Side Menu -->
          <div class="flex flex-col" style="gap: 10px;">
            <p class="text-[11px] uppercase tracking-[0.16em] text-[#0D0D0D]/60">
              {{ navLabels.classic }} / {{ navLabels.modest }}
            </p>
            <div class="grid grid-cols-2" style="gap: 8px;">
              <button
                type="button"
                class="ml-btn w-full"
                :class="activeLine === 'classic' ? '' : 'ml-btn--light'"
                @click="$emit('change-line', 'classic')"
              >
                <span>{{ navLabels.classic }}</span>
                <span class="ml-btn__glyph" aria-hidden="true">+</span>
                <span class="ml-btn__face" aria-hidden="true">
                  <span class="ml-btn__rider">
                    <span>{{ navLabels.classic }}</span>
                    <span class="ml-btn__glyph">+</span>
                  </span>
                </span>
                <span class="ml-btn__border" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="ml-btn w-full"
                :class="activeLine === 'modest' ? '' : 'ml-btn--light'"
                @click="$emit('change-line', 'modest')"
              >
                <span>{{ navLabels.modest }}</span>
                <span class="ml-btn__glyph" aria-hidden="true">+</span>
                <span class="ml-btn__face" aria-hidden="true">
                  <span class="ml-btn__rider">
                    <span>{{ navLabels.modest }}</span>
                    <span class="ml-btn__glyph">+</span>
                  </span>
                </span>
                <span class="ml-btn__border" aria-hidden="true" />
              </button>
            </div>
          </div>

          <!-- Language Switcher inside Side Menu Drawer -->
          <div class="flex flex-col border-t border-[rgba(13,13,13,0.12)] pt-5" style="gap: 10px;">
            <p class="text-[11px] uppercase tracking-[0.16em] text-[#0D0D0D]/60">
              {{ navLabels.language }}
            </p>
            <div class="grid grid-cols-3" style="gap: 8px;">
              <a
                v-for="loc in locales"
                :key="loc.code"
                :href="loc.href"
                class="ml-btn w-full"
                :class="loc.code === locale ? '' : 'ml-btn--light'"
                style="padding: 0 12px; gap: 8px;"
                @click="saveManualLocalePreference(loc.code)"
              >
                <span>{{ loc.label }}</span>
                <span class="ml-btn__glyph" aria-hidden="true">↗</span>
                <span class="ml-btn__face" aria-hidden="true">
                  <span class="ml-btn__rider" style="padding: 0 12px; gap: 8px;">
                    <span>{{ loc.label }}</span>
                    <span class="ml-btn__glyph">↗</span>
                  </span>
                </span>
                <span class="ml-btn__border" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div class="flex flex-col border-t border-[rgba(13,13,13,0.12)] pt-5" style="gap: 10px;">
          <button
            type="button"
            data-spotlight-trigger
            :data-spotlight-locale="locale"
            class="ml-btn ml-btn--light w-full"
            @click="menuOpen = false"
          >
            <span>{{ navLabels.search }}</span>
            <span class="ml-btn__glyph" aria-hidden="true">⌕</span>
            <span class="ml-btn__face" aria-hidden="true">
              <span class="ml-btn__rider">
                <span>{{ navLabels.search }}</span>
                <span class="ml-btn__glyph">⌕</span>
              </span>
            </span>
            <span class="ml-btn__border" aria-hidden="true" />
          </button>

          <a :href="whatsappUrl" target="_blank" rel="noreferrer" class="ml-btn w-full">
            <span>{{ navLabels.appointment }}</span>
            <span class="ml-btn__glyph" aria-hidden="true">+</span>
            <span class="ml-btn__face" aria-hidden="true">
              <span class="ml-btn__rider">
                <span>{{ navLabels.appointment }}</span>
                <span class="ml-btn__glyph">+</span>
              </span>
            </span>
            <span class="ml-btn__border" aria-hidden="true" />
          </a>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Spring } from '@domgl/motion';
import SiteButton from './SiteButton.vue';
import { getScrollY, onWrite, scrollToTarget } from './runtime';
import { BRAND_LOGO_PATH, BRAND_LOGO_VIEWBOX } from '../../lib/brand-logo';
import { saveManualLocalePreference } from '../../lib/locale-pref';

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
    menu: string;
    language: string;
  };
}>();

defineEmits<{
  (e: 'change-line', line: 'classic' | 'modest'): void;
}>();

const ON = 60;
const OFF = 20;

const bar = ref<HTMLElement | null>(null);
const menuOpen = ref(false);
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
  --tight: 118rem;
  --pad-x: 2rem;
  --pad-r: 1.2rem;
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
