<template>
  <dom-gl
    :options="{ velocity: getVelocity, host, scroll, glyphs: '/glyphs/', textures: { minCompressed: 800 } }"
    basis="/_domgl/basis/"
    :pad="pad"
    :tick="onTick"
  >
    <gl-fluid v-if="fluid" mode="text" :size="fluidSize" />

    <site-paper />

    <div ref="scrollRoot" class="scroll-root">
      <div ref="content" class="scroll-content">
        <site-nav
          :locale="locale"
          :home-path="homePath"
          :gallery-href="activeGalleryHref"
          :whatsapp-url="whatsappUrl"
          :active-line="activeLine"
          :locales="locales"
          :nav-labels="copy.nav"
          @change-line="switchLine"
        />

        <site-curtain />

        <main class="relative [--gl-warp-size:14rem] [--gl-warp-speed:1]">
          <gl-solid ground class="bg-[#FAF8F5]" />

          <hero-block
            ref="hero"
            :locale="locale"
            :active-line="activeLine"
            :hero-subline="copy.heroSubline"
            :classic-label="copy.nav.classic"
            :modest-label="copy.nav.modest"
            :classic-count="classicCount"
            :modest-count="modestCount"
            @change-line="switchLine"
          />

          <featured-panel
            :from="band"
            :marquee-text="copy.featuredMarquee"
            :items="activeFeatured"
            :runway-label="copy.runwayLabel"
          />

          <seam-band />

          <culture-section
            :eyebrow="copy.categoriesEyebrow"
            :headline="copy.categoriesHeadline"
            :description="copy.categoriesDescription"
            :script-slogan="copy.scriptSlogan"
            :cta-label="copy.categoriesCta"
            :sphere-href="activeGalleryHref"
            :categories="activeCategories"
          />

          <testimonials-section
            :eyebrow="copy.testimonialsEyebrow"
            :marquee-text="copy.testimonialsMarquee"
            :quotes="quotes"
            :reviews-url="reviewsUrl"
            :write-review-url="writeReviewUrl"
            :read-all-label="copy.readAllReviewsLabel"
            :write-label="copy.writeReviewLabel"
          />

          <site-footer
            :locale="locale"
            :locales="locales"
            :language-label="copy.nav.language"
            :groups="footerGroups"
            :heritage-line="copy.heritageLine"
            :rights-line="copy.rightsLine"
            :cta-label="copy.nav.appointment"
            :whatsapp-url="whatsappUrl"
          />
        </main>
      </div>
    </div>
  </dom-gl>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useDomGl } from '@lama/domgl';
import SitePaper from './SitePaper.vue';
import SiteNav from './SiteNav.vue';
import SiteCurtain from './SiteCurtain.vue';
import HeroBlock from './HeroBlock.vue';
import FeaturedPanel from './FeaturedPanel.vue';
import SeamBand from './SeamBand.vue';
import CultureSection from './CultureSection.vue';
import TestimonialsSection, { type BridalQuote } from './TestimonialsSection.vue';
import SiteFooter, { type FooterGroup } from './SiteFooter.vue';
import type { FeaturedPaperItem } from './FeaturedGrid.vue';
import type { CategoryTile } from './CultureRow.vue';
import {
  configureMobileHeroMotion,
  getScrollY,
  getVelocity,
  initPaperRuntime,
  isMouseMode,
  onTick,
  onWrite,
  type MobileHeroMotionMode,
} from './runtime';
import { readStoredLine, setActiveCoutureLine, type ActiveCoutureLine } from '../../lib/line-state';
import rawSiteConfig from '../../data/site-config.json';

export interface CodropsHomeProps {
  locale: string;
  homePath: string;
  galleryBase: string;
  whatsappUrl: string;
  reviewsUrl: string;
  writeReviewUrl: string;
  locales: Array<{ code: string; label: string; href: string }>;
  classicCount: number;
  modestCount: number;
  classicFeatured: FeaturedPaperItem[];
  modestFeatured: FeaturedPaperItem[];
  classicCategories: CategoryTile[];
  modestCategories: CategoryTile[];
  quotes: BridalQuote[];
  footerGroups: FooterGroup[];
  copy: {
    nav: {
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
    heroSubline: string;
    featuredMarquee: string;
    runwayLabel: string;
    categoriesEyebrow: string;
    categoriesHeadline: string;
    categoriesDescription: string;
    scriptSlogan: string;
    categoriesCta: string;
    testimonialsEyebrow: string;
    testimonialsMarquee: string;
    readAllReviewsLabel: string;
    writeReviewLabel: string;
    heritageLine: string;
    rightsLine: string;
  };
}

const props = defineProps<CodropsHomeProps>();

initPaperRuntime();
const configuredMotion = (
  rawSiteConfig as { displayPreferences?: { mobileHeroMotion?: MobileHeroMotionMode } }
).displayPreferences?.mobileHeroMotion;
configureMobileHeroMotion(configuredMotion ?? 'auto');

const mouse = isMouseMode();
const fluid = ref(false);
const fluidSize = mouse ? 0.08 : 0.065;
const pad = ref(mouse ? 0 : Math.round(window.innerHeight * 0.25));
const gl = useDomGl();

const activeLine = ref<ActiveCoutureLine>(readStoredLine('classic'));
const switchLine = (line: ActiveCoutureLine) => {
  activeLine.value = line;
  setActiveCoutureLine(line);
};

const activeFeatured = computed(() =>
  activeLine.value === 'modest' ? props.modestFeatured : props.classicFeatured
);
const activeCategories = computed(() =>
  activeLine.value === 'modest' ? props.modestCategories : props.classicCategories
);
const activeGalleryHref = computed(() => {
  const firstCat = activeCategories.value[0]?.slug ?? 'gelinlik';
  return `${props.galleryBase}?line=${activeLine.value}&category=${encodeURIComponent(firstCat)}`;
});

const stage = !mouse ? document.createElement('div') : null;
if (stage) {
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;will-change:transform';
}
const host = stage ?? undefined;
const scroll = mouse ? undefined : () => ({ x: 0, y: getScrollY() });

let unWrite: (() => void) | null = null;
const scrollRoot = ref<HTMLElement | null>(null);
const content = ref<HTMLElement | null>(null);
const hero = ref<{ band: HTMLElement | null } | null>(null);
const band = computed(() => hero.value?.band ?? null);

const onLineEvent = (e: Event) => {
  const next = (e as CustomEvent<{ line: ActiveCoutureLine }>).detail.line;
  activeLine.value = next;
};
let cleanupResize: (() => void) | null = null;

onMounted(() => {
  fluid.value = true;
  window.addEventListener('ml:line-change', onLineEvent);
  void document.fonts?.ready.then(() => {
    window.dispatchEvent(new Event('resize'));
  });

  if (!stage) return;
  content.value?.prepend(stage);

  let base = 0;
  const measure = () => {
    pad.value = Math.round(window.innerHeight * 0.25);
    scrollRoot.value?.style.setProperty('--pad', `${pad.value}px`);
    const el = content.value;
    base = el ? el.getBoundingClientRect().top + getScrollY() : 0;
  };

  const place = () => {
    const el = content.value;
    const core = gl.value?.gl.core;
    if (!el) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ch = h + pad.value * 2;
    const top = getScrollY();
    const y = Math.min(Math.max(top - pad.value, 0), Math.max(0, el.offsetHeight - ch));
    stage.style.width = `${w}px`;
    stage.style.height = `${ch}px`;
    stage.style.transform = `translate3d(0, ${Math.round(y - base)}px, 0)`;
    if (core) core.originY = Math.round(y) - top;
  };

  measure();
  place();
  unWrite = onWrite(place);
  window.addEventListener('resize', measure);
  cleanupResize = () => window.removeEventListener('resize', measure);
});

onBeforeUnmount(() => {
  window.removeEventListener('ml:line-change', onLineEvent);
  cleanupResize?.();
  unWrite?.();
});
</script>