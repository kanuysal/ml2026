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

async function loadImageAsJpegDataUrl(url: string): Promise<LoadedImageData | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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

/**
 * Dynamically imports jsPDF on user click (0 KB initial bundle impact)
 * and builds an A4 Haute Couture Lookbook Vector PDF with clickable WhatsApp links.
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

  const pageW = 210;
  const pageH = 297;

  // --- PAGE 1: COVER ---
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setDrawColor(13, 13, 13);
  doc.setLineWidth(0.25);
  doc.rect(12, 12, pageW - 24, pageH - 24);

  const masthead = locale === 'tr' ? 'MİNA LİDYA' : 'MINA LIDYA';
  doc.setTextColor(13, 13, 13);
  doc.setFont('times', 'normal');
  doc.setFontSize(22);
  doc.text(masthead, pageW / 2, 26, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(130, 108, 78);
  doc.text(`${book.issueLabel} // ${book.code}`, pageW / 2, 32, { align: 'center' });

  const coverData = await loadImageAsJpegDataUrl(book.coverImage);
  if (coverData) {
    const targetW = 144;
    const targetH = 192; // 3:4 vertical bridal frame
    doc.addImage(coverData.dataUrl, 'JPEG', (pageW - targetW) / 2, 42, targetW, targetH, undefined, 'FAST');
    doc.setDrawColor(200, 195, 188);
    doc.rect((pageW - targetW) / 2, 42, targetW, targetH);
  }

  doc.setTextColor(13, 13, 13);
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.text(book.title.toUpperCase(), pageW / 2, 254, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(`${book.lineLabel.toUpperCase()}  ·  ${book.categoryLabel.toUpperCase()}`, pageW / 2, 262, { align: 'center' });

  doc.setFontSize(7.5);
  doc.text('MINALIDYA.COM', pageW / 2, 278, { align: 'center' });

  // --- PAGE 2: EDITORIAL NOTE & COUTURE SPECS ---
  doc.addPage();
  doc.setFillColor(250, 248, 245);
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setDrawColor(13, 13, 13);
  doc.rect(12, 12, pageW - 24, pageH - 24);

  doc.setTextColor(150, 122, 84);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text(`01 // ${book.editorialTitle.toUpperCase()}`, 22, 28);

  doc.setTextColor(13, 13, 13);
  doc.setFont('times', 'bold');
  doc.setFontSize(24);
  doc.text(book.title, 22, 40);

  doc.setFont('times', 'normal');
  doc.setFontSize(12);
  const noteLines = doc.splitTextToSize(book.editorialNote, pageW - 44) as string[];
  doc.text(noteLines.slice(0, 16), 22, 54);

  let specY = Math.max(145, 58 + Math.min(noteLines.length, 16) * 6.5);
  doc.setDrawColor(215, 210, 202);
  doc.line(22, specY - 6, pageW - 22, specY - 6);

  book.specs.forEach((spec) => {
    if (specY > 235) return;
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(110, 110, 110);
    doc.text(spec.label.toUpperCase(), 22, specY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(13, 13, 13);
    doc.text(spec.value, pageW - 22, specY, { align: 'right' });

    doc.setDrawColor(225, 220, 214);
    doc.line(22, specY + 3.5, pageW - 22, specY + 3.5);
    specY += 12;
  });

  // Clickable WhatsApp Appointment CTA box
  const btnX = 22;
  const btnY = 252;
  const btnW = pageW - 44;
  const btnH = 16;
  doc.setFillColor(13, 13, 13);
  doc.rect(btnX, btnY, btnW, btnH, 'F');
  doc.setTextColor(250, 248, 245);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.text(`${ctaLabel.toUpperCase()}  (${whatsappDisplay})`, pageW / 2, btnY + 10, { align: 'center' });
  doc.link(btnX, btnY, btnW, btnH, { url: whatsappUrl });

  // --- GALLERY SPREAD PAGES ---
  const gallery = book.gallery.length > 0 ? book.gallery : [book.coverImage];
  for (let i = 0; i < gallery.length; i += 2) {
    doc.addPage();
    doc.setFillColor(250, 248, 245);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setDrawColor(210, 205, 198);
    doc.rect(12, 12, pageW - 24, pageH - 24);

    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`MINA LIDYA // ${book.code} — ${book.title.toUpperCase()}`, 20, 22);

    const leftUrl = gallery[i];
    const rightUrl = gallery[i + 1];

    if (leftUrl && rightUrl) {
      const [imgA, imgB] = await Promise.all([
        loadImageAsJpegDataUrl(leftUrl),
        loadImageAsJpegDataUrl(rightUrl),
      ]);
      if (imgA) doc.addImage(imgA.dataUrl, 'JPEG', 20, 34, 81, 108, undefined, 'FAST');
      if (imgB) doc.addImage(imgB.dataUrl, 'JPEG', 109, 34, 81, 108, undefined, 'FAST');
      doc.setFontSize(8);
      doc.text(`${book.colophonTitle.toUpperCase()} · ${book.showroomAddress} · ${whatsappDisplay}`, pageW / 2, 276, {
        align: 'center',
      });
    } else if (leftUrl) {
      const imgA = await loadImageAsJpegDataUrl(leftUrl);
      if (imgA) doc.addImage(imgA.dataUrl, 'JPEG', 33, 34, 144, 192, undefined, 'FAST');
    }
  }

  // --- FINAL BACK COVER COLOPHON ---
  doc.addPage();
  doc.setFillColor(13, 13, 13);
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setDrawColor(197, 168, 128);
  doc.rect(14, 14, pageW - 28, pageH - 28);

  const crestPng = await loadBrandCrestPng();
  if (crestPng) {
    doc.addImage(crestPng, 'PNG', pageW / 2 - 12, 48, 24, 30.6, undefined, 'FAST');
  }

  doc.setTextColor(197, 168, 128);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text(book.colophonTitle.toUpperCase(), pageW / 2, 92, { align: 'center' });

  const mastheadBack = locale === 'tr' ? 'MİNA LİDYA' : 'MINA LIDYA';
  doc.setTextColor(250, 248, 245);
  doc.setFont('times', 'normal');
  doc.setFontSize(26);
  doc.text(mastheadBack, pageW / 2, 110, { align: 'center' });

  doc.setFontSize(11);
  doc.setTextColor(215, 210, 202);
  const colLines = doc.splitTextToSize(book.colophonNote, 130) as string[];
  doc.text(colLines, pageW / 2, 128, { align: 'center' });

  doc.setTextColor(197, 168, 128);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9.5);
  doc.text(book.showroomAddress, pageW / 2, 184, { align: 'center' });
  doc.text(whatsappDisplay, pageW / 2, 192, { align: 'center' });

  doc.setFillColor(197, 168, 128);
  doc.rect(45, 212, 120, 14, 'F');
  doc.setTextColor(13, 13, 13);
  doc.setFont('courier', 'bold');
  doc.text(ctaLabel.toUpperCase(), pageW / 2, 221, { align: 'center' });
  doc.link(45, 212, 120, 14, { url: whatsappUrl });

  const safeCode = book.code.replace(/[^a-zA-Z0-9-_]/g, '');
  const safeSlug = slug.replace(/[^a-zA-Z0-9-_]/g, '');
  doc.save(`Mina-Lidya-${safeCode}-${safeSlug}-${locale.toUpperCase()}.pdf`);
}
