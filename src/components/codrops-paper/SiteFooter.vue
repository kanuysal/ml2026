<template>
  <footer id="contact" class="relative flex w-full flex-col items-start overflow-hidden" style="padding-inline: clamp(2rem, 8vw, 12rem);">
    <div class="h-px w-full shrink-0 bg-[rgba(13,13,13,0.12)]" />

    <div ref="inner" class="flex w-full flex-col items-start will-change-transform">
      <div class="flex w-full flex-col items-start justify-between md:flex-row" style="gap: 6rem; padding-top: 8rem; padding-bottom: 6rem;">
        <div class="flex flex-wrap items-start md:flex-nowrap" style="gap: 4rem 8rem;">
          <div v-for="group in groups" :key="group.title" class="flex flex-col items-start" style="gap: 2.5rem;">
            <gl-text
              tag="span"
              class="paper-mono shrink-0 font-normal uppercase text-[#0D0D0D]/60"
              style="font-size: 1.2rem; line-height: 1;"
            >
              {{ group.title }}
            </gl-text>

            <div class="flex flex-col items-start" style="gap: 1.4rem;">
              <a
                v-for="link in group.links"
                :key="link.label"
                :href="link.href"
                :target="link.external ? '_blank' : undefined"
                :rel="link.external ? 'noreferrer' : undefined"
                class="paper-mono shrink-0 font-normal uppercase text-[#0D0D0D] transition-opacity duration-350 ease-out hover:opacity-60"
                style="font-size: 1.2rem; line-height: 1;"
              >
                {{ link.label }}
              </a>
            </div>
          </div>
        </div>

        <div class="flex w-full max-w-[40rem] shrink-0 flex-col items-start" style="gap: 2rem;">
          <gl-text tag="p" class="paper-mono font-normal uppercase" style="font-size: 1.2rem; line-height: 1.25;">
            {{ heritageLine }}
          </gl-text>

          <gl-text tag="p" class="paper-mono font-normal uppercase text-[#0D0D0D]/60" style="font-size: 1.15rem; line-height: 1.25;">
            2026 © MINA LIDYA HAUTE COUTURE · {{ rightsLine }}
          </gl-text>

          <site-button :label="ctaLabel" :to="whatsappUrl" :external="true" />

          <div class="flex flex-wrap items-center pt-2" style="gap: 0.6rem;">
            <span class="paper-mono uppercase text-[#0D0D0D]/55" style="font-size: 1.05rem;">
              {{ languageLabel }}:
            </span>
            <a
              v-for="loc in locales"
              :key="loc.code"
              :href="loc.href"
              class="paper-mono border px-2.5 py-1 uppercase transition-colors"
              style="font-size: 1.05rem;"
              :class="loc.code === locale ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]' : 'border-[rgba(13,13,13,0.2)] text-[#0D0D0D] hover:border-[#0D0D0D]'"
              @click="saveManualLocalePreference(loc.code)"
            >
              {{ loc.label }}
            </a>
          </div>
        </div>
      </div>

      <div class="mt-2 flex items-center justify-between w-full gap-4">
        <svg
          :viewBox="BRAND_LOGO_VIEWBOX"
          fill="currentColor"
          aria-hidden="true"
          class="shrink-0 text-[#0D0D0D]"
          style="width: clamp(2.8rem, 4vw, 4.4rem); height: auto;"
        >
          <g transform="translate(0,426) scale(0.1,-0.1)">
            <path :d="BRAND_LOGO_PATH" />
          </g>
        </svg>

        <gl-text
          ref="mark"
          tag="span"
          reveal="enter"
          mode="mark"
          :duration="1.5"
          :stagger="0.1"
          :lang="locale"
          class="paper-cinzel w-full flex-1 font-medium whitespace-pre"
          style="font-size: 10rem; line-height: 1; letter-spacing: 0.03em;"
        >
          {{ masthead }}
        </gl-text>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { fontsReady, useDomGl } from '@lama/domgl';
import SiteButton from './SiteButton.vue';
import { onWrite } from './runtime';
import { BRAND_LOGO_PATH, BRAND_LOGO_VIEWBOX } from '../../lib/brand-logo';
import { saveManualLocalePreference } from '../../lib/locale-pref';

export interface FooterGroup {
  title: string;
  links: Array<{ label: string; href: string; external?: boolean }>;
}

const props = defineProps<{
  locale: string;
  locales: Array<{ code: string; label: string; href: string }>;
  languageLabel: string;
  groups: FooterGroup[];
  heritageLine: string;
  rightsLine: string;
  ctaLabel: string;
  whatsappUrl: string;
}>();

const masthead = computed(() =>
  props.locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'Mina Lidya'.toUpperCase()
);

const MARK = /* wgsl */ `
	let t = expo(seq(g, g.at, g.index * 0.6));
	let lh = g.lineBottom - g.lineTop;
	r.offset = vec2f(0.0, (1.0 - t) * lh);
	let open = smoothstep(0.85, 1.0, t) * lh;
	r.mask = vec2f(g.lineTop - open, g.lineBottom + open);
`;

const gl = useDomGl();
const mark = ref<{ $el: HTMLElement } | HTMLElement | null>(null);
const inner = ref<HTMLElement | null>(null);

const LIFT = 42;

const lift = () => {
  const el = inner.value;
  const box = el?.parentElement;
  if (!el || !box) return;
  const rect = box.getBoundingClientRect();
  const vh = window.innerHeight;
  if (!rect.height) return;
  const p = Math.min(1, Math.max(0, (vh - rect.top) / rect.height));
  el.style.transform = `translate3d(0, ${-(1 - p) * LIFT}%, 0)`;
};

const fit = () => {
  const node = mark.value;
  const el = (node && '$el' in node ? node.$el : node) as HTMLElement | null;
  const box = el?.parentElement;
  if (!el || !box) return;
  const pad = getComputedStyle(box);
  const target =
    el.clientWidth ||
    box.clientWidth - Number.parseFloat(pad.paddingLeft) - Number.parseFloat(pad.paddingRight);
  const text = el.textContent?.trim();
  if (!target || !text) return;
  const css = getComputedStyle(el);
  const at = Number.parseFloat(css.fontSize) || 1;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return;
  ctx.font = `${css.fontWeight} ${at}px ${css.fontFamily}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = css.letterSpacing;
  const m = ctx.measureText(text);
  const bearing = -m.actualBoundingBoxLeft;
  const ink = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
  if (!(ink > 0)) return;
  const size = (at * target) / ink;
  el.style.fontSize = `${size}px`;
  el.style.marginLeft = `${(-bearing * size) / at}px`;
};

let frame = 0;
const onResize = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(fit);
};

let unWrite: (() => void) | null = null;
let unReveal: (() => void) | null = null;
let alive = true;

onMounted(async () => {
  await nextTick();
  if (!alive) return;
  unReveal = watch(
    gl,
    (ctx) => {
      ctx?.gl.defineReveal('mark', { unit: 'glyph', code: MARK });
    },
    { immediate: true }
  );
  lift();
  unWrite = onWrite(lift);
  await fontsReady();
  if (!alive) return;
  fit();
  window.addEventListener('resize', onResize);
  document.fonts?.addEventListener('loadingdone', onResize);
});

onBeforeUnmount(() => {
  alive = false;
  cancelAnimationFrame(frame);
  window.removeEventListener('resize', onResize);
  document.fonts?.removeEventListener('loadingdone', onResize);
  unWrite?.();
  unReveal?.();
});
</script>
