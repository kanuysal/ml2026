import { LeafThrough, type PageChangeDetail, type PageDescriptor } from '../leafthrough/index';

export interface MagazineSpecRow {
  label: string;
  value: string;
}

export interface MagazineBookData {
  locale?: string;
  code: string;
  title: string;
  lineLabel: string;
  categoryLabel: string;
  issueLabel: string;
  editorialTitle: string;
  editorialNote: string;
  specs: MagazineSpecRow[];
  coverImage: string;
  gallery: string[];
  colophonTitle: string;
  colophonNote: string;
  showroomAddress: string;
  showroomPhone: string;
}

export interface MagazineState {
  page: number;
  pageCount: number;
  layout: 'spread' | 'single';
  visiblePages: number[];
  activeImageUrl: string | null;
}

export interface EditorialMagazineOptions {
  container: HTMLElement;
  book: MagazineBookData;
  onStateChange?: (state: MagazineState) => void;
  onReady?: () => void;
}

const CANVAS_W = 900;
const CANVAS_H = 1200; // 3:4 vertical bridal page proportion (aspect = 4/3 = 1.3333)
const PAGE_ASPECT = 4 / 3;

function loadImg(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const imgRatio = img.width / Math.max(img.height, 1);
  const boxRatio = w / Math.max(h, 1);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) * 0.5;
  } else {
    sh = img.width / boxRatio;
    sy = 0;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 12
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i]!;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i]!;
      currY += lineHeight;
      linesDrawn++;
      if (linesDrawn >= maxLines) return currY;
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

function wrapTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): void {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = w;
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
}

async function loadTintedLogo(color: string, width = 120, height = 154): Promise<HTMLCanvasElement | null> {
  const img = await loadImg('/brand/logo-mark.svg');
  if (!img) return null;
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.drawImage(img, 0, 0, width, height);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = color;
  octx.fillRect(0, 0, width, height);
  return off;
}

async function renderFrontCoverCanvas(book: MagazineBookData): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3EFEA';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const img = await loadImg(book.coverImage);
  if (img) drawCoverFit(ctx, img, 0, 0, CANVAS_W, CANVAS_H);

  const topGrad = ctx.createLinearGradient(0, 0, 0, 260);
  topGrad.addColorStop(0, 'rgba(13, 13, 13, 0.62)');
  topGrad.addColorStop(1, 'rgba(13, 13, 13, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, CANVAS_W, 260);

  const botGrad = ctx.createLinearGradient(0, CANVAS_H - 360, 0, CANVAS_H);
  botGrad.addColorStop(0, 'rgba(13, 13, 13, 0)');
  botGrad.addColorStop(1, 'rgba(13, 13, 13, 0.78)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, CANVAS_H - 360, CANVAS_W, 360);

  const masthead = book.locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'MINA LIDYA';
  ctx.fillStyle = '#FAF8F5';
  ctx.font = '500 50px "Cinzel", "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(masthead, CANVAS_W / 2, 92);

  ctx.fillStyle = '#C5A880';
  ctx.font = '400 18px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(book.issueLabel.toUpperCase(), CANVAS_W / 2, 132);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#C5A880';
  ctx.font = '400 19px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${book.lineLabel.toUpperCase()}  ·  ${book.categoryLabel.toUpperCase()}`, 64, CANVAS_H - 148);

  ctx.fillStyle = '#FAF8F5';
  ctx.font = '500 72px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(book.title.toUpperCase(), 64, CANVAS_H - 72);

  return canvas;
}

function renderEditorialCanvas(book: MagazineBookData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.strokeStyle = 'rgba(13, 13, 13, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, CANVAS_W - 96, CANVAS_H - 96);

  ctx.fillStyle = '#C5A880';
  ctx.font = '400 18px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`01 // ${book.editorialTitle.toUpperCase()}`, 84, 118);

  ctx.fillStyle = '#0D0D0D';
  ctx.font = '500 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(book.title, 84, 186);

  ctx.fillStyle = 'rgba(13, 13, 13, 0.8)';
  ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
  const nextY = wrapText(ctx, book.editorialNote, 84, 256, CANVAS_W - 168, 38, 10);

  let tableY = Math.max(nextY + 54, 650);
  ctx.strokeStyle = 'rgba(13, 13, 13, 0.16)';
  ctx.beginPath();
  ctx.moveTo(84, tableY - 24);
  ctx.lineTo(CANVAS_W - 84, tableY - 24);
  ctx.stroke();

  const visibleCanvasSpecs = book.specs.filter((row) => row.value !== book.code);

  visibleCanvasSpecs.slice(0, 7).forEach((row) => {
    ctx.fillStyle = 'rgba(13, 13, 13, 0.55)';
    ctx.font = '400 16px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.label.toUpperCase(), 84, tableY + 14);

    ctx.fillStyle = '#0D0D0D';
    ctx.font = '400 21px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(row.value, CANVAS_W - 84, tableY + 14);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(13, 13, 13, 0.1)';
    ctx.beginPath();
    ctx.moveTo(84, tableY + 34);
    ctx.lineTo(CANVAS_W - 84, tableY + 34);
    ctx.stroke();
    tableY += 56;
  });

  const masthead = book.locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'MINA LIDYA';
  ctx.fillStyle = 'rgba(13, 13, 13, 0.48)';
  ctx.font = '400 15px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${masthead} — HAUTE COUTURE`, 84, CANVAS_H - 78);

  return canvas;
}

async function renderPhotoPlateCanvas(
  imageUrl: string,
  pageNum: number,
  title: string
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const img = await loadImg(imageUrl);
  if (img) drawCoverFit(ctx, img, 48, 48, CANVAS_W - 96, CANVAS_H - 136);

  ctx.strokeStyle = 'rgba(13, 13, 13, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, CANVAS_W - 96, CANVAS_H - 136);

  ctx.fillStyle = 'rgba(13, 13, 13, 0.55)';
  ctx.font = '400 15px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${title.toUpperCase()} // FOLIO ${String(pageNum).padStart(2, '0')}`, 48, CANVAS_H - 46);

  return canvas;
}

async function renderBackCoverCanvas(book: MagazineBookData): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0D0D0D';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.strokeStyle = 'rgba(197, 168, 128, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, CANVAS_W - 112, CANVAS_H - 112);

  const logoCrest = await loadTintedLogo('#C5A880', 102, 130);
  if (logoCrest) {
    ctx.drawImage(logoCrest, CANVAS_W / 2 - 51, 148, 102, 130);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#C5A880';
  ctx.font = '400 18px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(book.colophonTitle.toUpperCase(), CANVAS_W / 2, 326);

  const masthead = book.locale === 'tr' ? 'Mina Lidya'.toLocaleUpperCase('tr-TR') : 'MINA LIDYA';
  ctx.fillStyle = '#FAF8F5';
  ctx.font = '500 50px "Cinzel", "Cormorant Garamond", Georgia, serif';
  ctx.fillText(masthead, CANVAS_W / 2, 398);

  ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = 'rgba(250, 248, 245, 0.78)';
  wrapTextCentered(ctx, book.colophonNote, CANVAS_W / 2, 476, 600, 38);

  ctx.fillStyle = '#C5A880';
  ctx.font = '400 18px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(book.showroomAddress, CANVAS_W / 2, 760);
  ctx.fillText(book.showroomPhone, CANVAS_W / 2, 804);

  ctx.fillStyle = 'rgba(250, 248, 245, 0.55)';
  ctx.font = '400 15px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MINALIDYA.COM', CANVAS_W / 2, CANVAS_H - 120);

  return canvas;
}

export class EditorialMagazineController {
  private readonly container: HTMLElement;
  private readonly book: MagazineBookData;
  private readonly onStateChange?: (state: MagazineState) => void;
  private readonly onReady?: () => void;

  private magazine: LeafThrough | null = null;
  private pageImageUrls: Array<string | null> = [];
  private disposed = false;

  constructor(options: EditorialMagazineOptions) {
    this.container = options.container;
    this.book = options.book;
    this.onStateChange = options.onStateChange;
    this.onReady = options.onReady;
  }

  async mount(): Promise<'webgl' | 'plain'> {
    await document.fonts?.ready;
    const gallery = this.book.gallery.length > 0 ? this.book.gallery : [this.book.coverImage];

    const pageConfigs: Array<{ kind: 'cover' | 'editorial' | 'photo' | 'back'; url?: string }> = [
      { kind: 'cover', url: this.book.coverImage },
      { kind: 'editorial', url: gallery[0] },
      ...gallery.map((url) => ({ kind: 'photo' as const, url })),
    ];

    if (pageConfigs.length % 2 === 0) {
      pageConfigs.push({ kind: 'photo', url: gallery[0] });
    }
    pageConfigs.push({ kind: 'back' });

    const renderedCanvases = await Promise.all(
      pageConfigs.map(async (cfg, idx) => {
        if (cfg.kind === 'cover') return renderFrontCoverCanvas(this.book);
        if (cfg.kind === 'editorial') return renderEditorialCanvas(this.book);
        if (cfg.kind === 'back') return renderBackCoverCanvas(this.book);
        return renderPhotoPlateCanvas(cfg.url || this.book.coverImage, idx, this.book.title);
      })
    );

    if (this.disposed) return 'plain';

    this.pageImageUrls = pageConfigs.map((c) => c.url ?? null);

    const descriptors: PageDescriptor[] = renderedCanvases.map((canvas, idx) => ({
      src: canvas,
      alt: `${this.book.title} — Page ${idx + 1}`,
      text: idx === 1 ? this.book.editorialNote : undefined,
    }));

    this.magazine = new LeafThrough(this.container, {
      pages: descriptors,
      pageAspect: PAGE_ASPECT,
      spreadQuery: '(min-width: 768px)',
      bleed: true,
      paper: {
        backColor: '#FAF8F5',
        grain: true,
        grainStrength: 0.14,
        inkGloss: 0.28,
        showThrough: 0.03,
        wrinkles: 0.9,
        bulge: 0.9,
      },
      lighting: {
        shadows: true,
        floorShadow: 0.16,
      },
      interaction: {
        keyboard: 'global',
      },
      label: this.book.title,
      onPageChange: (detail) => this.emitDetail(detail),
      onReady: () => {
        this.emitInitial();
        this.onReady?.();
      },
    });

    this.emitInitial();
    return this.magazine.plain ? 'plain' : 'webgl';
  }

  next(): boolean {
    return this.magazine?.next() ?? false;
  }

  prev(): boolean {
    return this.magazine?.prev() ?? false;
  }

  goToPage(page: number): void {
    this.magazine?.goTo(page, { animate: true });
  }

  private emitInitial(): void {
    if (!this.magazine) return;
    this.emitDetail({
      page: this.magazine.page,
      visiblePages: this.magazine.visiblePages,
      pageCount: this.magazine.pageCount,
      layout: this.magazine.layout,
    });
  }

  private emitDetail(detail: PageChangeDetail): void {
    let activeImageUrl: string | null = this.book.coverImage;
    for (const p of detail.visiblePages) {
      const candidate = this.pageImageUrls[p];
      if (candidate) {
        activeImageUrl = candidate;
        break;
      }
    }
    this.onStateChange?.({
      page: detail.page,
      pageCount: detail.pageCount,
      layout: detail.layout,
      visiblePages: detail.visiblePages,
      activeImageUrl,
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.magazine?.dispose();
    this.magazine = null;
  }
}