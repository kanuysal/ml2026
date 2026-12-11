import type { SupportedLocale } from '../types/couture';

export const DEFAULT_LOCALE: SupportedLocale = 'tr';
export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['tr', 'en', 'es'] as const;

export const LOCALE_META: Record<SupportedLocale, { label: string; ogLocale: string; hreflang: string }> = {
  tr: { label: 'TR', ogLocale: 'tr_TR', hreflang: 'tr-TR' },
  en: { label: 'EN', ogLocale: 'en_US', hreflang: 'en-US' },
  es: { label: 'ES', ogLocale: 'es_ES', hreflang: 'es-ES' },
};

export const ROUTE_SEGMENTS: Record<SupportedLocale, { gallery: string; product: string }> = {
  tr: { gallery: 'koleksiyon', product: 'urun' },
  en: { gallery: 'collection', product: 'gown' },
  es: { gallery: 'coleccion', product: 'vestido' },
};

export interface UiDictionary {
  nav: {
    atelier: string;
    collection: string;
    classic: string;
    modest: string;
    hanger: string;
    appointment: string;
    contact: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subline: string;
    linePrompt: string;
    classicTitle: string;
    classicDesc: string;
    modestTitle: string;
    modestDesc: string;
    ctaPrimary: string;
    ctaSecondary: string;
    categoriesTitle: string;
    categoriesEyebrow: string;
    heritageTitle: string;
    heritageBody: string;
    scriptSlogan: string;
    featuredEyebrow: string;
    featuredTitle: string;
    viewAllInSphere: string;
    showroomsEyebrow: string;
    showroomsTitle: string;
  };
  collection: {
    title: string;
    subtitle: string;
    filterTrigger: string;
    filterClose: string;
    lineLabel: string;
    filterAll: string;
    filterClassic: string;
    filterModest: string;
    categoryLabel: string;
    fabricLabel: string;
    allFabrics: string;
    runwayOnly: string;
    gownsUnit: string;
    prevCat: string;
    nextCat: string;
    openMagazine: string;
    viewGrid: string;
    viewSphere: string;
    featuredBadge: string;
    runwayBadge: string;
    dragHint: string;
    emptyState: string;
  };
  product: {
    issueLabel: string;
    frontCoverTag: string;
    editorialTitle: string;
    codeLabel: string;
    lineLabel: string;
    modestLabel: string;
    modestYes: string;
    modestNo: string;
    categoryLabel: string;
    silhouetteLabel: string;
    fabricLabel: string;
    necklineLabel: string;
    sleeveLabel: string;
    seasonLabel: string;
    bookFitting: string;
    watchRunway: string;
    downloadPdf: string;
    generatingPdf: string;
    backToSphere: string;
    magazineHint: string;
    zoomHint: string;
    colophonTitle: string;
    colophonNote: string;
    spreadLabel: string;
    prevPage: string;
    nextPage: string;
    coverLabel: string;
    backLabel: string;
  };
  footer: {
    showrooms: string;
    collections: string;
    atelier: string;
    rights: string;
  };
  cookies: {
    eyebrow: string;
    title: string;
    body: string;
    essentialLabel: string;
    essentialDesc: string;
    experienceLabel: string;
    experienceDesc: string;
    acceptAll: string;
    essentialOnly: string;
    manage: string;
    savePreferences: string;
  };
}

export const UI_DICTIONARY: Record<SupportedLocale, UiDictionary> = {
  tr: {
    nav: {
      atelier: 'ATÖLYE',
      collection: 'KOLEKSİYON',
      classic: 'KLASİK',
      modest: 'TESETTÜR',
      hanger: 'ASKI',
      appointment: 'RANDEVU AL',
      contact: 'İLETİŞİM',
    },
    hero: {
      eyebrow: 'VALENCIA — BURSA // HAUTE COUTURE ATELIER',
      headline: 'MİNA LİDYA',
      subline: 'Valencia’nın avangart mimarisi, Bursa’nın kadim el işçiliğiyle buluşuyor. Koleksiyon deneyiminizi seçin.',
      linePrompt: 'COUTURE DENEYİMİNİ SEÇİN',
      classicTitle: 'KLASİK KOLEKSİYON',
      classicDesc: 'Modern dekolte, heykelsi korse ve transparan Fransız dantelleri.',
      modestTitle: 'TESETTÜR KOUTÜR',
      modestDesc: 'Yüksek yaka mimarisi, zarif uzun kol ve tam tesettür uyumu.',
      ctaPrimary: '3D Küreyi Keşfet',
      ctaSecondary: 'WhatsApp Özel Randevu',
      categoriesEyebrow: 'KATEGORİ SEÇKİSİ',
      categoriesTitle: 'Alt Koleksiyonlar',
      heritageTitle: 'Valencia’dan Bursa’ya Couture Mirası.',
      heritageBody: 'Mina Lidya, Valencia’nın avangart tasarım kodlarını Bursa’nın kadim el işçiliği mirasıyla birleştirerek kişiye özel gelinlik ve couture deneyimi sunar.',
      scriptSlogan: 'Sevgiyle yapıyoruz, aşkla giyiniz...',
      featuredEyebrow: 'ATELIER VİTRİNİ',
      featuredTitle: 'Öne Çıkan Silüetler',
      viewAllInSphere: 'Kategoride Gör',
      showroomsEyebrow: 'RANDEVU & ATÖLYE',
      showroomsTitle: 'Showroomlarımız',
    },
    collection: {
      title: '3D Couture Küresi',
      subtitle: 'Seçili kategoriye ait haute couture silüetler uzamsal kürede.',
      filterTrigger: 'FİLTRE / KATEGORİ',
      filterClose: 'KAPAT',
      lineLabel: 'TESETTÜR UYUMU',
      filterAll: 'KLASİK',
      filterClassic: 'KLASİK',
      filterModest: 'TESETTÜR UYUMLU',
      categoryLabel: 'ALT KATEGORİ',
      fabricLabel: 'KUMAŞ DOKUSU',
      allFabrics: 'Tüm Kumaşlar',
      runwayOnly: 'Sadece ▶ Runway Videolu',
      gownsUnit: 'TASARIM',
      prevCat: 'Önceki',
      nextCat: 'Sonraki',
      openMagazine: 'DERGİYİ AÇ',
      viewGrid: 'Editoryal Grid',
      viewSphere: '3D Küre',
      featuredBadge: 'VİTRİN',
      runwayBadge: 'RUNWAY',
      dragHint: 'KÜREYİ SÜRÜKLE · SEÇMEK İÇİN TIKLA',
      emptyState: 'Bu filtre kombinasyonunda tasarım bulunamadı.',
    },
    product: {
      issueLabel: 'COUTURE EDİSYONU',
      frontCoverTag: 'ÖN KAPAK',
      editorialTitle: 'Editoryal Not & Terzilik',
      codeLabel: 'MODEL KODU',
      lineLabel: 'COUTURE HATTI',
      modestLabel: 'TESETTÜR UYUMU',
      modestYes: 'Tesettür Uyumlu',
      modestNo: 'Klasik Form',
      categoryLabel: 'KATEGORİ',
      silhouetteLabel: 'SİLÜET',
      fabricLabel: 'KUMAŞ',
      necklineLabel: 'YAKA',
      sleeveLabel: 'KOL',
      seasonLabel: 'SEZON',
      bookFitting: 'WHATSAPP İLE RANDEVU AL',
      watchRunway: 'VİDEO ÖRNEK / REEL İZLE',
      downloadPdf: 'PDF KATALOG İNDİR',
      generatingPdf: 'PDF HAZIRLANIYOR...',
      backToSphere: 'KATEGORİ KÜRESİNE DÖN',
      magazineHint: 'SAYFALARI ÇEVİRMEK İÇİN SÜRÜKLEYİN VEYA TIKLAYIN',
      zoomHint: 'KUMAŞ DETAYI İÇİN FOTOĞRAFA DOKUNUN',
      colophonTitle: 'ATELIER KOLOFON',
      colophonNote: 'Her Mina Lidya tasarımı kişiye özel kalıp ve el işçiliğiyle İnegöl ve Valencia atölyelerimizde hazırlanır.',
      spreadLabel: 'SAYFA',
      prevPage: 'ÖNCEKİ',
      nextPage: 'SONRAKİ',
      coverLabel: 'KAPAK',
      backLabel: 'ARKA KAPAK',
    },
    footer: {
      showrooms: 'SHOWROOMLAR',
      collections: 'KOLEKSİYONLAR',
      atelier: 'MİNA LİDYA ATÖLYE',
      rights: 'Tüm Hakları Saklıdır.',
    },
    cookies: {
      eyebrow: '03 // ÇEREZ TERCİHLERİ',
      title: 'Gizlilik & Atelier Deneyimi',
      body: 'Dil tercihinizi, Klasik/Tesettür hat seçiminizi ve 3D sanal prova akıcılığını korumak için çerezler kullanıyoruz.',
      essentialLabel: 'Zorunlu Teknik Çerezler',
      essentialDesc: 'Güvenlik, dil ve hat tercihi durumu (Her Zaman Aktif)',
      experienceLabel: 'Atelier Deneyim & Analitik',
      experienceDesc: '3D sahne önbelleği ve vitrin kişiselleştirme',
      acceptAll: 'TÜMÜNÜ KABUL ET',
      essentialOnly: 'SADECE ZORUNLU',
      manage: 'YÖNET',
      savePreferences: 'TERCİHLERİ KAYDET',
    },
  },
  en: {
    nav: {
      atelier: 'ATELIER',
      collection: 'COLLECTION',
      classic: 'CLASSIC',
      modest: 'MODEST',
      hanger: 'HANGER',
      appointment: 'BOOK FITTING',
      contact: 'CONTACT',
    },
    hero: {
      eyebrow: 'VALENCIA — BURSA // HAUTE COUTURE ATELIER',
      headline: 'MINA LIDYA',
      subline: 'Avant-garde Spanish bridal architecture meets centuries-old Anatolian handcraft. Select your couture line.',
      linePrompt: 'SELECT YOUR COUTURE EXPERIENCE',
      classicTitle: 'CLASSIC COUTURE',
      classicDesc: 'Sculptural bodices, sheer French lace and architectural silhouettes.',
      modestTitle: 'MODEST COUTURE',
      modestDesc: 'High-neck refinement, tailored long sleeves and modest compatibility.',
      ctaPrimary: 'Enter 3D Sphere',
      ctaSecondary: 'Private WhatsApp Fitting',
      categoriesEyebrow: 'CURATED TAXONOMY',
      categoriesTitle: 'Couture Sub-Collections',
      heritageTitle: 'Couture Heritage from Valencia to Bursa.',
      heritageBody: 'Mina Lidya unites Valencia’s avant-garde design codes with Bursa’s ancestral handcraft heritage to deliver a bespoke bridal and couture experience.',
      scriptSlogan: 'Crafted with love, wear it in love...',
      featuredEyebrow: 'ATELIER SHOWCASE',
      featuredTitle: 'Signature Silhouettes',
      viewAllInSphere: 'Open in Sphere',
      showroomsEyebrow: 'APPOINTMENT & ATELIER',
      showroomsTitle: 'Our Showrooms',
    },
    collection: {
      title: '3D Couture Sphere',
      subtitle: 'Category-scoped spatial archive rendered in 3:4 bridal proportions.',
      filterTrigger: 'FILTER / CATEGORY',
      filterClose: 'CLOSE',
      lineLabel: 'MODEST COMPATIBILITY',
      filterAll: 'CLASSIC',
      filterClassic: 'CLASSIC',
      filterModest: 'MODEST COMPATIBLE',
      categoryLabel: 'SUB-CATEGORY',
      fabricLabel: 'FABRICATION',
      allFabrics: 'All Fabrics',
      runwayOnly: '▶ Runway Video Only',
      gownsUnit: 'GOWNS',
      prevCat: 'Prev',
      nextCat: 'Next',
      openMagazine: 'OPEN MAGAZINE',
      viewGrid: 'Editorial Grid',
      viewSphere: '3D Sphere',
      featuredBadge: 'FEATURED',
      runwayBadge: 'RUNWAY',
      dragHint: 'DRAG TO ORBIT · CLICK TO FOCUS',
      emptyState: 'No gowns match the selected filters.',
    },
    product: {
      issueLabel: 'COUTURE ISSUE',
      frontCoverTag: 'COVER',
      editorialTitle: 'Editorial Note & Craft',
      codeLabel: 'MODEL CODE',
      lineLabel: 'COUTURE LINE',
      modestLabel: 'MODEST FIT',
      modestYes: 'Modest Compatible',
      modestNo: 'Classic Form',
      categoryLabel: 'CATEGORY',
      silhouetteLabel: 'SILHOUETTE',
      fabricLabel: 'FABRIC',
      necklineLabel: 'NECKLINE',
      sleeveLabel: 'SLEEVE',
      seasonLabel: 'SEASON',
      bookFitting: 'BOOK PRIVATE FITTING VIA WHATSAPP',
      watchRunway: 'VIDEO SAMPLE / WATCH REEL',
      downloadPdf: 'DOWNLOAD PDF LOOKBOOK',
      generatingPdf: 'PREPARING VECTOR PDF...',
      backToSphere: 'BACK TO CATEGORY SPHERE',
      magazineHint: 'DRAG OR CLICK CORNERS TO TURN EDITORIAL PAGES',
      zoomHint: 'TAP PHOTOGRAPH FOR FABRIC ZOOM',
      colophonTitle: 'ATELIER COLOPHON',
      colophonNote: 'Every Mina Lidya gown is tailored to measure in our Valencia and Bursa couture ateliers.',
      spreadLabel: 'SPREAD',
      prevPage: 'PREV',
      nextPage: 'NEXT',
      coverLabel: 'COVER',
      backLabel: 'COLOPHON',
    },
    footer: {
      showrooms: 'SHOWROOMS',
      collections: 'COLLECTIONS',
      atelier: 'MINA LIDYA ATELIER',
      rights: 'All Rights Reserved.',
    },
    cookies: {
      eyebrow: '03 // COOKIE PREFERENCES',
      title: 'Privacy & Atelier Experience',
      body: 'We use cookies to preserve your language preference, Classic/Modest line selection, and 3D viewing fluidity.',
      essentialLabel: 'Strictly Essential Cookies',
      essentialDesc: 'Security, locale, and couture line state (Always Active)',
      experienceLabel: 'Atelier Experience & Analytics',
      experienceDesc: '3D stage caching and editorial personalization',
      acceptAll: 'ACCEPT ALL',
      essentialOnly: 'ESSENTIAL ONLY',
      manage: 'MANAGE',
      savePreferences: 'SAVE PREFERENCES',
    },
  },
  es: {
    nav: {
      atelier: 'ATELIER',
      collection: 'COLECCIÓN',
      classic: 'CLÁSICO',
      modest: 'MODESTO',
      hanger: 'PERCHA',
      appointment: 'RESERVAR CITA',
      contact: 'CONTACTO',
    },
    hero: {
      eyebrow: 'VALENCIA — BURSA // ALTA COSTURA',
      headline: 'MINA LIDYA',
      subline: 'La arquitectura nupcial vanguardista de Valencia unida a la artesanía ancestral. Elige tu línea.',
      linePrompt: 'ELIGE TU EXPERIENCIA COUTURE',
      classicTitle: 'COLECCIÓN CLÁSICA',
      classicDesc: 'Corsetería escultórica, encaje francés y siluetas arquitectónicas.',
      modestTitle: 'ALTA COSTURA MODESTA',
      modestDesc: 'Cuellos cisne, mangas largas a medida y compatibilidad modesta.',
      ctaPrimary: 'Explorar Esfera 3D',
      ctaSecondary: 'Cita Privada WhatsApp',
      categoriesEyebrow: 'ARCHIVO POR CATEGORÍA',
      categoriesTitle: 'Sub-Colecciones Couture',
      heritageTitle: 'Legado Couture de Valencia a Bursa.',
      heritageBody: 'Mina Lidya une los códigos de diseño vanguardistas de Valencia con el legado artesanal ancestral de Bursa para ofrecer una experiencia nupcial y de alta costura a medida.',
      scriptSlogan: 'Hecho con amor, lúcelo con amor...',
      featuredEyebrow: 'SELECCIÓN ATELIER',
      featuredTitle: 'Siluetas Destacadas',
      viewAllInSphere: 'Ver en Esfera',
      showroomsEyebrow: 'CITA Y ATELIER',
      showroomsTitle: 'Nuestros Ateliers',
    },
    collection: {
      title: 'Esfera Couture 3D',
      subtitle: 'Archivo espacial por categoría en proporciones nupciales 3:4.',
      filterTrigger: 'FILTRO / CATEGORÍA',
      filterClose: 'CERRAR',
      lineLabel: 'COMPATIBILIDAD MODESTA',
      filterAll: 'CLÁSICO',
      filterClassic: 'CLÁSICO',
      filterModest: 'COMPATIBLE MODESTO',
      categoryLabel: 'SUBCATEGORÍA',
      fabricLabel: 'TEJIDO',
      allFabrics: 'Todos los Tejidos',
      runwayOnly: 'Solo con Video ▶ Runway',
      gownsUnit: 'DISEÑOS',
      prevCat: 'Ant.',
      nextCat: 'Sig.',
      openMagazine: 'ABRIR REVISTA',
      viewGrid: 'Cuadrícula',
      viewSphere: 'Esfera 3D',
      featuredBadge: 'DESTACADO',
      runwayBadge: 'RUNWAY',
      dragHint: 'ARRASTRA PARA GIRAR · CLIC PARA ENFOCAR',
      emptyState: 'No hay diseños con estos filtros.',
    },
    product: {
      issueLabel: 'EDICIÓN COUTURE',
      frontCoverTag: 'PORTADA',
      editorialTitle: 'Nota Editorial y Confección',
      codeLabel: 'CÓDIGO',
      lineLabel: 'LÍNEA COUTURE',
      modestLabel: 'MODESTA',
      modestYes: 'Compatible Modesta',
      modestNo: 'Corte Clásico',
      categoryLabel: 'CATEGORÍA',
      silhouetteLabel: 'SILUETA',
      fabricLabel: 'TEJIDO',
      necklineLabel: 'ESCOTE',
      sleeveLabel: 'MANGA',
      seasonLabel: 'TEMPORADA',
      bookFitting: 'RESERVAR CITA POR WHATSAPP',
      watchRunway: 'VER VIDEO / PASARELA',
      downloadPdf: 'DESCARGAR CATÁLOGO PDF',
      generatingPdf: 'GENERANDO PDF VECTORIAL...',
      backToSphere: 'VOLVER A LA ESFERA',
      magazineHint: 'ARRASTRA O HAZ CLIC PARA PASAR LAS PÁGINAS',
      zoomHint: 'TOCA LA FOTO PARA AMPLIAR EL TEJIDO',
      colophonTitle: 'COLOFÓN ATELIER',
      colophonNote: 'Cada diseño de Mina Lidya se confecciona a medida en nuestros ateliers de Valencia y Bursa.',
      spreadLabel: 'PÁGINAS',
      prevPage: 'ANT.',
      nextPage: 'SIG.',
      coverLabel: 'PORTADA',
      backLabel: 'CONTRAPORTADA',
    },
    footer: {
      showrooms: 'ATELIERS',
      collections: 'COLECCIONES',
      atelier: 'ATELIER MINA LIDYA',
      rights: 'Todos los derechos reservados.',
    },
    cookies: {
      eyebrow: '03 // PREFERENCIAS DE COOKIES',
      title: 'Privacidad y Experiencia Atelier',
      body: 'Utilizamos cookies para conservar tu idioma, la línea Clásico/Modesto y la fluidez de la experiencia 3D.',
      essentialLabel: 'Cookies Técnicas Esenciales',
      essentialDesc: 'Seguridad, idioma y selección de línea couture (Siempre Activas)',
      experienceLabel: 'Experiencia Atelier y Analítica',
      experienceDesc: 'Caché 3D y personalización editorial',
      acceptAll: 'ACEPTAR TODO',
      essentialOnly: 'SOLO ESENCIALES',
      manage: 'GESTIONAR',
      savePreferences: 'GUARDAR PREFERENCIAS',
    },
  },
};

export function isSupportedLocale(value: string | undefined): value is SupportedLocale {
  return value === 'tr' || value === 'en' || value === 'es';
}

export function getLocaleFromUrl(url: URL): SupportedLocale {
  const firstSegment = url.pathname.split('/').filter(Boolean)[0];
  return isSupportedLocale(firstSegment) ? firstSegment : DEFAULT_LOCALE;
}

export function getUi(locale: SupportedLocale): UiDictionary {
  return UI_DICTIONARY[locale] ?? UI_DICTIONARY[DEFAULT_LOCALE];
}

export function getLocalizedPath(locale: SupportedLocale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return clean;
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

export function getGalleryPath(locale: SupportedLocale, category?: string, line?: 'classic' | 'modest'): string {
  const seg = ROUTE_SEGMENTS[locale].gallery;
  const base = locale === DEFAULT_LOCALE ? `/${seg}` : `/${locale}/${seg}`;
  const params = new URLSearchParams();
  if (line) params.set('line', line);
  if (category) params.set('category', category);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function getProductPath(locale: SupportedLocale, slug: string): string {
  const seg = ROUTE_SEGMENTS[locale].product;
  return locale === DEFAULT_LOCALE ? `/${seg}/${slug}` : `/${locale}/${seg}/${slug}`;
}

export function getSwitchLocalePath(pathname: string, targetLocale: SupportedLocale): string {
  const segments = pathname.split('/').filter(Boolean);
  const hasLocalePrefix = segments[0] && isSupportedLocale(segments[0]);
  const rest = hasLocalePrefix ? segments.slice(1) : segments;

  if (rest.length === 0) {
    return getLocalizedPath(targetLocale, '/');
  }

  const first = rest[0];
  if (first === 'koleksiyon' || first === 'collection' || first === 'coleccion') {
    return getGalleryPath(targetLocale);
  }
  if ((first === 'urun' || first === 'gown' || first === 'vestido') && rest[1]) {
    return getProductPath(targetLocale, rest[1]);
  }

  return getLocalizedPath(targetLocale, `/${rest.join('/')}`);
}
