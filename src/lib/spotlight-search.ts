import type { SearchIndexItem } from '../pages/api/search-index.json';
import type { SupportedLocale } from '../types/couture';

const COPY: Record<
  SupportedLocale,
  {
    activePrefix: string;
    allModels: string;
    placeholder: string;
    close: string;
    noResults: string;
    modestTag: string;
    classicTag: string;
    bothTag: string;
    runwayTag: string;
    hint: string;
    modelWord: string;
  }
> = {
  tr: {
    activePrefix: 'ARAMA AKTİF',
    allModels: 'KOLEKSİYON ARAMA',
    placeholder: 'Model adı, dantel, tesettür, nişanlık, kınalık...',
    close: 'ESC / ✕',
    noResults: 'Eşleşen tasarım bulunamadı.',
    modestTag: 'TESETTÜR',
    classicTag: 'KLASİK',
    bothTag: 'KLASİK · TESETTÜR',
    runwayTag: '▶ RUNWAY',
    hint: 'Model adı, silüet, kumaş veya kategori ile anında filtreleyin.',
    modelWord: 'MODEL',
  },
  en: {
    activePrefix: 'SEARCH ACTIVE',
    allModels: 'COLLECTION SEARCH',
    placeholder: 'Gown name, lace, modest, engagement, evening...',
    close: 'ESC / ✕',
    noResults: 'No matching couture silhouettes found.',
    modestTag: 'MODEST',
    classicTag: 'CLASSIC',
    bothTag: 'CLASSIC · MODEST',
    runwayTag: '▶ RUNWAY',
    hint: 'Filter instantly by model name, fabric, silhouette, or category.',
    modelWord: 'GOWNS',
  },
  es: {
    activePrefix: 'BÚSQUEDA ACTIVA',
    allModels: 'BUSCAR COLECCIÓN',
    placeholder: 'Modelo, encaje, modesto, compromiso, alta costura...',
    close: 'ESC / ✕',
    noResults: 'No se encontraron siluetas coincidentes.',
    modestTag: 'MODESTO',
    classicTag: 'CLÁSICO',
    bothTag: 'CLÁSICO · MODESTO',
    runwayTag: '▶ RUNWAY',
    hint: 'Filtra al instante por modelo, tejido, silueta o categoría.',
    modelWord: 'MODELOS',
  },
};

function normalizeText(raw: string): string {
  return raw
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

function getLocalizedProductUrl(locale: SupportedLocale, slug: string): string {
  if (locale === 'en') return `/en/gown/${slug}`;
  if (locale === 'es') return `/es/vestido/${slug}`;
  return `/urun/${slug}`;
}

function detectLocale(): SupportedLocale {
  const trigger = document.querySelector<HTMLElement>('[data-spotlight-locale]');
  const attr = trigger?.dataset.spotlightLocale;
  if (attr === 'en' || attr === 'es' || attr === 'tr') return attr;
  const htmlLang = document.documentElement.lang?.slice(0, 2);
  if (htmlLang === 'en' || htmlLang === 'es' || htmlLang === 'tr') return htmlLang;
  return 'tr';
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class SpotlightSearchController {
  private cachedIndex: SearchIndexItem[] | null = null;
  private loadingPromise: Promise<SearchIndexItem[]> | null = null;
  private backdrop: HTMLDivElement | null = null;
  private panel: HTMLDivElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private statusEl: HTMLElement | null = null;
  private resultsEl: HTMLElement | null = null;
  private locale: SupportedLocale = 'tr';
  private isOpen = false;

  constructor() {
    if (typeof window === 'undefined') return;
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      const trigger = target?.closest<HTMLElement>('[data-spotlight-trigger]');
      if (trigger) {
        e.preventDefault();
        const loc = trigger.dataset.spotlightLocale;
        this.locale = loc === 'en' || loc === 'es' || loc === 'tr' ? loc : detectLocale();
        void this.open();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        e.preventDefault();
        this.close();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.locale = detectLocale();
        void this.open();
      }
    });
  }

  private async ensureIndex(): Promise<SearchIndexItem[]> {
    if (this.cachedIndex) return this.cachedIndex;
    if (!this.loadingPromise) {
      this.loadingPromise = fetch('/api/search-index.json')
        .then((res) => (res.ok ? (res.json() as Promise<SearchIndexItem[]>) : []))
        .then((data) => {
          this.cachedIndex = Array.isArray(data) ? data : [];
          return this.cachedIndex;
        })
        .catch(() => []);
    }
    return this.loadingPromise;
  }

  private ensureDom(): void {
    if (this.backdrop && this.panel) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'ml-spotlight-backdrop';
    backdrop.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:9980',
      'background:rgba(13,13,13,0.64)',
      'backdrop-filter:blur(5px)',
      '-webkit-backdrop-filter:blur(5px)',
      'display:none',
    ].join(';');
    backdrop.addEventListener('click', () => this.close());

    const panel = document.createElement('div');
    panel.id = 'ml-spotlight-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('data-lenis-prevent', '');
    panel.style.cssText = [
      'position:fixed',
      'top:max(1rem, env(safe-area-inset-top))',
      'left:50%',
      'transform:translateX(-50%)',
      'z-index:9990',
      'width:min(94vw, 980px)',
      'max-height:86dvh',
      'background:#FAF8F5',
      'color:#0D0D0D',
      'border:1px solid #0D0D0D',
      'display:none',
      'flex-direction:column',
      'border-radius:0px',
      'font-size:14px',
      'box-shadow:0 24px 72px rgba(13,13,13,0.42)',
    ].join(';');

    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid rgba(13,13,13,0.14);background:#F3EFEA;">
        <span data-sp-status style="font-family:'Outfit','Plus Jakarta Sans',sans-serif;font-weight:400;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#0D0D0D;"></span>
        <button type="button" data-sp-close class="ml-btn ml-btn--light" style="height:32px;padding:0 10px;gap:10px;font-size:10px;">
          <span>ESC</span>
          <span class="ml-btn__glyph" aria-hidden="true">✕</span>
          <span class="ml-btn__face" aria-hidden="true"><span class="ml-btn__rider" style="padding:0 10px;gap:10px;"><span>ESC</span><span class="ml-btn__glyph">✕</span></span></span>
          <span class="ml-btn__border" aria-hidden="true"></span>
        </button>
      </div>
      <div style="padding:14px 16px;border-bottom:1px solid rgba(13,13,13,0.14);background:#FAF8F5;">
        <input type="search" data-sp-input autocomplete="off" spellcheck="false" style="width:100%;border:1px solid #0D0D0D;background:#FFFFFF;color:#0D0D0D;padding:12px 14px;font-family:'Cormorant Garamond',Georgia,serif;font-size:20px;outline:none;border-radius:0px;" />
      </div>
      <div data-sp-results data-lenis-prevent style="overflow-y:auto;padding:16px;flex:1;min-height:180px;background:#FAF8F5;"></div>
    `;

    panel.querySelector('[data-sp-close]')?.addEventListener('click', () => this.close());
    const input = panel.querySelector<HTMLInputElement>('[data-sp-input]');
    input?.addEventListener('input', () => {
      void this.renderResults(input.value);
    });

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    this.backdrop = backdrop;
    this.panel = panel;
    this.inputEl = input;
    this.statusEl = panel.querySelector('[data-sp-status]');
    this.resultsEl = panel.querySelector('[data-sp-results]');
  }

  async open(): Promise<void> {
    this.ensureDom();
    if (!this.backdrop || !this.panel || !this.inputEl) return;

    const c = COPY[this.locale];
    this.inputEl.placeholder = c.placeholder;
    const closeBtn = this.panel.querySelector('[data-sp-close]');
    if (closeBtn) {
      const firstSpan = closeBtn.querySelector('span');
      const riderSpan = closeBtn.querySelector('.ml-btn__rider span');
      if (firstSpan) firstSpan.textContent = c.close;
      if (riderSpan) riderSpan.textContent = c.close;
    }

    this.backdrop.style.display = 'block';
    this.panel.style.display = 'flex';
    this.isOpen = true;

    await this.ensureIndex();
    await this.renderResults(this.inputEl.value);
    requestAnimationFrame(() => {
      this.inputEl?.focus();
    });
  }

  close(): void {
    if (!this.backdrop || !this.panel) return;
    this.backdrop.style.display = 'none';
    this.panel.style.display = 'none';
    this.isOpen = false;
  }

  private async renderResults(rawQuery: string): Promise<void> {
    if (!this.resultsEl || !this.statusEl) return;
    const index = await this.ensureIndex();
    const c = COPY[this.locale];
    const query = rawQuery.trim();
    const normQ = normalizeText(query);

    const matches = !normQ
      ? index.slice(0, 12)
      : index.filter((item) => {
          const lineWords =
            item.line === 'modest' || item.modestCompatible
              ? 'tesettur modest modesto kapali'
              : 'klasik classic clasico';
          const haystack = normalizeText(
            [
              item.code,
              item.slug,
              item.title[this.locale],
              item.title.tr,
              item.title.en,
              item.title.es,
              item.categories.join(' '),
              item.catLabels[this.locale],
              item.catLabels.tr,
              item.fabric[this.locale],
              item.silhouette[this.locale],
              item.neckline?.[this.locale] || '',
              item.train || '',
              item.season || '',
              ...(item.sizes || []),
              ...(item.colors || []),
              ...(item.customTags || []),
              ...(item.keywords || []),
              lineWords,
            ].join(' ')
          );
          return normQ.split(/\s+/).every((token) => haystack.includes(token));
        });

    if (query) {
      this.statusEl.textContent = `${c.activePrefix} // "${query.toUpperCase()}" — ${matches.length} ${c.modelWord}`;
    } else {
      this.statusEl.textContent = `${c.allModels} // ${index.length} ${c.modelWord}`;
    }

    if (matches.length === 0) {
      this.resultsEl.innerHTML = `<p style="padding:32px 12px;text-align:center;font-family:'Outfit','Plus Jakarta Sans',sans-serif;font-weight:400;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(13,13,13,0.65);">${escapeHtml(c.noResults)}</p>`;
      return;
    }

    const shown = matches.slice(0, 24);
    this.resultsEl.innerHTML = `
      ${!query ? `<p style="margin:0 0 12px;font-family:'Outfit','Plus Jakarta Sans',sans-serif;font-weight:400;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:rgba(13,13,13,0.58);">${escapeHtml(c.hint)}</p>` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px;">
        ${shown
          .map((item) => {
            const href = getLocalizedProductUrl(this.locale, item.slug);
            const title = item.title[this.locale] || item.title.tr;
            const lineLabel =
              item.line === 'both'
                ? c.bothTag
                : item.line === 'modest' || item.modestCompatible
                  ? c.modestTag
                  : c.classicTag;
            return `
              <a href="${escapeHtml(href)}" style="display:flex;flex-direction:column;border:1px solid rgba(13,13,13,0.16);background:#F3EFEA;text-decoration:none;color:#0D0D0D;transition:border-color 0.2s;">
                <div style="position:relative;aspect-ratio:3/4;overflow:hidden;background:#FAF8F5;">
                  <img src="${escapeHtml(item.thumb)}" alt="${escapeHtml(title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:top;display:block;" />
                  ${item.hasVideo ? `<span style="position:absolute;top:6px;right:6px;background:#C5A880;color:#0D0D0D;padding:2px 6px;font-family:'Outfit','Plus Jakarta Sans',sans-serif;font-weight:500;font-size:9px;letter-spacing:0.12em;">${escapeHtml(c.runwayTag)}</span>` : ''}
                </div>
                <div style="padding:10px;border-top:1px solid rgba(13,13,13,0.12);display:flex;flex-direction:column;gap:4px;">
                  <span style="font-family:'Cormorant Garamond',Georgia,serif;font-size:16px;font-weight:600;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(title)}</span>
                  <span style="font-family:'Outfit','Plus Jakarta Sans',sans-serif;font-weight:400;font-size:9px;letter-spacing:0.12em;color:#8a6d43;">${escapeHtml(lineLabel)}</span>
                </div>
              </a>
            `;
          })
          .join('')}
      </div>
    `;
  }
}

declare global {
  interface Window {
    __mlSpotlightSearch?: SpotlightSearchController;
  }
}

if (typeof window !== 'undefined' && !window.__mlSpotlightSearch) {
  window.__mlSpotlightSearch = new SpotlightSearchController();
}