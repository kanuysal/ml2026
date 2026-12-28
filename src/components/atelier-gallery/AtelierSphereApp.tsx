import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import rawSiteConfig from '../../data/site-config.json';
import { BRAND_LOGO_PATH, BRAND_LOGO_VIEWBOX } from '../../lib/brand-logo';
import { readStoredLine, setActiveCoutureLine, type ActiveCoutureLine } from '../../lib/line-state';
import { saveManualLocalePreference } from '../../lib/locale-pref';
import { AtelierButton } from './AtelierButton';
import { SphereGallery, type SphereOrientationSnapshot } from './sphere-gallery';
import { TextRoll } from './text-roll';
import { PlusIcon, useLocalTime } from './ui-primitives';
import { WebglProvider } from './webgl-provider';

const SPHERE_SESSION_KEY = 'ml_sphere_return_v1';
const MOBILE_BREAKPOINT_PX = 650;

type DefaultCollectionViewPref = 'auto' | 'sphere' | 'grid';

const CONFIGURED_DEFAULT_VIEW: DefaultCollectionViewPref =
  (rawSiteConfig as { displayPreferences?: { defaultCollectionView?: DefaultCollectionViewPref } })
    .displayPreferences?.defaultCollectionView ?? 'grid';

function detectDefaultGridMode(): boolean {
  if (CONFIGURED_DEFAULT_VIEW === 'grid') return true;
  if (CONFIGURED_DEFAULT_VIEW === 'sphere') return false;
  if (typeof window === 'undefined') return false;
  return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`).matches;
}

interface SphereReturnSession {
  line: ActiveCoutureLine;
  category: string;
  fabric: string;
  runwayOnly: boolean;
  gridMode: boolean;
  focusedSlug: string | null;
  orientation: SphereOrientationSnapshot | null;
  scrollY: number;
  returningFromProduct: boolean;
  ts: number;
}

function readSphereSession(): SphereReturnSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SPHERE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SphereReturnSession;
    if (Date.now() - (parsed.ts || 0) > 1000 * 60 * 30) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSphereSession(patch: Partial<SphereReturnSession>): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readSphereSession() ?? {
      line: 'classic' as ActiveCoutureLine,
      category: 'gelinlik',
      fabric: '',
      runwayOnly: false,
      gridMode: detectDefaultGridMode(),
      focusedSlug: null,
      orientation: null,
      scrollY: 0,
      returningFromProduct: false,
      ts: Date.now(),
    };
    const next: SphereReturnSession = {
      ...current,
      ...patch,
      ts: Date.now(),
    };
    window.sessionStorage.setItem(SPHERE_SESSION_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export interface AtelierGalleryProduct {
  slug: string;
  code: string;
  title: string;
  line: 'classic' | 'modest' | 'both';
  modestCompatible: boolean;
  lineLabel: string;
  categories: string[];
  fabrics: string[];
  fabricDisplay: string;
  silhouetteDisplay: string;
  thumbImage: string;
  coverImage: string;
  hasRunway: boolean;
  url: string;
}

export interface AtelierGalleryCategory {
  slug: string;
  label: string;
  modestLabel: string;
}

export interface AtelierSphereAppProps {
  locale: string;
  homeHref: string;
  whatsappUrl: string;
  locales: Array<{ code: string; label: string; href: string }>;
  items: AtelierGalleryProduct[];
  categories: AtelierGalleryCategory[];
  fabricOptions: Array<{ key: string; label: string }>;
  labels: {
    atelier: string;
    classic: string;
    modest: string;
    filterTrigger: string;
    filterClose: string;
    lineLabel: string;
    filterClassic: string;
    filterModest: string;
    categoryLabel: string;
    fabricLabel: string;
    allFabrics: string;
    runwayOnly: string;
    gownsUnit: string;
    openMagazine: string;
    runwayBadge: string;
    viewGrid: string;
    viewSphere: string;
    quote: string;
    emptyState: string;
    searchLabel?: string;
    languageLabel?: string;
    viewModeLabel?: string;
  };
}

export function AtelierSphereApp({
  locale,
  homeHref,
  locales,
  items,
  categories,
  fabricOptions,
  labels,
}: AtelierSphereAppProps) {
  const time = useLocalTime();
  const initialSession = useMemo(() => readSphereSession(), []);
  const hasExplicitCategoryParam = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).has('category');
  }, []);

  const isRestoringFromProduct = Boolean(initialSession?.returningFromProduct);

  const [activeLine, setActiveLine] = useState<ActiveCoutureLine>(() => {
    if (typeof window !== 'undefined') {
      const qLine = new URLSearchParams(window.location.search).get('line');
      if (qLine === 'classic' || qLine === 'modest') return qLine;
    }
    if (isRestoringFromProduct && initialSession?.line) return initialSession.line;
    return readStoredLine('classic');
  });

  const [activeCategory, setActiveCategory] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('category');
      if (p) return p;
    }
    if ((isRestoringFromProduct || !hasExplicitCategoryParam) && initialSession?.category) {
      return initialSession.category;
    }
    return categories[0]?.slug ?? 'gelinlik';
  });

  const [activeFabric, setActiveFabric] = useState<string>(() =>
    isRestoringFromProduct ? initialSession?.fabric ?? '' : ''
  );
  const [runwayOnly, setRunwayOnly] = useState<boolean>(() =>
    isRestoringFromProduct ? Boolean(initialSession?.runwayOnly) : false
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [gridMode, setGridMode] = useState<boolean>(() => {
    if (isRestoringFromProduct && typeof initialSession?.gridMode === 'boolean') {
      return initialSession.gridMode;
    }
    return detectDefaultGridMode();
  });
  const [skipReveal, setSkipReveal] = useState<boolean>(isRestoringFromProduct);
  const orientationRef = useRef<SphereOrientationSnapshot | null>(
    isRestoringFromProduct ? initialSession?.orientation ?? null : null
  );

  useEffect(() => {
    const onLineChange = (e: Event) => {
      const next = (e as CustomEvent<{ line: ActiveCoutureLine }>).detail.line;
      setActiveLine(next);
    };
    window.addEventListener('ml:line-change', onLineChange);
    return () => window.removeEventListener('ml:line-change', onLineChange);
  }, []);

  const matchesLine = useCallback(
    (p: AtelierGalleryProduct, line: ActiveCoutureLine) =>
      line === 'modest'
        ? p.line === 'modest' || p.line === 'both' || p.modestCompatible
        : p.line === 'classic' || p.line === 'both',
    []
  );

  const availableCategories = useMemo(() => {
    const linePool = items.filter((p) => matchesLine(p, activeLine));
    return categories
      .map((c) => ({
        ...c,
        displayLabel: activeLine === 'modest' ? c.modestLabel : c.label,
        count: linePool.filter((p) => p.categories.includes(c.slug)).length,
      }))
      .filter((c) => c.count > 0);
  }, [items, categories, activeLine, matchesLine]);

  useEffect(() => {
    if (availableCategories.length > 0 && !availableCategories.some((c) => c.slug === activeCategory)) {
      setActiveCategory(availableCategories[0]!.slug);
    }
  }, [availableCategories, activeCategory]);

  const scopedProducts = useMemo(() => {
    return items.filter((p) => {
      if (!matchesLine(p, activeLine)) return false;
      if (!p.categories.includes(activeCategory)) return false;
      if (activeFabric && !p.fabrics.includes(activeFabric)) return false;
      if (runwayOnly && !p.hasRunway) return false;
      return true;
    });
  }, [items, activeLine, activeCategory, activeFabric, runwayOnly, matchesLine]);

  const restoredIndex = useMemo(() => {
    if (!isRestoringFromProduct || !initialSession?.focusedSlug) return null;
    const idx = scopedProducts.findIndex((p) => p.slug === initialSession.focusedSlug);
    return idx >= 0 ? idx : null;
  }, [isRestoringFromProduct, initialSession, scopedProducts]);

  const [activeIndex, setActiveIndex] = useState<number | null>(restoredIndex);

  useEffect(() => {
    if (isRestoringFromProduct) {
      writeSphereSession({ returningFromProduct: false });
      if (initialSession?.gridMode && initialSession.scrollY > 0) {
        requestAnimationFrame(() => window.scrollTo(0, initialSession.scrollY));
      }
    }
  }, [isRestoringFromProduct, initialSession]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    params.set('line', activeLine);
    params.set('category', activeCategory);
    if (activeFabric) params.set('fabric', activeFabric);
    if (runwayOnly) params.set('runway', '1');
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);

    writeSphereSession({
      line: activeLine,
      category: activeCategory,
      fabric: activeFabric,
      runwayOnly,
      gridMode,
    });
  }, [activeLine, activeCategory, activeFabric, runwayOnly, gridMode]);

  const sphereItems = useMemo(
    () =>
      scopedProducts.map((p) => ({
        src: p.thumbImage || p.coverImage,
        alt: p.title,
      })),
    [scopedProducts]
  );

  const focusedProduct = activeIndex !== null ? scopedProducts[activeIndex] ?? null : null;
  const currentCatMeta = availableCategories.find((c) => c.slug === activeCategory);

  const handleOrientationChange = useCallback((snap: SphereOrientationSnapshot) => {
    orientationRef.current = snap;
  }, []);

  const snapshotBeforeProductNavigate = useCallback(
    (slug: string) => {
      writeSphereSession({
        line: activeLine,
        category: activeCategory,
        fabric: activeFabric,
        runwayOnly,
        gridMode,
        focusedSlug: slug,
        orientation: orientationRef.current,
        scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        returningFromProduct: true,
      });
    },
    [activeLine, activeCategory, activeFabric, runwayOnly, gridMode]
  );

  const switchLine = (line: ActiveCoutureLine) => {
    setSkipReveal(false);
    orientationRef.current = null;
    setActiveLine(line);
    setActiveCoutureLine(line);
    setActiveIndex(null);
  };

  return (
    <div className="relative min-h-dvh w-full bg-[#FAF8F5] text-[#0D0D0D] font-normal text-xs uppercase leading-[1.15em]">
      <nav className="fixed inset-x-0 top-0 z-50 flex flex-wrap items-start justify-between gap-3 px-4 pt-3 pb-10 bg-gradient-to-b from-[#FAF8F5] via-[#FAF8F5]/90 to-transparent">
        <div className="flex items-center gap-2.5">
          <a
            href={homeHref}
            className="w-fit inline-flex items-center gap-1.5 hover:bg-[#0D0D0D] hover:text-[#FAF8F5] px-1.5 py-2 transition-colors font-normal"
          >
            <svg viewBox={BRAND_LOGO_VIEWBOX} fill="currentColor" aria-hidden="true" className="w-3.5 h-4 shrink-0">
              <g transform="translate(0,426) scale(0.1,-0.1)">
                <path d={BRAND_LOGO_PATH} />
              </g>
            </svg>
            <TextRoll mode="group">Mina Lidya</TextRoll>
            <span aria-hidden="true" className="inline-block rotate-45">
              ↑
            </span>
          </a>
          <AtelierButton
            compact
            label={gridMode ? labels.viewSphere : labels.viewGrid}
            variant={gridMode ? 'light' : 'dark'}
            glyph={gridMode ? '✦' : '▦'}
            onClick={() => setGridMode((v) => !v)}
          />
        </div>

        <PlusIcon className="hidden lg:block self-center opacity-50" />

        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5">
            <AtelierButton
              compact
              label={labels.classic}
              variant={activeLine === 'classic' ? 'dark' : 'light'}
              glyph="+"
              onClick={() => switchLine('classic')}
            />
            <AtelierButton
              compact
              label={labels.modest}
              variant={activeLine === 'modest' ? 'dark' : 'light'}
              glyph="+"
              onClick={() => switchLine('modest')}
            />
          </div>
          <p className="text-[#0D0D0D]/70 font-normal text-[11px] tracking-[0.12em] truncate">
            {currentCatMeta?.displayLabel ?? activeCategory} · {String(scopedProducts.length).padStart(2, '0')}
          </p>
        </div>

        <PlusIcon className="hidden lg:block self-center opacity-50" />

        <div className="flex items-center gap-1.5">
          <AtelierButton
            compact
            label={labels.searchLabel ?? 'ARA'}
            variant="light"
            glyph="⌕"
            dataSpotlightTrigger
            dataSpotlightLocale={locale}
          />
          <AtelierButton
            compact
            label={drawerOpen ? labels.filterClose : labels.filterTrigger}
            variant="dark"
            glyph={drawerOpen ? '✕' : '☰'}
            ariaExpanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
          />
          <span className="hidden xl:inline opacity-50 pl-1 font-normal">{time}</span>
        </div>
      </nav>

      {drawerOpen && (
        <aside
          data-lenis-prevent
          className="fixed top-0 right-0 z-50 h-dvh w-full max-w-md overflow-y-auto border-l border-[#0D0D0D] bg-[#FAF8F5]/95 p-6 backdrop-blur-md text-[#0D0D0D]"
        >
          <div className="flex items-center justify-between border-b border-[rgba(13,13,13,0.12)] pb-4">
            <span className="font-mono text-[11px] font-normal tracking-[0.16em]">
              01 // {labels.filterTrigger}
            </span>
            <AtelierButton
              compact
              label={labels.filterClose}
              variant="light"
              glyph="✕"
              onClick={() => setDrawerOpen(false)}
            />
          </div>

          <div className="mt-6">
            <p className="font-mono text-[10px] font-normal tracking-[0.18em] opacity-60 mb-2">
              {labels.viewModeLabel ?? 'GÖRÜNÜM MODU'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <AtelierButton
                compact
                label={labels.viewGrid}
                variant={gridMode ? 'dark' : 'light'}
                glyph="▦"
                className="w-full"
                onClick={() => {
                  setGridMode(true);
                  setDrawerOpen(false);
                }}
              />
              <AtelierButton
                compact
                label={labels.viewSphere}
                variant={!gridMode ? 'dark' : 'light'}
                glyph="✦"
                className="w-full"
                onClick={() => {
                  setGridMode(false);
                  setDrawerOpen(false);
                }}
              />
            </div>
          </div>

          <div className="mt-6">
            <p className="font-mono text-[10px] font-normal tracking-[0.18em] opacity-60 mb-2">
              {labels.lineLabel}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <AtelierButton
                compact
                label={labels.filterClassic}
                variant={activeLine === 'classic' ? 'dark' : 'light'}
                glyph="+"
                className="w-full"
                onClick={() => switchLine('classic')}
              />
              <AtelierButton
                compact
                label={labels.filterModest}
                variant={activeLine === 'modest' ? 'dark' : 'light'}
                glyph="+"
                className="w-full"
                onClick={() => switchLine('modest')}
              />
            </div>
          </div>

          <div className="mt-8">
            <p className="font-mono text-[10px] tracking-[0.2em] opacity-60 mb-2">
              {labels.categoryLabel}
            </p>
            <div className="border-t border-[rgba(13,13,13,0.12)]">
              {availableCategories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => {
                    setSkipReveal(false);
                    orientationRef.current = null;
                    setActiveCategory(cat.slug);
                    setActiveIndex(null);
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between border-b border-[rgba(13,13,13,0.12)] px-3 py-3 text-left cursor-pointer ${
                    cat.slug === activeCategory
                      ? 'bg-[#0D0D0D] text-[#FAF8F5]'
                      : 'hover:bg-[#F3EFEA]'
                  }`}
                >
                  <span className="font-serif text-lg tracking-[0.04em]">{cat.displayLabel}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    {String(cat.count).padStart(2, '0')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 space-y-4 border-t border-[rgba(13,13,13,0.12)] pt-6">
            <div>
              <label
                htmlFor="atelier-fabric"
                className="block font-mono text-[10px] tracking-[0.2em] opacity-60 mb-2"
              >
                {labels.fabricLabel}
              </label>
              <select
                id="atelier-fabric"
                value={activeFabric}
                onChange={(e) => {
                  setSkipReveal(false);
                  orientationRef.current = null;
                  setActiveFabric(e.target.value);
                  setActiveIndex(null);
                }}
                className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-3 py-2.5 font-mono text-xs"
              >
                <option value="">{labels.allFabrics}</option>
                {fabricOptions.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between border border-[rgba(13,13,13,0.15)] p-3 cursor-pointer">
              <span className="font-mono text-[11px] font-normal">{labels.runwayOnly}</span>
              <input
                type="checkbox"
                checked={runwayOnly}
                onChange={(e) => {
                  setSkipReveal(false);
                  orientationRef.current = null;
                  setRunwayOnly(e.target.checked);
                  setActiveIndex(null);
                }}
                className="h-4 w-4 accent-[#0D0D0D]"
              />
            </label>

            {/* Language Switcher inside Filter & Category Side Menu */}
            <div className="border-t border-[rgba(13,13,13,0.12)] pt-5">
              <p className="font-mono text-[10px] font-normal tracking-[0.18em] opacity-60 mb-2">
                {labels.languageLabel ?? 'DİL SEÇİMİ'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {locales.map((l) => (
                  <AtelierButton
                    key={l.code}
                    compact
                    label={l.label}
                    href={l.href}
                    variant={l.code === locale ? 'dark' : 'light'}
                    glyph="↗"
                    className="w-full"
                    onClick={() => saveManualLocalePreference(l.code)}
                  />
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {!gridMode ? (
        <>
          <WebglProvider>
            {sphereItems.length > 0 ? (
              <SphereGallery
                key={`${activeLine}-${activeCategory}-${activeFabric}-${runwayOnly}`}
                lensBlur={0.26}
                reveal={!skipReveal}
                initialActiveTile={restoredIndex}
                initialOrientation={orientationRef.current}
                onOrientationChange={handleOrientationChange}
                items={sphereItems}
                onActiveChange={setActiveIndex}
                className="fixed inset-0"
              />
            ) : (
              <div className="fixed inset-0 flex items-center justify-center p-6">
                <p className="border border-[#0D0D0D] bg-[#F3EFEA] px-6 py-4 font-mono text-xs font-normal">
                  {labels.emptyState}
                </p>
              </div>
            )}
          </WebglProvider>

          {focusedProduct === null && (
            <h1 className="fixed inset-0 z-10 flex items-center justify-center gap-2.5 pointer-events-none leading-none">
              <svg
                viewBox={BRAND_LOGO_VIEWBOX}
                fill="currentColor"
                aria-hidden="true"
                className="w-7 h-9 text-[#0D0D0D] opacity-90 drop-shadow-[0_1px_12px_rgba(250,248,245,0.9)]"
              >
                <g transform="translate(0,426) scale(0.1,-0.1)">
                  <path d={BRAND_LOGO_PATH} />
                </g>
              </svg>
              <span
                lang={locale}
                className="text-xl sm:text-2xl tracking-[0.22em] font-medium text-[#0D0D0D]"
                style={{ fontFamily: "'Cinzel', 'Cormorant Garamond', Georgia, serif" }}
              >
                {locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'Mina Lidya'.toUpperCase()}
              </span>
            </h1>
          )}

          <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 pt-16 pb-5 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5]/80 to-transparent px-4">
            {focusedProduct ? (
              <div className="pointer-events-auto mx-auto flex max-w-2xl flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#0D0D0D] bg-[#FAF8F5]/95 px-5 py-4 backdrop-blur-md">
                <div className="min-w-0">
                  {focusedProduct.hasRunway && (
                    <div className="mb-1 flex items-center gap-2 font-mono text-[10px] tracking-[0.18em]">
                      <span className="bg-[#C5A880] px-2 py-0.5 text-[#0D0D0D]">
                        ▶ {labels.runwayBadge}
                      </span>
                    </div>
                  )}
                  <h2 className="font-serif text-2xl sm:text-3xl tracking-[0.04em] truncate">
                    {focusedProduct.title}
                  </h2>
                </div>
                <AtelierButton
                  label={labels.openMagazine}
                  href={focusedProduct.url}
                  variant="dark"
                  glyph="↗"
                  onClick={() => snapshotBeforeProductNavigate(focusedProduct.slug)}
                />
              </div>
            ) : (
              <p className="mx-auto max-w-md text-center whitespace-normal font-normal normal-case text-xs text-[#0D0D0D]/75">
                {labels.quote}
              </p>
            )}
          </footer>
        </>
      ) : (
        <div
          data-lenis-prevent
          className="mx-auto max-w-[1600px] px-4 pt-28 pb-16 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
        >
          {scopedProducts.map((p) => (
            <a
              key={p.slug}
              href={p.url}
              onClick={() => snapshotBeforeProductNavigate(p.slug)}
              className="group border border-[rgba(13,13,13,0.14)] bg-[#F3EFEA] flex flex-col hover:border-[#0D0D0D] transition-colors"
            >
              <div className="relative aspect-[3/4] overflow-hidden">
                <img
                  src={p.thumbImage || p.coverImage}
                  alt={p.title}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {p.hasRunway && (
                  <span className="absolute top-2 right-2 bg-[#C5A880] px-2 py-0.5 font-mono text-[9px] text-[#0D0D0D]">
                    ▶ {labels.runwayBadge}
                  </span>
                )}
              </div>
              <div className="p-3 border-t border-[rgba(13,13,13,0.12)] flex items-baseline justify-between gap-2">
                <span className="font-serif text-lg truncate">{p.title}</span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}