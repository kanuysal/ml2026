import type { CoutureLine, LocalizedString, SupportedLocale } from '../types/couture';

export type CoutureTaxonomyGroup = 'line' | 'silhouette' | 'fabric' | 'neckline' | 'sleeve' | 'category';

const entry = (tr: string, en: string, es: string): LocalizedString => ({ tr, en, es });

/**
 * Normalized Couture Taxonomy Dictionary.
 * Automatically translates structured bridal attributes across TR, EN, and ES
 * (extensible to fr/de/it by adding keys to `LocalizedString` and entries here).
 */
export const COUTURE_TAXONOMY: Record<CoutureTaxonomyGroup, Record<string, LocalizedString>> = {
  line: {
    classic: entry('Klasik Koleksiyon', 'Classic Couture', 'Colección Clásica'),
    modest: entry('Modern Tesettür', 'Modest Couture', 'Alta Costura Modesta'),
    both: entry('Klasik & Tesettür Uyumlu', 'Classic & Modest Adaptable', 'Clásica y Modesta'),
  },

  silhouette: {
    'a-line': entry('A-Kesim', 'A-Line', 'Corte en A'),
    mermaid: entry('Balık Kesim', 'Mermaid', 'Corte Sirena'),
    princess: entry('Prenses Kesim', 'Princess / Ballgown', 'Corte Princesa'),
    helen: entry('Helen Kesim', 'Grecian / Helen', 'Estilo Helen'),
    midi: entry('Midi Boy', 'Midi', 'Midi'),
    maxi: entry('Maxi Boy', 'Maxi', 'Maxi'),
    mini: entry('Mini Boy', 'Mini', 'Mini'),
    slit: entry('Yırtmaçlı', 'High Slit', 'Con Abertura'),
    'double-skirt': entry('Çift Etek (Demonte)', 'Detachable Overskirt', 'Sobrefalda Desmontable'),
    shalwar: entry('Şalvar Form', 'Couture Shalwar', 'Shalwar'),
    other: entry('Özel Silüet', 'Editorial Silhouette', 'Silueta Editorial'),
  },

  fabric: {
    'french-lace': entry('Fransız Danteli', 'French Lace', 'Encaje Francés'),
    'embroidered-lace': entry('İşlemeli Dantel', 'Embroidered Lace', 'Encaje Bordado'),
    'hand-beadwork': entry('Kasnak El İşlemesi', 'Tambour Hand Beadwork', 'Bordado Artesanal'),
    'handcraft': entry('El İşlemesi', 'Handcrafted Appliqué', 'Aplicación Artesanal'),
    'silk-mikado': entry('İpek Mikado', 'Silk Mikado', 'Mikado de Seda'),
    crepe: entry('Krep', 'Sculpted Crepe', 'Crepé'),
    organza: entry('Organze', 'Silk Organza', 'Organza de Seda'),
    tulle: entry('Tül', 'Silk Tulle', 'Tul'),
    satin: entry('Saten', 'Duchesse Satin', 'Satén Duquesa'),
    velvet: entry('Kadife', 'Silk Velvet', 'Terciopelo'),
    chiffon: entry('Şifon', 'Chiffon', 'Gasa'),
    '3d-floral': entry('3 Boyutlu Çiçek İşleme', '3D Floral Appliqué', 'Flores 3D'),
    'crystal-tassel': entry('Taş Püsküllü', 'Crystal Fringe', 'Flecos de Cristal'),
    feather: entry('Tüy Detaylı', 'Ostrich Feather Trim', 'Detalle de Plumas'),
  },

  neckline: {
    'high-neck': entry('Hakim Yaka', 'High / Mock Neck', 'Cuello Cisne'),
    sweetheart: entry('Kalp Yaka', 'Sweetheart', 'Escote Corazón'),
    strapless: entry('Straplez', 'Strapless', 'Palabra de Honor'),
    'v-neck': entry('V Yaka', 'V-Neck', 'Escote en V'),
    'deep-v': entry('Derin V Yaka', 'Plunging V-Neck', 'Escote en V Profundo'),
    bateau: entry('Kayık Yaka', 'Bateau / Boat Neck', 'Escote Barco'),
    round: entry('Bisiklet / Yuvarlak Yaka', 'Jewel / Round Neck', 'Cuello Redondo'),
    'm-neck': entry('M Yaka', 'Sculpted M-Neckline', 'Escote en M'),
    halter: entry('Halter Yaka', 'Halter Neck', 'Cuello Halter'),
    square: entry('Kare Yaka', 'Square Neckline', 'Escote Cuadrado'),
    queen: entry('Taç Yaka', 'Queen Anne Neckline', 'Escote Reina'),
  },

  sleeve: {
    'long-sleeve': entry('Uzun Kol', 'Long Sleeve', 'Manga Larga'),
    sleeveless: entry('Kolsuz', 'Sleeveless', 'Sin Mangas'),
    'bell-sleeve': entry('İspanyol Kol', 'Bell / Flare Sleeve', 'Manga Campana'),
    'off-shoulder': entry('Düşük Kol', 'Off-the-Shoulder', 'Hombros Descubiertos'),
    'puff-sleeve': entry('Karpuz / Balon Kol', 'Sculpted Puff Sleeve', 'Manga Abullonada'),
    'one-shoulder': entry('Tek Omuz / Tek Kollu', 'Asymmetric One-Shoulder', 'Un Hombro'),
    'spaghetti-strap': entry('İp / Spagetti Askı', 'Delicate Straps', 'Tirantes Finos'),
    'wide-strap': entry('Kalın Askılı', 'Structured Straps', 'Tirantes Anchos'),
    'short-sleeve': entry('Kısa Kol', 'Cap / Short Sleeve', 'Manga Corta'),
  },

  category: {
    gelinlik: entry('Gelinlik', 'Bridal Gown', 'Vestido de Novia'),
    'tesettur-gelinlik': entry('Tesettür Gelinlik', 'Modest Bridal Gown', 'Novia Modesta'),
    nikah: entry('Nikah Elbisesi', 'Civil Ceremony', 'Ceremonia Civil'),
    'tesettur-nikah': entry('Tesettür Nikah Elbisesi', 'Modest Civil Ceremony', 'Ceremonia Civil Modesta'),
    'nisan-elbisesi': entry('Nişan Elbisesi', 'Engagement Couture', 'Vestido de Compromiso'),
    'tesettur-nisanlik': entry('Tesettür Nişanlık', 'Modest Engagement', 'Compromiso Modesto'),
    'soz-elbisesi': entry('Söz Elbisesi', 'Promise Gown', 'Vestido de Pedida'),
    'tesettur-soz-elbisesi': entry('Tesettür Söz Elbisesi', 'Modest Promise Gown', 'Pedida Modesta'),
    'kina-elbisesi': entry('Kına Elbisesi', 'Henna Ceremony', 'Vestido de Henna'),
    'tesettur-kinalik': entry('Tesettür Kınalık', 'Modest Henna Couture', 'Henna Modesta'),
    kaftan: entry('Kaftan', 'Ceremonial Kaftan', 'Caftán Ceremonial'),
    'tesettur-kaftan': entry('Tesettür Kaftan', 'Modest Kaftan', 'Caftán Modesto'),
    salvar: entry('Şalvar', 'Couture Shalwar', 'Shalwar de Gala'),
    'after-party': entry('After Party', 'After Party', 'After Party'),
    'tesettur-after-party': entry('Tesettür After Party', 'Modest After Party', 'After Party Modesto'),
    abiye: entry('Abiye', 'Evening Couture', 'Alta Costura de Noche'),
    'tesettur-abiye': entry('Tesettür Abiye', 'Modest Evening Couture', 'Noche Modesta'),
    buyukbeden: entry('Büyük Beden', 'Curvy Atelier', 'Tallas Curvy'),
    'tesettur-curvy': entry('Tesettür Büyük Beden', 'Modest Curvy Atelier', 'Curvy Modesta'),
    outlet: entry('Atelier Arşiv / Outlet', 'Atelier Archive', 'Archivo Atelier'),
    'tesettur-outlet': entry('Tesettür Arşiv / Outlet', 'Modest Archive', 'Archivo Modesto'),
  },
};

const ALIAS_MAP: Record<CoutureTaxonomyGroup, Record<string, string>> = {
  line: {
    klasik: 'classic',
    classic: 'classic',
    tesettur: 'modest',
    modest: 'modest',
    both: 'both',
    evet: 'modest',
    hayir: 'classic',
  },
  silhouette: {
    'a kesim': 'a-line',
    'a-kesim': 'a-line',
    'a-line': 'a-line',
    balik: 'mermaid',
    mermaid: 'mermaid',
    prenses: 'princess',
    princess: 'princess',
    helen: 'helen',
    midi: 'midi',
    maxi: 'maxi',
    mini: 'mini',
    yirtmacli: 'slit',
    'cift etek': 'double-skirt',
    salvar: 'shalwar',
    diger: 'other',
  },
  fabric: {
    'fransiz dantel': 'french-lace',
    'fransiz danteli': 'french-lace',
    'islemeli dantel': 'embroidered-lace',
    'kasnak el islemesi': 'hand-beadwork',
    'el islemesi': 'handcraft',
    'ipek mikado': 'silk-mikado',
    mikado: 'silk-mikado',
    krep: 'crepe',
    organze: 'organza',
    tul: 'tulle',
    saten: 'satin',
    kadife: 'velvet',
    sifon: 'chiffon',
    'uc boyutlu cicek': '3d-floral',
    'tas puskullu': 'crystal-tassel',
    'tuy detayli': 'feather',
  },
  neckline: {
    'hakim yaka': 'high-neck',
    'kalp yaka': 'sweetheart',
    straplez: 'strapless',
    'v yaka': 'v-neck',
    'derin v yaka': 'deep-v',
    'kayik yaka': 'bateau',
    'yuvarlak yaka': 'round',
    'm yaka': 'm-neck',
    'halter yaka': 'halter',
    'kare yaka': 'square',
    'tac yaka': 'queen',
  },
  sleeve: {
    'uzun kol': 'long-sleeve',
    kolsuz: 'sleeveless',
    'ispanyol kol': 'bell-sleeve',
    'dusuk kol': 'off-shoulder',
    'karpuz kol': 'puff-sleeve',
    'balon kol': 'puff-sleeve',
    'tek kollu': 'one-shoulder',
    'tek omuz': 'one-shoulder',
    'ip askili': 'spaghetti-strap',
    'spagetti aski': 'spaghetti-strap',
    'kalin askili': 'wide-strap',
    'kalin askili kol': 'wide-strap',
    'kisa kol': 'short-sleeve',
  },
  category: {},
};

export function normalizeTurkishToken(raw: string): string {
  return raw
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCoutureTerm(group: CoutureTaxonomyGroup, rawValue: string): string {
  const cleaned = normalizeTurkishToken(rawValue);
  if (!cleaned) return '';
  if (COUTURE_TAXONOMY[group][cleaned]) return cleaned;

  const firstToken = cleaned.split(',')[0]?.trim() ?? cleaned;
  const alias = ALIAS_MAP[group][cleaned] ?? ALIAS_MAP[group][firstToken];
  if (alias) return alias;

  for (const [needle, key] of Object.entries(ALIAS_MAP[group])) {
    if (cleaned.includes(needle)) return key;
  }

  return rawValue.trim();
}

export function translateCoutureTerm(
  group: CoutureTaxonomyGroup,
  keyOrRaw: string | undefined,
  locale: SupportedLocale
): string {
  if (!keyOrRaw) return '';
  const direct = COUTURE_TAXONOMY[group][keyOrRaw];
  if (direct) return direct[locale] ?? direct.en ?? direct.tr;

  const normalized = normalizeCoutureTerm(group, keyOrRaw);
  const resolved = COUTURE_TAXONOMY[group][normalized];
  if (resolved) return resolved[locale] ?? resolved.en ?? resolved.tr;

  return keyOrRaw;
}

export const CANONICAL_CATEGORY_SLUGS = [
  'gelinlik',
  'nisan-elbisesi',
  'soz-elbisesi',
  'kina-elbisesi',
  'kaftan',
  'after-party',
  'abiye',
  'nikah',
  'buyukbeden',
  'outlet',
] as const;

export type CanonicalCategorySlug = (typeof CANONICAL_CATEGORY_SLUGS)[number];

export const CATEGORY_CONSOLIDATION_MAP: Record<string, CanonicalCategorySlug> = {
  gelinlik: 'gelinlik',
  'tesettur-gelinlik': 'gelinlik',
  nikah: 'nikah',
  'tesettur-nikah': 'nikah',
  'nisan-elbisesi': 'nisan-elbisesi',
  'tesettur-nisanlik': 'nisan-elbisesi',
  'soz-elbisesi': 'soz-elbisesi',
  'tesettur-soz-elbisesi': 'soz-elbisesi',
  'kina-elbisesi': 'kina-elbisesi',
  'tesettur-kinalik': 'kina-elbisesi',
  kaftan: 'kaftan',
  'tesettur-kaftan': 'kaftan',
  salvar: 'kaftan',
  'after-party': 'after-party',
  'tesettur-after-party': 'after-party',
  abiye: 'abiye',
  'tesettur-abiye': 'abiye',
  buyukbeden: 'buyukbeden',
  'tesettur-curvy': 'buyukbeden',
  outlet: 'outlet',
  'tesettur-outlet': 'outlet',
};

export function normalizeCategorySlug(rawSlug: string): CanonicalCategorySlug | null {
  const clean = rawSlug.trim().toLowerCase();
  return CATEGORY_CONSOLIDATION_MAP[clean] ?? null;
}

export function normalizeCategoryList(rawSlugs: string[]): CanonicalCategorySlug[] {
  const result = new Set<CanonicalCategorySlug>();
  for (const slug of rawSlugs) {
    const mapped = normalizeCategorySlug(slug);
    if (mapped) result.add(mapped);
  }
  return Array.from(result);
}

export function translateLineLabel(line: CoutureLine, locale: SupportedLocale): string {
  return translateCoutureTerm('line', line, locale);
}

export function translateFabricList(raw: string | undefined, locale: SupportedLocale): string {
  if (!raw) return '';
  return raw
    .split(',')
    .map((part) => translateCoutureTerm('fabric', part.trim(), locale))
    .filter(Boolean)
    .join(' · ');
}
