export type SupportedLocale = 'tr' | 'en' | 'es';

export type LocalizedString = Record<SupportedLocale, string> & Record<string, string>;

export type CoutureLine = 'classic' | 'modest' | 'both';

export interface ColorSwatch {
  name: string;
  hex: string;
}

export interface AttributePoolConfig {
  silhouettes?: string[];
  fabrics?: string[];
  necklines?: string[];
  sleeves?: string[];
  trains?: string[];
  seasons?: string[];
  sizes?: string[];
  colors?: ColorSwatch[];
}

export interface CoutureSpecs {
  modestCompatible?: boolean;
  silhouette?: string;
  fabric?: string;
  neckline?: string;
  sleeve?: string;
  train?: string;
  season?: string;
  sizes?: string[];
  colors?: string[];
  customTags?: string[];
}

export interface CoutureProduct {
  id: string;
  code: string;
  slug: string;
  line: CoutureLine;
  categories: string[];
  featured: boolean;
  marqueeCategories?: string[];
  rank: number | null;
  hidden: boolean;
  title: LocalizedString;
  editorialNote: LocalizedString;
  specs: CoutureSpecs;
  keywords?: string[];
  coverImage: string;
  gallery: string[];
  videoUrl: string | null;
  whatsappPhone: string;
  legacyWpId?: number;
  createdAt: string;
  localExclusive?: boolean;
  originSite?: 'com' | 'wedding' | 'eu' | 'inegol' | string;
}

export interface ShowroomConfig {
  id: string;
  city: string;
  country: string;
  label: LocalizedString;
  address: string;
  whatsappPhone: string;
  displayPhone: string;
  email: string;
  isPrimary?: boolean;
}

export interface CategoryDefinition {
  slug: string;
  modestSlug?: string;
  line: CoutureLine;
  order: number;
  label: LocalizedString;
  modestLabel?: LocalizedString;
  classicProductId?: string;
  modestProductId?: string;
}

export interface HomepagePopupConfig {
  enabled: boolean;
  title: LocalizedString;
  body: LocalizedString;
  ctaText: LocalizedString;
  ctaUrl: string;
  secondaryCtaText?: LocalizedString;
  secondaryCtaUrl?: string;
  mediaMode?: 'none' | 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  delaySeconds: number;
  autoCloseSeconds: number;
  align: 'left' | 'center' | 'right';
  theme: 'alabaster' | 'obsidian' | 'frosted' | 'champagne';
  fontFamily?: 'cinzel' | 'serif' | 'sans';
  fontSize?: 'sm' | 'md' | 'lg';
}

export interface SatelliteTarget {
  id: string;
  label: string;
  domain: string;
  repo: string;
  branch: string;
  enabled: boolean;
}

export interface SiteConfig {
  brand: {
    name: string;
    legalName: string;
    domain: string;
    ecosystemDomains: string[];
    tagline: LocalizedString;
    heritage: LocalizedString;
  };
  defaultWhatsappPhone: string;
  showrooms: ShowroomConfig[];
  socials: {
    instagram: string;
    instagramHandle: string;
    facebook: string;
    googleReviews?: string;
    googleReviewWrite?: string;
  };
  seo: {
    siteName: string;
    defaultTitle: LocalizedString;
    defaultDescription: LocalizedString;
    ogImage: string;
  };
  categories: CategoryDefinition[];
  popup: HomepagePopupConfig;
  satellites?: SatelliteTarget[];
  attributePool?: AttributePoolConfig;
  displayPreferences?: {
    defaultCollectionView?: 'auto' | 'sphere' | 'grid';
    mobileHeroMotion?: 'auto' | 'on' | 'off';
  };
}