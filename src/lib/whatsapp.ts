import { translateLineLabel } from '../i18n/couture-taxonomy';
import type { CoutureLine, CoutureProduct, SupportedLocale } from '../types/couture';

export const WHATSAPP_PHONES: Record<SupportedLocale, { phone: string; display: string; showroom: string }> = {
  tr: {
    phone: '905421131641',
    display: '+90 542 113 16 41',
    showroom: 'İnegöl / Bursa Showroom',
  },
  en: {
    phone: '34632623300',
    display: '+34 632 623 300',
    showroom: 'Valencia / International Atelier',
  },
  es: {
    phone: '34632623300',
    display: '+34 632 623 300',
    showroom: 'Atelier Alcoy / Valencia',
  },
};

export function getLocaleWhatsappInfo(locale: SupportedLocale) {
  return WHATSAPP_PHONES[locale] ?? WHATSAPP_PHONES.tr;
}

export function buildGeneralWhatsappUrl(locale: SupportedLocale, activeLine?: CoutureLine): string {
  const { phone } = getLocaleWhatsappInfo(locale);
  const lineText = activeLine ? ` (${translateLineLabel(activeLine, locale)})` : '';
  const messages: Record<SupportedLocale, string> = {
    tr: `Merhaba Mina Lidya, ${lineText ? `${lineText.trim()} ` : ''}koleksiyonunuz için özel prova randevusu almak istiyorum.`,
    en: `Hello Mina Lidya, I would like to book a private fitting appointment${lineText}.`,
    es: `Hola Mina Lidya, me gustaría reservar una cita privada de prueba${lineText}.`,
  };
  return `https://wa.me/${phone}?text=${encodeURIComponent(messages[locale] ?? messages.tr)}`;
}

export function buildProductWhatsappUrl(
  product: CoutureProduct,
  locale: SupportedLocale,
  pageUrl: string,
  preferredLine?: CoutureLine
): string {
  const { phone } = getLocaleWhatsappInfo(locale);
  const modelName = product.title[locale] || product.title.tr;
  const activeLine = preferredLine && (product.line === 'both' || product.line === preferredLine) ? preferredLine : product.line;
  const lineLabel = translateLineLabel(activeLine, locale);

  const messages: Record<SupportedLocale, string> = {
    tr: `Merhaba Mina Lidya, "${modelName}" (${product.code}) — ${lineLabel} tasarımı için prova randevusu ve bilgi almak istiyorum. ${pageUrl}`,
    en: `Hello Mina Lidya, I would like to book a fitting and inquire about "${modelName}" (${product.code}) — ${lineLabel}. ${pageUrl}`,
    es: `Hola Mina Lidya, me gustaría solicitar cita y más detalles sobre "${modelName}" (${product.code}) — ${lineLabel}. ${pageUrl}`,
  };

  return `https://wa.me/${phone}?text=${encodeURIComponent(messages[locale] ?? messages.tr)}`;
}
