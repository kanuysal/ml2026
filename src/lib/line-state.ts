export type ActiveCoutureLine = 'classic' | 'modest';

const STORAGE_KEY = 'ml_couture_line';

export function readStoredLine(fallback: ActiveCoutureLine = 'classic'): ActiveCoutureLine {
  if (typeof window === 'undefined') return fallback;
  const params = new URLSearchParams(window.location.search);
  const urlLine = params.get('line');
  if (urlLine === 'classic' || urlLine === 'modest') {
    window.localStorage.setItem(STORAGE_KEY, urlLine);
    return urlLine;
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'modest' || stored === 'classic' ? stored : fallback;
}

export function setActiveCoutureLine(line: ActiveCoutureLine): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, line);
  document.documentElement.dataset.coutureLine = line;
  window.dispatchEvent(new CustomEvent('ml:line-change', { detail: { line } }));
}
