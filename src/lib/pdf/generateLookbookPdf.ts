import type { jsPDF } from 'jspdf';
import type { MagazineBookData } from '../webgl/editorialMagazine';
import type { SupportedLocale } from '../../types/couture';

export interface PdfGenerationInput {
  book: MagazineBookData;
  slug: string;
  locale: SupportedLocale;
  whatsappUrl: string;
  whatsappDisplay: string;
  ctaLabel: string;
}

interface LoadedImageData {
  dataUrl: string;
  width: number;
  height: number;
}

interface PdfFontBundle {
  cinzel?: string;
  serifRegular?: string;
  serifBold?: string;
  sansRegular?: string;
  sansBold?: string;
}

let cachedFontBundle: PdfFontBundle | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const buf = await res.arrayBuffer();
    return arrayBufferToBase64(buf);
  } catch {
    return undefined;
  }
}

async function loadPdfFonts(doc: jsPDF): Promise<{
  cinzel: string;
  serif: string;
  sans: string;
  hasSerifBold: boolean;
  hasSansBold: boolean;
}> {
  if (!cachedFontBundle) {
    const [cinzel, serifRegular, serifBold, sansRegular, sansBold] = await Promise.all([
      fetchFontBase64('/fonts/Cinzel-Medium.ttf'),
      fetchFontBase64('/fonts/CormorantGaramond-Regular.ttf'),
      fetchFontBase64('/fonts/CormorantGaramond-SemiBold.ttf'),
      fetchFontBase64('/fonts/PlusJakartaSans-Regular.ttf'),
      fetchFontBase64('/fonts/PlusJakartaSans-SemiBold.ttf'),
    ]);
    cachedFontBundle = { cinzel, serifRegular, serifBold, sansRegular, sansBold };
  }

  let serif = 'times';
  let sans = 'helvetica';
  let cinzel = 'times';
  let hasSerifBold = false;
  let hasSansBold = false;

  if (cachedFontBundle.serifRegular) {
    doc.addFileToVFS('CormorantGaramond-Regular.ttf', cachedFontBundle.serifRegular);
    doc.addFont('CormorantGaramond-Regular.ttf', 'CormorantGaramond', 'normal');
    serif = 'CormorantGaramond';
    if (cachedFontBundle.serifBold) {
      doc.addFileToVFS('CormorantGaramond-SemiBold.ttf', cachedFontBundle.serifBold);
      doc.addFont('CormorantGaramond-SemiBold.ttf', 'CormorantGaramond', 'bold');
      hasSerifBold = true;
    }
  }

  if (cachedFontBundle.sansRegular) {
    doc.addFileToVFS('PlusJakartaSans-Regular.ttf', cachedFontBundle.sansRegular);
    doc.addFont('PlusJakartaSans-Regular.ttf', 'PlusJakartaSans', 'normal');
    sans = 'PlusJakartaSans';
    if (cachedFontBundle.sansBold) {
      doc.addFileToVFS('PlusJakartaSans-SemiBold.ttf', cachedFontBundle.sansBold);
      doc.addFont('PlusJakartaSans-SemiBold.ttf', 'PlusJakartaSans', 'bold');
      hasSansBold = true;
    }
  }

  if (cachedFontBundle.cinzel) {
    doc.addFileToVFS('Cinzel-Medium.ttf', cachedFontBundle.cinzel);
    doc.addFont('Cinzel-Medium.ttf', 'Cinzel', 'normal');
    cinzel = 'Cinzel';
  } else {
    cinzel = serif;
  }

  return { cinzel, serif, sans, hasSerifBold, hasSansBold };
}

function toLocaleUpper(value: string, locale: SupportedLocale): string {
  return locale === 'tr' ? value.toLocaleUpperCase('tr-TR') : value.toUpperCase();
}

function drawDiagonalStripeWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  markText: string
): void {
  const diag = Math.hypot(w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 5.5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 18px "Cinzel", "Cormorant Garamond", Georgia, serif';

  const rowStep = 148;
  const colStep = 260;

  for (let y = -diag * 0.65; y <= diag * 0.65; y += rowStep) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-diag * 0.7, y + 14);
    ctx.lineTo(diag * 0.7, y + 14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(13, 13, 13, 0.04)';
    ctx.beginPath();
    ctx.moveTo(-diag * 0.7, y + 15);
    ctx.lineTo(diag * 0.7, y + 15);
    ctx.stroke();

    const rowOffset = Math.round(y / rowStep) % 2 === 0 ? 0 : colStep * 0.5;
    for (let x = -diag * 0.7 + rowOffset; x <= diag * 0.7; x += colStep) {
      ctx.fillStyle = 'rgba(13, 13, 13, 0.07)';
      ctx.fillText(markText, x + 1, y + 1);
      ctx.fillStyle = 'rgba(250, 248, 245, 0.16)';
      ctx.fillText(markText, x, y);
    }
  }

  ctx.restore();
}

async function loadImageAsJpegDataUrl(
  url: string,
  watermarkText: string
): Promise<LoadedImageData | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        drawDiagonalStripeWatermark(ctx, canvas.width, canvas.height, watermarkText);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.9),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function loadBrandCrestPng(): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 200;
        const h = 256;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#C5A880';
        ctx.fillRect(0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/brand/logo-mark.svg';
  });
}

function drawAspectFitImage(
  doc: jsPDF,
  img: LoadedImageData,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): { x: number; y: number; w: number; h: number } {
  const ratio = img.width / Math.max(1, img.height);
  const boxRatio = boxW / Math.max(1, boxH);
  let drawW = boxW;
  let drawH = boxH;

  if (ratio > boxRatio) {
    drawW = boxW;
    drawH = boxW / ratio;
  } else {
    drawH = boxH;
    drawW = boxH * ratio;
  }

  const drawX = boxX + (boxW - drawW) * 0.5;
  const drawY = boxY + (boxH - drawH) * 0.5;

  doc.addImage(img.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
  doc.setDrawColor(200, 195, 188);
  doc.setLineWidth(0.2);
  doc.rect(drawX, drawY, drawW, drawH);

  return { x: drawX, y: drawY, w: drawW, h: drawH };
}

function drawPageFrame(doc: jsPDF, pageW: number, pageH: number, dark = false): void {
  if (dark) {
    doc.setFillColor(13, 13, 13);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setDrawColor(197, 168, 128);
    doc.setLineWidth(0.3);
    doc.rect(14, 14, pageW - 28, pageH - 28);
    return;
  }
  doc.setFillColor(250, 248, 245);
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setDrawColor(13, 13, 13);
  doc.setLineWidth(0.25);
  doc.rect(12, 12, pageW - 24, pageH - 24);
}

/**
 * Dynamically imports jsPDF on user click (0 KB initial bundle impact)
 * and builds an A4 Haute Couture Lookbook Vector PDF with full Turkish TTF glyphs,
 * strict layout bounds, undistorted sRGB aspect-fit photography, stripe watermark,
 * and clickable WhatsApp appointment links.
 */
export async function generateLookbookPdf(input: PdfGenerationInput): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { book, slug, locale, whatsappUrl, whatsappDisplay, ctaLabel } = input;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const fonts = await loadPdfFonts(doc);
  const pageW = 210;
  const pageH = 297;
  const masthead = locale === 'tr' ? 'MİNA LİDYA' : 'MINA LIDYA';
  const watermarkLabel = masthead;
  const colophonSubtitle = locale === 'es' ? 'ALTA COSTURA' : 'HAUTE COUTURE';

  // --- PAGE 1: COVER ---
  drawPageFrame(doc, pageW, pageH);

  doc.setTextColor(13, 13, 13);
  doc.setFont(fonts.cinzel, 'normal');
  doc.setFontSize(22);
  doc.text(masthead, pageW / 2, 26, { align: 'center' });

  doc.setFont(fonts.sans, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(130, 108, 78);
  const issueLine = `${toLocaleUpper(book.issueLabel, locale)}  //  ${toLocaleUpper(book.code, locale)}`;
  doc.text(issueLine, pageW / 2, 32, { align: 'center' });

  const coverData = await loadImageAsJpegDataUrl(book.coverImage, watermarkLabel);
  if (coverData) {
    drawAspectFitImage(doc, coverData, (pageW - 144) / 2, 40, 144, 192);
  }

  const titleText = toLocaleUpper(book.title, locale);
  doc.setTextColor(13, 13, 13);
  doc.setFont(fonts.serif, fonts.hasSerifBold ? 'bold' : 'normal');
  let coverTitleSize = 24;
  doc.setFontSize(coverTitleSize);
  let coverTitleLines = doc.splitTextToSize(titleText, pageW - 44) as string[];
  if (coverTitleLines.length > 2) {
    coverTitleSize = 19;
    doc.setFontSize(coverTitleSize);
    coverTitleLines = (doc.splitTextToSize(titleText, pageW - 44) as string[]).slice(0, 2);
  }
  const titleStartY = coverTitleLines.length > 1 ? 245 : 250;
  doc.text(coverTitleLines, pageW / 2, titleStartY, { align: 'center', lineHeightFactor: 1.15 });

  const metaY = titleStartY + coverTitleLines.length * (coverTitleSize * 0.42) + 4;
  doc.setFont(fonts.sans, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  const metaText = `${toLocaleUpper(book.lineLabel, locale)}  ·  ${toLocaleUpper(book.categoryLabel, locale)}`;
  const metaLines = (doc.splitTextToSize(metaText, pageW - 44) as string[]).slice(0, 1);
  doc.text(metaLines, pageW / 2, Math.min(268, metaY), { align: 'center' });

  doc.setFontSize(7.5);
  doc.setTextColor(130, 108, 78);
  doc.text('MINALIDYA.COM', pageW / 2, 279, { align: 'center' });

  // --- PAGE 2: EDITORIAL NOTE & COUTURE SPECS ---
  doc.addPage();
  drawPageFrame(doc, pageW, pageH);

  const marginX = 22;
  const contentW = pageW - marginX * 2; // 166mm

  doc.setTextColor(150, 122, 84);
  doc.setFont(fonts.sans, fonts.hasSansBold ? 'bold' : 'normal');
  doc.setFontSize(8.5);
  doc.text(`01 // ${toLocaleUpper(book.editorialTitle, locale)}`, marginX, 27);

  doc.setTextColor(13, 13, 13);
  doc.setFont(fonts.serif, fonts.hasSerifBold ? 'bold' : 'normal');
  doc.setFontSize(22);
  const p2TitleLines = (doc.splitTextToSize(book.title, contentW) as string[]).slice(0, 2);
  doc.text(p2TitleLines, marginX, 38, { lineHeightFactor: 1.15 });

  const noteStartY = 38 + p2TitleLines.length * 9 + 6;
  doc.setFont(fonts.serif, 'normal');
  doc.setFontSize(12);
  doc.setTextColor(35, 35, 35);
  const maxNoteLines = 12;
  const noteLines = (doc.splitTextToSize(book.editorialNote, contentW) as string[]).slice(0, maxNoteLines);
  doc.text(noteLines, marginX, noteStartY, { lineHeightFactor: 1.38 });

  let specY = Math.max(126, noteStartY + noteLines.length * 6.2 + 12);
  doc.setDrawColor(215, 210, 202);
  doc.line(marginX, specY - 6, pageW - marginX, specY - 6);

  const labelColW = 54;
  const valueColW = contentW - labelColW - 6; // 106mm

  book.specs.forEach((spec) => {
    doc.setFont(fonts.sans, fonts.hasSansBold ? 'bold' : 'normal');
    doc.setFontSize(9);
    const valLines = (doc.splitTextToSize(spec.value || '-', valueColW) as string[]).slice(0, 3);
    const rowH = Math.max(10.5, valLines.length * 4.8 + 5.5);

    if (specY + rowH > 246) return;

    doc.setFont(fonts.sans, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    const lblLines = (doc.splitTextToSize(toLocaleUpper(spec.label, locale), labelColW) as string[]).slice(0, 2);
    doc.text(lblLines, marginX, specY, { lineHeightFactor: 1.25 });

    doc.setFont(fonts.sans, fonts.hasSansBold ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(13, 13, 13);
    doc.text(valLines, pageW - marginX, specY, { align: 'right', lineHeightFactor: 1.28 });

    const dividerY = specY + Math.max(lblLines.length, valLines.length) * 4.6 + 2;
    doc.setDrawColor(225, 220, 214);
    doc.line(marginX, dividerY, pageW - marginX, dividerY);
    specY += rowH;
  });

  // Clickable WhatsApp Appointment CTA box
  const btnX = marginX;
  const btnY = 254;
  const btnW = contentW;
  const btnH = 15;
  doc.setFillColor(13, 13, 13);
  doc.rect(btnX, btnY, btnW, btnH, 'F');
  doc.setTextColor(250, 248, 245);
  doc.setFont(fonts.sans, fonts.hasSansBold ? 'bold' : 'normal');
  doc.setFontSize(9);
  const ctaText = `${toLocaleUpper(ctaLabel, locale)}  (${whatsappDisplay})`;
  const ctaFitted = (doc.splitTextToSize(ctaText, btnW - 12) as string[])[0] ?? ctaText;
  doc.text(ctaFitted, pageW / 2, btnY + 9.5, { align: 'center' });
  doc.link(btnX, btnY, btnW, btnH, { url: whatsappUrl });

  // --- GALLERY SPREAD PAGES ---
  const gallery = book.gallery.length > 0 ? book.gallery : [book.coverImage];
  for (let i = 0; i < gallery.length; i += 2) {
    doc.addPage();
    drawPageFrame(doc, pageW, pageH);

    doc.setFont(fonts.sans, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    const headerTitle = `${masthead} // ${toLocaleUpper(book.code, locale)} — ${toLocaleUpper(book.title, locale)}`;
    const headerFitted = (doc.splitTextToSize(headerTitle, contentW) as string[])[0] ?? headerTitle;
    doc.text(headerFitted, marginX, 24);

    doc.setDrawColor(220, 214, 206);
    doc.line(marginX, 28, pageW - marginX, 28);

    const leftUrl = gallery[i];
    const rightUrl = gallery[i + 1];

    if (leftUrl && rightUrl) {
      const [imgA, imgB] = await Promise.all([
        loadImageAsJpegDataUrl(leftUrl, watermarkLabel),
        loadImageAsJpegDataUrl(rightUrl, watermarkLabel),
      ]);
      const colW = 80;
      const boxH = 112;
      const boxY = 74;

      if (imgA) {
        const fitted = drawAspectFitImage(doc, imgA, marginX, boxY, colW, boxH);
        doc.setFont(fonts.sans, 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 108);
        doc.text(`${toLocaleUpper(book.code, locale)} // ${String(i + 1).padStart(2, '0')}`, fitted.x, fitted.y + fitted.h + 6);
      }
      if (imgB) {
        const fitted = drawAspectFitImage(doc, imgB, pageW - marginX - colW, boxY, colW, boxH);
        doc.setFont(fonts.sans, 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 108);
        doc.text(`${toLocaleUpper(book.code, locale)} // ${String(i + 2).padStart(2, '0')}`, fitted.x, fitted.y + fitted.h + 6);
      }
    } else if (leftUrl) {
      const imgA = await loadImageAsJpegDataUrl(leftUrl, watermarkLabel);
      if (imgA) {
        const fitted = drawAspectFitImage(doc, imgA, (pageW - 144) / 2, 42, 144, 192);
        doc.setFont(fonts.sans, 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 108);
        doc.text(`${toLocaleUpper(book.code, locale)} // ${String(i + 1).padStart(2, '0')}`, fitted.x, fitted.y + fitted.h + 6);
      }
    }

    doc.setFont(fonts.sans, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    const footerLine = `${colophonSubtitle} · ${book.showroomAddress} · ${whatsappDisplay}`;
    const footerLines = (doc.splitTextToSize(footerLine, contentW) as string[]).slice(0, 2);
    doc.text(footerLines, pageW / 2, 272, { align: 'center', lineHeightFactor: 1.3 });
  }

  // --- FINAL BACK COVER COLOPHON ---
  doc.addPage();
  drawPageFrame(doc, pageW, pageH, true);

  const crestPng = await loadBrandCrestPng();
  if (crestPng) {
    doc.addImage(crestPng, 'PNG', pageW / 2 - 12, 46, 24, 30.6, undefined, 'FAST');
  }

  doc.setTextColor(197, 168, 128);
  doc.setFont(fonts.sans, 'normal');
  doc.setFontSize(9);
  doc.text(colophonSubtitle, pageW / 2, 92, { align: 'center' });

  doc.setTextColor(250, 248, 245);
  doc.setFont(fonts.cinzel, 'normal');
  doc.setFontSize(26);
  doc.text(masthead, pageW / 2, 110, { align: 'center' });

  doc.setFont(fonts.serif, 'normal');
  doc.setFontSize(12);
  doc.setTextColor(215, 210, 202);
  const colLines = (doc.splitTextToSize(book.colophonNote, 136) as string[]).slice(0, 5);
  doc.text(colLines, pageW / 2, 128, { align: 'center', lineHeightFactor: 1.4 });

  doc.setTextColor(197, 168, 128);
  doc.setFont(fonts.sans, 'normal');
  doc.setFontSize(9.5);
  const addrLines = (doc.splitTextToSize(book.showroomAddress, 140) as string[]).slice(0, 2);
  doc.text(addrLines, pageW / 2, 182, { align: 'center', lineHeightFactor: 1.35 });
  doc.text(whatsappDisplay, pageW / 2, 196, { align: 'center' });

  doc.setFillColor(197, 168, 128);
  doc.rect(38, 214, 134, 15, 'F');
  doc.setTextColor(13, 13, 13);
  doc.setFont(fonts.sans, fonts.hasSansBold ? 'bold' : 'normal');
  doc.setFontSize(9);
  const backCta = (doc.splitTextToSize(toLocaleUpper(ctaLabel, locale), 124) as string[])[0] ?? ctaLabel;
  doc.text(backCta, pageW / 2, 223.5, { align: 'center' });
  doc.link(38, 214, 134, 15, { url: whatsappUrl });

  const safeCode = book.code.replace(/[^a-zA-Z0-9-_]/g, '');
  const safeSlug = slug.replace(/[^a-zA-Z0-9-_]/g, '');
  doc.save(`Mina-Lidya-${safeCode}-${safeSlug}-${locale.toUpperCase()}.pdf`);
}
