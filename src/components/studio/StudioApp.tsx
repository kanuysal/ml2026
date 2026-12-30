import { useCallback, useEffect, useMemo, useState, type DragEvent, type SyntheticEvent } from 'react';
import { translateCoutureTerm, translateFabricList } from '../../i18n/couture-taxonomy';
import { BRAND_LOGO_PATH, BRAND_LOGO_VIEWBOX } from '../../lib/brand-logo';
import { AtelierButton } from '../atelier-gallery/AtelierButton';
import { compareNewestDesc, isValidRunwayUrl, matchesCoutureLine } from '../../lib/couture';
import {
  aggregateAttributePools,
  computeNextModelCode,
  findOrphanMediaFiles,
  optimizeCoutureImage,
  slugifyTr,
} from '../../lib/studio-helpers';
import type {
  CategoryDefinition,
  CoutureLine,
  CoutureProduct,
  HomepagePopupConfig,
  SatelliteTarget,
  SiteConfig,
} from '../../types/couture';

const SESSION_KEY = 'ml_studio_pin';
const DRAFT_KEY = 'ml_studio_draft_v1';

const DEFAULT_SATELLITES: SatelliteTarget[] = [
  {
    id: 'wedding',
    label: 'minalidya.wedding',
    domain: 'https://minalidya.wedding',
    repo: 'kanuysal/wedding.premium',
    branch: 'main',
    enabled: true,
  },
  {
    id: 'eu',
    label: 'minalidya.eu',
    domain: 'https://minalidya.eu',
    repo: 'kanuysal/MLes',
    branch: 'main',
    enabled: true,
  },
  {
    id: 'inegol',
    label: 'inegolgelinlik.com',
    domain: 'https://inegolgelinlik.com',
    repo: 'kanuysal/inegolgelinlik',
    branch: 'main',
    enabled: false,
  },
];

interface SyncStatusEntry {
  state: 'queued' | 'dispatched' | 'error';
  message: string;
  httpStatus?: number;
}

type MobileHeroMotionPref = 'auto' | 'on' | 'off';
type DefaultCollectionViewPref = 'auto' | 'sphere' | 'grid';

interface StudioDisplayConfig extends SiteConfig {
  displayPreferences?: {
    mobileHeroMotion?: MobileHeroMotionPref;
    defaultCollectionView?: DefaultCollectionViewPref;
  };
}

interface SavedDraftEnvelope {
  updatedAt: string;
  product: CoutureProduct;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Görsel okunamadı'));
    reader.readAsDataURL(blob);
  });
}

async function buildThumbDataUrlFromImageUrl(imageUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetW = 480;
      const targetH = 640;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { colorSpace: 'srgb' }) || canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas oluşturulamadı'));
        return;
      }
      const imgRatio = img.width / Math.max(img.height, 1);
      const boxRatio = targetW / targetH;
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
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL('image/webp', 0.84));
    };
    img.onerror = () => reject(new Error('Kapak görseli yüklenemedi'));
    img.src = imageUrl;
  });
}

export function StudioApp() {
  const [pin, setPin] = useState<string>(() =>
    typeof window !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) ?? '' : ''
  );
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [mode, setMode] = useState<'local' | 'cloudflare'>('local');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [collection, setCollection] = useState<CoutureProduct[]>([]);
  const [config, setConfig] = useState<StudioDisplayConfig | null>(null);
  const [mediaFiles, setMediaFiles] = useState<string[]>([]);
  const [thumbFiles, setThumbFiles] = useState<string[]>([]);
  const [videoFiles, setVideoFiles] = useState<string[]>([]);

  const [tab, setTab] = useState<'collection' | 'marquee' | 'popup' | 'satellites'>('collection');
  const [syncingSatellites, setSyncingSatellites] = useState(false);
  const [syncStatuses, setSyncStatuses] = useState<Record<string, SyncStatusEntry>>({});
  const [customSatLabel, setCustomSatLabel] = useState('');
  const [customSatDomain, setCustomSatDomain] = useState('');
  const [customSatRepo, setCustomSatRepo] = useState('');
  const [customSatBranch, setCustomSatBranch] = useState('main');
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterLine, setFilterLine] = useState<'all' | CoutureLine>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'hidden' | 'featured'>('all');

  const [editing, setEditing] = useState<CoutureProduct | null>(null);
  const [previewLightboxUrl, setPreviewLightboxUrl] = useState<string | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<SavedDraftEnvelope | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoutureProduct | null>(null);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showPopupMediaPicker, setShowPopupMediaPicker] = useState(false);
  const [showPopupVideoPicker, setShowPopupVideoPicker] = useState(false);
  const [mediaQuery, setMediaQuery] = useState('');
  const [mediaLimit, setMediaLimit] = useState(48);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingPopupMedia, setUploadingPopupMedia] = useState(false);
  const [uploadingPopupVideo, setUploadingPopupVideo] = useState(false);
  const [popupLangTab, setPopupLangTab] = useState<'tr' | 'en' | 'es'>('tr');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const [keywordInput, setKeywordInput] = useState('');
  const [newAttrGroup, setNewAttrGroup] = useState<
    'silhouettes' | 'fabrics' | 'necklines' | 'sleeves' | 'trains' | 'seasons' | 'sizes'
  >('fabrics');
  const [newAttrValue, setNewAttrValue] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#C5A880');

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3800);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedDraftEnvelope;
        if (parsed?.product?.id) {
          setRecoveryDraft(parsed);
        }
      }
    } catch {
      // ignore invalid draft
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !editing) return;
    const envelope: SavedDraftEnvelope = {
      updatedAt: new Date().toISOString(),
      product: editing,
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(envelope));
    } catch {
      // ignore storage quota errors
    }
  }, [editing]);

  const clearDraftStorage = () => {
    setRecoveryDraft(null);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  const fetchState = useCallback(async (activePin: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/studio/state', {
        headers: { 'X-Studio-Pin': activePin },
      });
      if (res.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        setUnlocked(false);
        setAuthError('PIN doğrulanamadı.');
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        mode?: 'local' | 'cloudflare';
        collection?: CoutureProduct[];
        config?: StudioDisplayConfig;
        mediaFiles?: string[];
        thumbFiles?: string[];
        videoFiles?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Yükleme hatası');
      }
      const loadedCol = data.collection || [];
      setMode(data.mode || 'local');
      setCollection(loadedCol);
      setConfig(data.config || null);

      const mergedMedia = new Set<string>(data.mediaFiles || []);
      for (const item of loadedCol) {
        if (item.coverImage?.startsWith('/uploads/couture/')) {
          const f = item.coverImage.split('/').pop();
          if (f) mergedMedia.add(f);
        }
        for (const g of item.gallery || []) {
          if (g?.startsWith('/uploads/couture/')) {
            const f = g.split('/').pop();
            if (f) mergedMedia.add(f);
          }
        }
      }
      setMediaFiles(Array.from(mergedMedia).sort());
      setThumbFiles(data.thumbFiles || []);
      setVideoFiles(data.videoFiles || []);
      setUnlocked(true);
      setAuthError('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Bağlantı hatası');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pin) void fetchState(pin);
  }, [pin, fetchState]);

  const thumbSet = useMemo(() => new Set(thumbFiles), [thumbFiles]);

  const resolvePreviewSrc = useCallback(
    (url: string): string => {
      if (!url) return '';
      if (!url.startsWith('/uploads/couture/')) return url;
      const fname = url.split('/').pop() || '';
      if (fname && thumbSet.has(fname)) {
        return `/uploads/couture/thumbs/${fname}`;
      }
      return url;
    },
    [thumbSet]
  );

  const mediaMetaMap = useMemo(() => {
    const map = new Map<string, { label: string; searchBlob: string }>();
    for (const p of collection) {
      const title = p.title.tr || p.title.en || p.code;
      const catStr = p.categories.join(' ');
      const allUrls = [p.coverImage, ...(p.gallery || [])];
      for (const u of allUrls) {
        if (!u?.startsWith('/uploads/couture/')) continue;
        const fname = u.split('/').pop();
        if (!fname) continue;
        const prev = map.get(fname);
        if (!prev) {
          map.set(fname, {
            label: title,
            searchBlob: `${fname} ${title} ${p.code} ${catStr}`.toLowerCase(),
          });
        } else if (!prev.searchBlob.includes(title.toLowerCase())) {
          map.set(fname, {
            label: `${prev.label}, ${title}`,
            searchBlob: `${prev.searchBlob} ${title} ${p.code} ${catStr}`.toLowerCase(),
          });
        }
      }
    }
    return map;
  }, [collection]);

  const filteredLibraryFiles = useMemo(() => {
    const q = mediaQuery.trim().toLowerCase();
    if (!q) return mediaFiles;
    const tokens = q.split(/\s+/).filter(Boolean);
    return mediaFiles.filter((fname) => {
      const meta = mediaMetaMap.get(fname);
      const hay = meta ? meta.searchBlob : fname.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }, [mediaFiles, mediaQuery, mediaMetaMap]);

  const handleUnlock = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/studio/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pinInput },
        body: JSON.stringify({ pin: pinInput }),
      });
      if (!res.ok) {
        setAuthError('Geçersiz PIN.');
        return;
      }
      sessionStorage.setItem(SESSION_KEY, pinInput);
      setPin(pinInput);
    } catch {
      setAuthError('Sunucu erişilemedi.');
    }
  };

  const persistCollection = async (next: CoutureProduct[], msg: string): Promise<boolean> => {
    setSaving(true);
    setCollection(next);
    try {
      const res = await fetch('/api/studio/save-collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify({ collection: next, message: msg }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Kayıt başarısız');
      notify(mode === 'local' ? '✓ Diske kaydedildi' : '✓ GitHub & Cloudflare güncellendi');
      return true;
    } catch (err) {
      notify(`Hata: ${err instanceof Error ? err.message : 'Kayıt başarısız'}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const persistConfig = async (nextCfg: StudioDisplayConfig, customMsg?: string): Promise<boolean> => {
    setSaving(true);
    setConfig(nextCfg);
    try {
      const res = await fetch('/api/studio/save-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify({
          config: nextCfg,
          message: customMsg || 'chore(studio): update site config & display preferences',
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Kayıt başarısız');
      notify(mode === 'local' ? '✓ Ayarlar diske kaydedildi' : '✓ Ayarlar GitHub’a işlendi');
      return true;
    } catch (err) {
      notify(`Hata: ${err instanceof Error ? err.message : 'Kayıt başarısız'}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const ensureCoverThumbnailExists = async (coverUrl: string): Promise<void> => {
    if (!coverUrl || !coverUrl.startsWith('/uploads/couture/')) return;
    const fileName = coverUrl.split('/').pop();
    if (!fileName || thumbSet.has(fileName)) return;

    try {
      const origRes = await fetch(coverUrl);
      if (!origRes.ok) return;
      const origBlob = await origRes.blob();
      const [fullBase64, thumbBase64] = await Promise.all([
        blobToDataUrl(origBlob),
        buildThumbDataUrlFromImageUrl(coverUrl),
      ]);
      const upRes = await fetch('/api/studio/upload-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify({ fileName, fullBase64, thumbBase64 }),
      });
      if (upRes.ok) {
        setThumbFiles((prev) => Array.from(new Set([...prev, fileName])).sort());
      }
    } catch {
      // non-fatal
    }
  };

  const attrPools = useMemo(
    () => aggregateAttributePools(collection, config?.attributePool),
    [collection, config?.attributePool]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collection.filter((item) => {
      if (filterCategory !== 'all' && !item.categories.includes(filterCategory)) return false;
      if (filterLine !== 'all' && item.line !== filterLine) return false;
      if (filterStatus === 'published' && item.hidden) return false;
      if (filterStatus === 'hidden' && !item.hidden) return false;
      if (filterStatus === 'featured' && !item.featured) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.title.tr || '').toLowerCase().includes(q) ||
        (item.title.en || '').toLowerCase().includes(q) ||
        (item.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [collection, search, filterCategory, filterLine, filterStatus]);

  const categoriesList = useMemo(
    () => (config?.categories ?? []).slice().sort((a, b) => a.order - b.order),
    [config]
  );

  const marqueePreviewByLine = useMemo(() => {
    const computeForLine = (line: 'classic' | 'modest') => {
      const visible = collection.filter((p) => !p.hidden && matchesCoutureLine(p, line));
      const buckets = categoriesList.map((def) => {
        const matchingNewest = visible
          .filter((p) => p.categories.includes(def.slug))
          .slice()
          .sort(compareNewestDesc);
        return { def, matchingNewest };
      });

      const usedIds = new Set<string>();
      const usedImages = new Set<string>();
      const chosen = new Map<string, { product: CoutureProduct | null; isManual: boolean }>();

      for (const b of buckets) {
        const pinnedId = line === 'modest' ? b.def.modestProductId : b.def.classicProductId;
        if (pinnedId) {
          const found = b.matchingNewest.find(
            (p) => p.id === pinnedId || p.slug === pinnedId || p.code === pinnedId
          );
          if (found) {
            chosen.set(b.def.slug, { product: found, isManual: true });
            usedIds.add(found.id);
            if (found.coverImage) usedImages.add(found.coverImage);
          }
        }
      }

      const remaining = buckets
        .filter((b) => !chosen.has(b.def.slug) && b.matchingNewest.length > 0)
        .slice()
        .sort((a, b) => a.matchingNewest.length - b.matchingNewest.length);

      for (const b of remaining) {
        const pick =
          b.matchingNewest.find((p) => !usedIds.has(p.id) && !usedImages.has(p.coverImage)) ??
          b.matchingNewest.find((p) => !usedIds.has(p.id)) ??
          b.matchingNewest[0] ??
          null;
        if (pick) {
          chosen.set(b.def.slug, { product: pick, isManual: false });
          usedIds.add(pick.id);
          if (pick.coverImage) usedImages.add(pick.coverImage);
        }
      }

      return { buckets, chosen };
    };

    return {
      classic: computeForLine('classic'),
      modest: computeForLine('modest'),
    };
  }, [collection, categoriesList]);

  const updateCategoryMarqueePin = (
    catSlug: string,
    line: 'classic' | 'modest',
    productId: string
  ) => {
    if (!config) return;
    const nextCats: CategoryDefinition[] = config.categories.map((cat) => {
      if (cat.slug !== catSlug) return cat;
      if (line === 'modest') {
        return { ...cat, modestProductId: productId || undefined };
      }
      return { ...cat, classicProductId: productId || undefined };
    });
    setConfig({ ...config, categories: nextCats });
  };

  const editingImages = useMemo(() => {
    if (!editing) return [];
    return Array.from(new Set([editing.coverImage, ...(editing.gallery || [])].filter(Boolean)));
  }, [editing]);

  const setEditingImages = (orderedUrls: string[]) => {
    if (!editing) return;
    const clean = Array.from(new Set(orderedUrls.filter(Boolean)));
    setEditing({
      ...editing,
      coverImage: clean[0] ?? '',
      gallery: clean,
    });
  };

  const promoteToCover = (url: string) => {
    if (!editing) return;
    const rest = editingImages.filter((u) => u !== url);
    setEditingImages([url, ...rest]);
    notify('★ Ana kapak görseli güncellendi');
  };

  const removeImageFromProduct = (url: string) => {
    if (!editing) return;
    const remaining = editingImages.filter((u) => u !== url);
    setEditingImages(remaining);
  };

  const toggleImageFromLibrary = (url: string, makeCover = false) => {
    if (!editing) return;
    if (makeCover) {
      const rest = editingImages.filter((u) => u !== url);
      setEditingImages([url, ...rest]);
      notify('★ Kütüphaneden ana görsel olarak atandı');
      return;
    }
    if (editingImages.includes(url)) {
      removeImageFromProduct(url);
    } else {
      setEditingImages([...editingImages, url]);
    }
  };

  const moveGalleryImage = (url: string, dir: -1 | 1) => {
    if (!editing) return;
    const idx = editingImages.indexOf(url);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= editingImages.length) return;
    const reordered = [...editingImages];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved!);
    setEditingImages(reordered);
  };

  const startNewGown = () => {
    const nextCode = computeNextModelCode(collection);
    const id = `gown-${Date.now()}`;
    setEditing({
      id,
      code: nextCode,
      slug: slugifyTr(`${nextCode}-yeni-tasarim`),
      line: 'classic',
      categories: ['gelinlik'],
      featured: false,
      rank: null,
      hidden: true,
      title: { tr: 'Yeni Couture Model', en: 'New Couture Gown', es: 'Nuevo Vestido Couture' },
      editorialNote: { tr: '', en: '', es: '' },
      specs: {
        modestCompatible: false,
        silhouette: 'a-line',
        fabric: 'french-lace',
        neckline: 'sweetheart',
        sleeve: 'sleeveless',
        season: '2026',
        sizes: ['36', '38', '40'],
        colors: ['Fildişi / Ivory'],
      },
      keywords: ['gelinlik'],
      coverImage: '',
      gallery: [],
      videoUrl: null,
      whatsappPhone: '905421131641',
      createdAt: new Date().toISOString(),
    });
  };

  const cloneAsDraft = (source: CoutureProduct) => {
    const nextCode = computeNextModelCode(collection);
    const cloned: CoutureProduct = {
      ...(JSON.parse(JSON.stringify(source)) as CoutureProduct),
      id: `gown-${Date.now()}`,
      code: nextCode,
      slug: slugifyTr(`${source.title.tr}-${nextCode}`),
      hidden: true,
      featured: false,
      rank: null,
      title: {
        tr: `${source.title.tr} (Taslak)`,
        en: `${source.title.en || source.title.tr} (Draft)`,
        es: `${source.title.es || source.title.tr} (Borrador)`,
      },
      createdAt: new Date().toISOString(),
    };
    setEditing(cloned);
  };

  const autoFillTranslations = () => {
    if (!editing) return;
    const baseName = editing.title.tr.trim() || editing.code;
    const lineEn = translateCoutureTerm('line', editing.line, 'en');
    const lineEs = translateCoutureTerm('line', editing.line, 'es');
    const silEn = translateCoutureTerm('silhouette', editing.specs.silhouette, 'en');
    const silEs = translateCoutureTerm('silhouette', editing.specs.silhouette, 'es');
    const fabEn = translateFabricList(editing.specs.fabric, 'en');
    const fabEs = translateFabricList(editing.specs.fabric, 'es');
    const neckEn = translateCoutureTerm('neckline', editing.specs.neckline, 'en');
    const neckEs = translateCoutureTerm('neckline', editing.specs.neckline, 'es');

    const enParts = [silEn, fabEn, neckEn].filter(Boolean).join(', ');
    const esParts = [silEs, fabEs, neckEs].filter(Boolean).join(', ');

    setEditing({
      ...editing,
      title: {
        ...editing.title,
        en: editing.title.en?.trim() || baseName,
        es: editing.title.es?.trim() || baseName,
      },
      editorialNote: {
        ...editing.editorialNote,
        en: `${baseName} represents Mina Lidya's ${lineEn.toLowerCase()} artistry, tailored with ${enParts || 'bespoke couture detailing'}.`,
        es: `${baseName} representa la alta costura ${lineEs.toLowerCase()} de Mina Lidya, confeccionada con ${esParts || 'detalles artesanales a medida'}.`,
      },
    });
    notify('✦ EN / ES şablon metinler oluşturuldu');
  };

  const handlePhotoUpload = async (files: FileList | File[] | null) => {
    if (!files || !editing) return;
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArr.length === 0) return;

    setUploadingMedia(true);
    try {
      const currentOrdered = [...editingImages];
      let seq = currentOrdered.length + 1;
      const uploadedNames: string[] = [];
      const titleBasis = editing.title.tr?.trim() || editing.slug || 'couture';

      for (const file of fileArr) {
        const optimized = await optimizeCoutureImage(file, editing.code, titleBasis, seq++);
        const res = await fetch('/api/studio/upload-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
          body: JSON.stringify(optimized),
        });
        const data = (await res.json()) as {
          ok: boolean;
          fileName?: string;
          url?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.url) {
          throw new Error(data.error || 'Görsel yüklenemedi');
        }
        const savedName = data.fileName || optimized.fileName;
        uploadedNames.push(savedName);
        currentOrdered.push(data.url);
      }

      setMediaFiles((prev) => Array.from(new Set([...uploadedNames, ...prev])).sort());
      setThumbFiles((prev) => Array.from(new Set([...uploadedNames, ...prev])).sort());
      setEditingImages(currentOrdered);
      notify(`✓ ${uploadedNames.length} WebP (+480x640 thumb) yüklendi`);
    } catch (err) {
      notify(`Hata: ${err instanceof Error ? err.message : 'Yükleme hatası'}`);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDropZone = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    void handlePhotoUpload(e.dataTransfer.files);
  };

  const handlePopupPhotoUpload = async (files: FileList | File[] | null) => {
    if (!files || !config) return;
    const file = Array.from(files).find((f) => f.type.startsWith('image/'));
    if (!file) return;

    setUploadingPopupMedia(true);
    try {
      const seq = (Math.floor(Date.now() / 1000) % 90) + 10;
      const optimized = await optimizeCoutureImage(file, 'POPUP', 'atelier-note', seq);
      const res = await fetch('/api/studio/upload-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify(optimized),
      });
      const data = (await res.json()) as {
        ok: boolean;
        fileName?: string;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        throw new Error(data.error || 'Popup görseli yüklenemedi');
      }
      const fname = data.fileName || optimized.fileName;
      setMediaFiles((prev) => Array.from(new Set([fname, ...prev])).sort());
      setThumbFiles((prev) => Array.from(new Set([fname, ...prev])).sort());
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              popup: {
                ...prev.popup,
                imageUrl: data.url,
                mediaMode: prev.popup.mediaMode === 'video' ? 'video' : 'image',
              },
            }
          : prev
      );
      notify('✓ Popup görseli optimize edildi ve yüklendi');
    } catch (err) {
      notify(`Hata: ${err instanceof Error ? err.message : 'Popup yükleme hatası'}`);
    } finally {
      setUploadingPopupMedia(false);
    }
  };

  const handlePopupVideoUpload = async (files: FileList | File[] | null) => {
    if (!files || !config) return;
    const file = Array.from(files).find(
      (f) => f.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(f.name)
    );
    if (!file) {
      notify('Lütfen MP4, WEBM, MOV veya M4V formatında video seçin.');
      return;
    }
    if (file.size > 24 * 1024 * 1024) {
      notify('Video dosyası 24 MB sınırını aşıyor (Cloudflare limiti). Harici YouTube/Vimeo veya sıkıştırılmış MP4 kullanın.');
      return;
    }
    setUploadingPopupVideo(true);
    try {
      const videoBase64 = await blobToDataUrl(file);
      const res = await fetch('/api/studio/upload-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify({ fileName: file.name, videoBase64 }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        fileName?: string;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        throw new Error(data.error || 'Video yüklenemedi');
      }
      const savedName = data.fileName || data.url.split('/').pop() || '';
      if (savedName) {
        setVideoFiles((prev) => Array.from(new Set([savedName, ...prev])).sort());
      }
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              popup: {
                ...prev.popup,
                mediaMode: 'video',
                videoUrl: data.url,
              },
            }
          : prev
      );
      notify('✓ Popup videosu yüklendi ve aktif edildi');
    } catch (err) {
      notify(`Hata: ${err instanceof Error ? err.message : 'Video yükleme hatası'}`);
    } finally {
      setUploadingPopupVideo(false);
    }
  };

  const saveEditingProduct = async () => {
    if (!editing) return;
    if (editingImages.length === 0) {
      notify('Lütfen en az 1 ürün görseli yükleyin veya Kütüphaneden seçin.');
      return;
    }

    const cover = editingImages[0]!;
    await ensureCoverThumbnailExists(cover);

    const kw = Array.from(
      new Set(
        [
          ...(editing.keywords || []),
          ...editing.categories,
          editing.specs.silhouette || '',
          ...(editing.specs.fabric ? editing.specs.fabric.split(',').map((s) => s.trim()) : []),
          ...(editing.specs.colors || []),
          ...(editing.specs.sizes || []),
        ].filter(Boolean)
      )
    );

    const normalized: CoutureProduct = {
      ...editing,
      slug: editing.slug.trim() || slugifyTr(`${editing.title.tr}-${editing.code}`),
      coverImage: cover,
      gallery: editingImages,
      keywords: kw,
      specs: {
        ...editing.specs,
        modestCompatible: editing.line === 'modest' || editing.line === 'both',
      },
    };
    const exists = collection.some((p) => p.id === normalized.id);
    const next = exists
      ? collection.map((p) => (p.id === normalized.id ? normalized : p))
      : [normalized, ...collection];
    setEditing(null);
    clearDraftStorage();
    await persistCollection(next, `chore(studio): save ${normalized.code} ${normalized.slug}`);
  };

  const addNewAttributeToPool = async () => {
    const val = newAttrValue.trim();
    if (!val || !config) return;
    const currentPool = config.attributePool || {};
    const existingList = currentPool[newAttrGroup] || [];
    if (!existingList.includes(val)) {
      const nextCfg: StudioDisplayConfig = {
        ...config,
        attributePool: {
          ...currentPool,
          [newAttrGroup]: [...existingList, val],
        },
      };
      await persistConfig(nextCfg);
    }
    if (editing) {
      if (newAttrGroup === 'silhouettes') {
        setEditing({ ...editing, specs: { ...editing.specs, silhouette: val } });
      } else if (newAttrGroup === 'fabrics') {
        const prev = (editing.specs.fabric || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        setEditing({
          ...editing,
          specs: { ...editing.specs, fabric: Array.from(new Set([...prev, val])).join(', ') },
        });
      } else if (newAttrGroup === 'necklines') {
        setEditing({ ...editing, specs: { ...editing.specs, neckline: val } });
      } else if (newAttrGroup === 'sleeves') {
        setEditing({ ...editing, specs: { ...editing.specs, sleeve: val } });
      } else if (newAttrGroup === 'trains') {
        setEditing({ ...editing, specs: { ...editing.specs, train: val } });
      } else if (newAttrGroup === 'seasons') {
        setEditing({ ...editing, specs: { ...editing.specs, season: val } });
      } else if (newAttrGroup === 'sizes') {
        const prev = editing.specs.sizes || [];
        setEditing({
          ...editing,
          specs: { ...editing.specs, sizes: Array.from(new Set([...prev, val])) },
        });
      }
    }
    setNewAttrValue('');
  };

  const addNewColorSwatch = async () => {
    const name = newColorName.trim();
    if (!name || !config) return;
    const currentPool = config.attributePool || {};
    const existingColors = currentPool.colors || [];
    const nextColors = [
      ...existingColors.filter((c) => c.name.toLowerCase() !== name.toLowerCase()),
      { name, hex: newColorHex },
    ];
    const nextCfg: StudioDisplayConfig = {
      ...config,
      attributePool: {
        ...currentPool,
        colors: nextColors,
      },
    };
    await persistConfig(nextCfg);
    if (editing) {
      const prev = editing.specs.colors || [];
      setEditing({
        ...editing,
        specs: { ...editing.specs, colors: Array.from(new Set([...prev, name])) },
      });
    }
    setNewColorName('');
  };

  const downloadImagesBeforeDelete = async (target: CoutureProduct) => {
    const urls = Array.from(new Set([target.coverImage, ...target.gallery].filter(Boolean)));
    for (const url of urls) {
      const a = document.createElement('a');
      a.href = url;
      a.download = url.split('/').pop() || `${target.code}.webp`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise((r) => window.setTimeout(r, 150));
    }
    notify(`✓ ${urls.length} görsel indirildi`);
  };

  const executeSafeDelete = async (target: CoutureProduct) => {
    const remaining = collection.filter((p) => p.id !== target.id);
    const orphans = findOrphanMediaFiles(target, remaining);
    setDeleteTarget(null);

    const saved = await persistCollection(
      remaining,
      `chore(studio): delete ${target.code} ${target.slug}`
    );
    if (saved && orphans.length > 0) {
      try {
        const res = await fetch('/api/studio/delete-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
          body: JSON.stringify({ fileNames: orphans }),
        });
        const data = (await res.json()) as { ok: boolean; deleted?: string[] };
        if (res.ok && data.ok) {
          const deletedSet = new Set(data.deleted || []);
          setMediaFiles((prev) => prev.filter((f) => !deletedSet.has(f)));
          setThumbFiles((prev) => prev.filter((f) => !deletedSet.has(f)));
          notify(`✓ ${target.code} silindi (+${deletedSet.size} yetim görsel temizlendi)`);
        }
      } catch {
        notify('Model silindi; görsel temizliği tamamlanamadı.');
      }
    }
  };

  const updatePopupField = <K extends keyof HomepagePopupConfig>(
    key: K,
    val: HomepagePopupConfig[K]
  ) => {
    if (!config) return;
    setConfig({
      ...config,
      popup: {
        ...config.popup,
        [key]: val,
      },
    });
  };

  const updateDisplayPref = <
    K extends keyof NonNullable<StudioDisplayConfig['displayPreferences']>,
  >(
    key: K,
    val: NonNullable<StudioDisplayConfig['displayPreferences']>[K]
  ) => {
    if (!config) return;
    setConfig({
      ...config,
      displayPreferences: {
        mobileHeroMotion: config.displayPreferences?.mobileHeroMotion ?? 'auto',
        defaultCollectionView: config.displayPreferences?.defaultCollectionView ?? 'grid',
        [key]: val,
      },
    });
  };

  const resolvedSatellites: SatelliteTarget[] = useMemo(() => {
    if (!config?.satellites || config.satellites.length === 0) {
      return DEFAULT_SATELLITES;
    }
    return config.satellites;
  }, [config?.satellites]);

  const updateSatellitesList = (nextList: SatelliteTarget[]) => {
    if (!config) return;
    setConfig({
      ...config,
      satellites: nextList,
    });
  };

  const dispatchSatelliteTargets = async (
    targets: Array<{ id?: string; label: string; repo: string; branch?: string }>
  ) => {
    if (targets.length === 0) {
      notify('Gönderilecek en az 1 satellite hedefi seçin.');
      return;
    }

    setSyncingSatellites(true);
    setSyncStatuses((prev) => {
      const next = { ...prev };
      for (const t of targets) {
        const key = t.id || t.repo;
        next[key] = { state: 'queued', message: 'SYNCING...' };
      }
      return next;
    });

    try {
      const res = await fetch('/api/studio/dispatch-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Pin': pin },
        body: JSON.stringify({
          targets: targets.map((t) => ({
            ...(t.id ? { id: t.id } : {}),
            label: t.label,
            repo: t.repo.trim(),
            branch: t.branch?.trim() || 'main',
          })),
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        results?: Array<{
          id?: string;
          label: string;
          repo: string;
          status: 'dispatched' | 'error';
          httpStatus: number;
          message: string;
        }>;
      };

      if (!res.ok || !data.ok || !Array.isArray(data.results)) {
        const errMsg = data.error || `HTTP ${res.status} hatası`;
        setSyncStatuses((prev) => {
          const next = { ...prev };
          for (const t of targets) {
            const key = t.id || t.repo;
            next[key] = { state: 'error', message: errMsg, httpStatus: res.status };
          }
          return next;
        });
        notify(`Hata: ${errMsg}`);
        return;
      }

      let okCount = 0;
      setSyncStatuses((prev) => {
        const next = { ...prev };
        for (const r of data.results!) {
          const matchedTarget = targets.find(
            (t) =>
              (r.id && t.id === r.id) ||
              (t.repo.trim().toLowerCase() === r.repo.trim().toLowerCase() && t.label === r.label)
          );
          const key = r.id || matchedTarget?.id || r.repo;
          if (r.status === 'dispatched') okCount++;
          next[key] = {
            state: r.status,
            message: r.message,
            httpStatus: r.httpStatus,
          };
        }
        return next;
      });

      notify(
        okCount === data.results.length
          ? `✓ ${okCount} satellite repo tetiklendi`
          : `${okCount}/${data.results.length} satellite tetiklendi (detaylar listede)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bağlantı hatası';
      setSyncStatuses((prev) => {
        const next = { ...prev };
        for (const t of targets) {
          const key = t.id || t.repo;
          next[key] = { state: 'error', message: msg };
        }
        return next;
      });
      notify(`Hata: ${msg}`);
    } finally {
      setSyncingSatellites(false);
    }
  };

  const addCustomSatelliteToList = async () => {
    if (!config) return;
    const label = customSatLabel.trim() || customSatRepo.trim();
    const repo = customSatRepo.trim();
    const domain = customSatDomain.trim();
    const branch = customSatBranch.trim() || 'main';
    if (!repo || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
      notify('Lütfen geçerli bir GitHub repo girin (ör. kanuysal/minalidya-3d).');
      return;
    }

    const resolvedDomain =
      domain ||
      (/^https?:\/\//i.test(label)
        ? label
        : label.includes('.')
          ? `https://${label}`
          : `https://github.com/${repo}`);

    const newTarget: SatelliteTarget = {
      id: `sat-${Date.now()}`,
      label,
      domain: resolvedDomain,
      repo,
      branch,
      enabled: true,
    };

    const nextCfg: StudioDisplayConfig = {
      ...config,
      satellites: [...resolvedSatellites, newTarget],
    };
    await persistConfig(nextCfg);
    setCustomSatLabel('');
    setCustomSatDomain('');
    setCustomSatRepo('');
    setCustomSatBranch('main');
  };

  const deleteOrphanPreview = useMemo(() => {
    if (!deleteTarget) return { orphans: 0, preserved: 0 };
    const remaining = collection.filter((p) => p.id !== deleteTarget.id);
    const totalUnique = Array.from(
      new Set(
        [deleteTarget.coverImage, ...deleteTarget.gallery].filter((u) =>
          u?.startsWith('/uploads/couture/')
        )
      )
    ).length;
    const orphans = findOrphanMediaFiles(deleteTarget, remaining).length;
    return { orphans, preserved: Math.max(0, totalUnique - orphans) };
  }, [deleteTarget, collection]);

  if (!unlocked) {
    return (
      <div
        lang="tr"
        className="min-h-dvh flex flex-col items-center justify-center bg-[#FAF8F5] text-[#0D0D0D] p-6"
      >
        <div className="w-full max-w-sm border border-[#0D0D0D] bg-[#FFFFFF] p-8">
          <div className="flex items-center justify-center gap-2.5 mb-6">
            <svg viewBox={BRAND_LOGO_VIEWBOX} fill="currentColor" className="w-7 h-9">
              <g transform="translate(0,426) scale(0.1,-0.1)">
                <path d={BRAND_LOGO_PATH} />
              </g>
            </svg>
            <span className="font-[Cinzel,'Cormorant_Garamond',Georgia,serif] text-2xl tracking-[0.18em]">
              MİNA LİDYA
            </span>
          </div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-[#C5A880] uppercase text-center mb-6">
            ATELIER STUDIO // MOBİL CMS
          </p>
          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN KODU"
              className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-4 py-3 text-center font-mono text-lg tracking-[0.35em] outline-none"
              autoFocus
            />
            {authError && <p className="font-mono text-xs text-red-700 text-center">{authError}</p>}
            <AtelierButton
              type="submit"
              disabled={loading}
              label={loading ? 'DOĞRULANIYOR...' : 'ATÖLYEYE GİR'}
              variant="dark"
              glyph="↗"
              className="w-full"
            />
          </form>
        </div>
      </div>
    );
  }

  const currentMobileHeroMotion: MobileHeroMotionPref =
    config?.displayPreferences?.mobileHeroMotion ?? 'auto';
  const currentDefaultCollectionView: DefaultCollectionViewPref =
    config?.displayPreferences?.defaultCollectionView ?? 'grid';

  return (
    <div lang="tr" className="min-h-dvh bg-[#FAF8F5] text-[#0D0D0D] pb-24">
      <header className="sticky top-0 z-30 border-b border-[rgba(13,13,13,0.16)] bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <a href="/" className="inline-flex items-center gap-2">
              <svg viewBox={BRAND_LOGO_VIEWBOX} fill="currentColor" className="w-4 h-5">
                <g transform="translate(0,426) scale(0.1,-0.1)">
                  <path d={BRAND_LOGO_PATH} />
                </g>
              </svg>
              <span className="font-[Cinzel,'Cormorant_Garamond',Georgia,serif] text-base tracking-[0.16em]">
                MİNA LİDYA // STUDIO
              </span>
            </a>
            <span className="border border-[rgba(13,13,13,0.2)] px-2 py-0.5 font-mono text-[9px] tracking-[0.15em] uppercase">
              {mode === 'local' ? 'LOCAL DISK' : 'CLOUDFLARE'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <AtelierButton
              compact
              label="SİTEYİ GÖR"
              href="/"
              external
              variant="light"
              glyph="↗"
            />
            <AtelierButton
              compact
              label="ÇIKIŞ"
              variant="dark"
              glyph="✕"
              onClick={() => {
                sessionStorage.removeItem(SESSION_KEY);
                setUnlocked(false);
                setPin('');
              }}
            />
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 grid grid-cols-2 lg:grid-cols-4 border-t border-[rgba(13,13,13,0.12)]">
          <button
            type="button"
            onClick={() => setTab('collection')}
            className={`cursor-pointer py-3 px-2 font-mono text-[10px] sm:text-[11px] tracking-[0.12em] uppercase border-b lg:border-b-0 border-r border-[rgba(13,13,13,0.12)] ${
              tab === 'collection' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'hover:bg-[#F3EFEA]'
            }`}
          >
            [ 01 // KOLEKSİYON ({collection.length}) ]
          </button>
          <button
            type="button"
            onClick={() => setTab('marquee')}
            className={`cursor-pointer py-3 px-2 font-mono text-[10px] sm:text-[11px] tracking-[0.12em] uppercase border-b lg:border-b-0 lg:border-r border-[rgba(13,13,13,0.12)] ${
              tab === 'marquee' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'hover:bg-[#F3EFEA]'
            }`}
          >
            [ 02 // MARQUEE ({categoriesList.length}) ]
          </button>
          <button
            type="button"
            onClick={() => setTab('popup')}
            className={`cursor-pointer py-3 px-2 font-mono text-[10px] sm:text-[11px] tracking-[0.12em] uppercase border-r border-[rgba(13,13,13,0.12)] ${
              tab === 'popup' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'hover:bg-[#F3EFEA]'
            }`}
          >
            [ 03 // POPUP & AYARLAR ]
          </button>
          <button
            type="button"
            onClick={() => setTab('satellites')}
            className={`cursor-pointer py-3 px-2 font-mono text-[10px] sm:text-[11px] tracking-[0.12em] uppercase ${
              tab === 'satellites' ? 'bg-[#0D0D0D] text-[#FAF8F5]' : 'hover:bg-[#F3EFEA]'
            }`}
          >
            [ 04 // SATELLITE SYNC ({resolvedSatellites.filter((s) => s.enabled).length}) ]
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 border border-[#0D0D0D] bg-[#0D0D0D] px-4 py-3 font-mono text-xs text-[#FAF8F5] uppercase">
          {toast}
        </div>
      )}

      {tab === 'collection' && (
        <main className="mx-auto max-w-6xl px-4 py-6 space-y-5">
          {recoveryDraft && !editing && (
            <div className="border-2 border-[#0D0D0D] bg-[#C5A880]/25 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#0D0D0D]">
                  ✦ OTO-KURTARMA
                </p>
                <p className="font-mono text-xs font-medium mt-0.5">
                  Yarım kalan ürün taslağı bulundu ({recoveryDraft.product.code} —{' '}
                  {recoveryDraft.product.title.tr})
                </p>
              </div>
              <div className="flex gap-2 font-mono text-[10px] uppercase">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(recoveryDraft.product);
                    setRecoveryDraft(null);
                  }}
                  className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-3.5 py-2 text-[#FAF8F5]"
                >
                  DEVAM ET ↗
                </button>
                <button
                  type="button"
                  onClick={clearDraftStorage}
                  className="cursor-pointer border border-[#0D0D0D] bg-white px-3.5 py-2 text-[#0D0D0D]"
                >
                  TEMİZLE
                </button>
              </div>
            </div>
          )}

          <div className="border border-[#C5A880] bg-[#F3EFEA] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] leading-relaxed">
              <strong>AKILLI 4-SLOT VİTRİN KURALI:</strong> ★ Vitrin pini 4’ün altındaysa anasayfa
              seçilen hat (Klasik / Tesettür) için otomatik olarak en yeni{' '}
              <strong>2 Gelinlik + 1 Nişanlık + 1 Kınalık</strong> gösterir.
            </p>
            <AtelierButton
              label={`+ YENİ MODEL (${computeNextModelCode(collection)})`}
              variant="dark"
              glyph="+"
              onClick={startNewGown}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ara (Ad, ML Kodu, Anahtar Kelime)..."
              className="border border-[#0D0D0D] bg-[#FFFFFF] px-3 py-2.5 font-mono text-xs outline-none"
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="border border-[#0D0D0D] bg-[#FFFFFF] px-3 py-2.5 font-mono text-xs"
            >
              <option value="all">Tüm Kategoriler (10)</option>
              {categoriesList.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.label.tr}
                </option>
              ))}
            </select>
            <select
              value={filterLine}
              onChange={(e) => setFilterLine(e.target.value as 'all' | CoutureLine)}
              className="border border-[#0D0D0D] bg-[#FFFFFF] px-3 py-2.5 font-mono text-xs"
            >
              <option value="all">Hat: Tümü</option>
              <option value="classic">Klasik</option>
              <option value="modest">Tesettür</option>
              <option value="both">Her İkisi</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as 'all' | 'published' | 'hidden' | 'featured')
              }
              className="border border-[#0D0D0D] bg-[#FFFFFF] px-3 py-2.5 font-mono text-xs"
            >
              <option value="all">Durum: Tümü ({collection.length})</option>
              <option value="published">Yayında</option>
              <option value="hidden">Gizli Taslaklar</option>
              <option value="featured">★ Vitrin (Home Pinli)</option>
            </select>
          </div>

          <p className="font-mono text-[10px] tracking-[0.16em] uppercase opacity-65">
            GÖSTERİLEN: {filteredProducts.length} MODEL {saving ? '// KAYDEDİLİYOR...' : ''}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredProducts.slice(0, 80).map((item) => (
              <article
                key={item.id}
                className={`border p-3 flex gap-3.5 ${
                  item.hidden
                    ? 'border-dashed border-[rgba(13,13,13,0.35)] bg-[#F3EFEA]/70'
                    : 'border-[#0D0D0D] bg-[#FFFFFF]'
                }`}
              >
                <img
                  src={resolvePreviewSrc(item.coverImage)}
                  onError={(e) => {
                    if (e.currentTarget.src !== item.coverImage && item.coverImage) {
                      e.currentTarget.src = item.coverImage;
                    }
                  }}
                  alt={item.title.tr}
                  loading="lazy"
                  className="w-24 aspect-[3/4] object-cover object-top border border-[rgba(13,13,13,0.12)] shrink-0 bg-[#F3EFEA]"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="font-bold opacity-75">
                        {item.code} · {Math.max(1, item.gallery?.length || 1)} FOTO
                      </span>
                      <span className="uppercase opacity-65">
                        {item.line === 'modest'
                          ? 'TESETTÜR'
                          : item.line === 'both'
                            ? 'HER İKİSİ'
                            : 'KLASİK'}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl truncate mt-0.5">{item.title.tr}</h3>
                    <p className="font-mono text-[10px] opacity-60 truncate">
                      {item.categories.join(', ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        const next = collection.map((p) =>
                          p.id === item.id ? { ...p, hidden: !p.hidden } : p
                        );
                        void persistCollection(next, `chore(studio): toggle visibility ${item.code}`);
                      }}
                      className={`cursor-pointer border px-2 py-1 uppercase ${
                        item.hidden
                          ? 'border-[#0D0D0D] bg-transparent text-[#0D0D0D]'
                          : 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                      }`}
                    >
                      {item.hidden ? 'GİZLİ (AÇ)' : 'YAYINDA'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = collection.map((p) =>
                          p.id === item.id ? { ...p, featured: !p.featured } : p
                        );
                        void persistCollection(next, `chore(studio): toggle featured ${item.code}`);
                      }}
                      className={`cursor-pointer border px-2 py-1 uppercase ${
                        item.featured
                          ? 'border-[#C5A880] bg-[#C5A880] text-[#0D0D0D]'
                          : 'border-[rgba(13,13,13,0.2)]'
                      }`}
                    >
                      ★ VİTRİN
                    </button>

                    <input
                      type="number"
                      min={1}
                      max={99}
                      placeholder="SIRA"
                      value={item.rank ?? ''}
                      onChange={(e) => {
                        const v = e.target.value ? Number.parseInt(e.target.value, 10) : null;
                        const next = collection.map((p) => (p.id === item.id ? { ...p, rank: v } : p));
                        setCollection(next);
                      }}
                      onBlur={() =>
                        void persistCollection(collection, `chore(studio): rank ${item.code}`)
                      }
                      className="w-14 border border-[rgba(13,13,13,0.25)] px-1.5 py-1 text-center"
                      aria-label="Vitrin sırası"
                    />

                    <button
                      type="button"
                      onClick={() => cloneAsDraft(item)}
                      className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-2 py-1 uppercase hover:border-[#0D0D0D]"
                    >
                      ⧉ KLONLA
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditing(JSON.parse(JSON.stringify(item)) as CoutureProduct)}
                      className="cursor-pointer border border-[#0D0D0D] px-2 py-1 uppercase hover:bg-[#F3EFEA]"
                    >
                      DÜZENLE
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="cursor-pointer border border-[rgba(13,13,13,0.2)] px-2 py-1 uppercase text-red-700 hover:border-red-700"
                    >
                      SİL
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </main>
      )}

      {tab === 'marquee' && config && (
        <main className="mx-auto max-w-6xl px-4 py-6 space-y-5">
          <div className="border border-[#C5A880] bg-[#F3EFEA] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-bold uppercase">
                ANASAYFA KATEGORİ MARQUEE KÜRASYONU (TEKRARSIZ & MANUEL SEÇİMLİ)
              </p>
              <p className="font-mono text-[11px] opacity-80 leading-relaxed">
                Her kategori için <strong>Klasik</strong> ve <strong>Tesettür</strong> şeridinde
                görünecek kapak elbisesini ayrı ayrı seçebilirsiniz.{' '}
                <strong>Otomatik</strong> bırakılan kategorilerde sistem en son yüklenen ürünü seçer
                ve ortak kategorili aynı elbiseyi şeritte asla iki kez tekrarlamaz.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void persistConfig(config, 'chore(studio): update category marquee selections')
              }
              className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-5 py-3 font-mono text-xs tracking-[0.16em] text-[#FAF8F5] uppercase hover:bg-[#C5A880] hover:text-[#0D0D0D]"
            >
              {saving ? 'KAYDEDİLİYOR...' : 'MARQUEE SEÇİMLERİNİ KAYDET ✓'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {categoriesList.map((cat) => {
              const classicBucket = marqueePreviewByLine.classic.buckets.find(
                (b) => b.def.slug === cat.slug
              );
              const modestBucket = marqueePreviewByLine.modest.buckets.find(
                (b) => b.def.slug === cat.slug
              );
              const classicPick = marqueePreviewByLine.classic.chosen.get(cat.slug);
              const modestPick = marqueePreviewByLine.modest.chosen.get(cat.slug);

              return (
                <div
                  key={cat.slug}
                  className="border border-[#0D0D0D] bg-white p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                >
                  <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[rgba(13,13,13,0.12)] pb-3 lg:pb-0 lg:pr-4">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-[#C5A880] uppercase">
                      {String(cat.order).padStart(2, '0')} // {cat.slug}
                    </p>
                    <h3 className="font-serif text-2xl mt-0.5">{cat.label.tr}</h3>
                    <p className="font-mono text-[10px] opacity-60 mt-1">
                      KLASİK: {classicBucket?.matchingNewest.length ?? 0} · TESETTÜR:{' '}
                      {modestBucket?.matchingNewest.length ?? 0}
                    </p>
                  </div>

                  <div className="lg:col-span-4 flex items-center gap-3">
                    {classicPick?.product ? (
                      <img
                        src={resolvePreviewSrc(classicPick.product.coverImage)}
                        onError={(e) => {
                          if (classicPick.product?.coverImage) {
                            e.currentTarget.src = classicPick.product.coverImage;
                          }
                        }}
                        alt={classicPick.product.title.tr}
                        className="w-16 aspect-[3/4] object-cover object-top border border-[rgba(13,13,13,0.16)] shrink-0 bg-[#F3EFEA]"
                      />
                    ) : (
                      <div className="w-16 aspect-[3/4] border border-dashed border-[rgba(13,13,13,0.2)] flex items-center justify-center font-mono text-[9px] opacity-40 shrink-0">
                        YOK
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                        <span className="uppercase font-bold">KLASİK HAT</span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] uppercase ${
                            classicPick?.isManual
                              ? 'bg-[#C5A880] text-[#0D0D0D]'
                              : 'bg-[#F3EFEA] text-[#0D0D0D]/70'
                          }`}
                        >
                          {classicPick?.isManual ? '★ MANUEL' : '✦ OTO TEKİL'}
                        </span>
                      </div>
                      <select
                        value={cat.classicProductId || ''}
                        onChange={(e) =>
                          updateCategoryMarqueePin(cat.slug, 'classic', e.target.value)
                        }
                        className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-2.5 py-2 font-mono text-xs"
                      >
                        <option value="">✦ Otomatik (Son Yüklenen Tekil)</option>
                        {(classicBucket?.matchingNewest ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title.tr} ({p.code})
                          </option>
                        ))}
                      </select>
                      {classicPick?.product && (
                        <p className="font-mono text-[10px] opacity-65 truncate">
                          Aktif: {classicPick.product.title.tr}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex items-center gap-3 border-t lg:border-t-0 lg:border-l border-[rgba(13,13,13,0.12)] pt-3 lg:pt-0 lg:pl-4">
                    {modestPick?.product ? (
                      <img
                        src={resolvePreviewSrc(modestPick.product.coverImage)}
                        onError={(e) => {
                          if (modestPick.product?.coverImage) {
                            e.currentTarget.src = modestPick.product.coverImage;
                          }
                        }}
                        alt={modestPick.product.title.tr}
                        className="w-16 aspect-[3/4] object-cover object-top border border-[rgba(13,13,13,0.16)] shrink-0 bg-[#F3EFEA]"
                      />
                    ) : (
                      <div className="w-16 aspect-[3/4] border border-dashed border-[rgba(13,13,13,0.2)] flex items-center justify-center font-mono text-[9px] opacity-40 shrink-0">
                        YOK
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                        <span className="uppercase font-bold">TESETTÜR HAT</span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] uppercase ${
                            modestPick?.isManual
                              ? 'bg-[#C5A880] text-[#0D0D0D]'
                              : 'bg-[#F3EFEA] text-[#0D0D0D]/70'
                          }`}
                        >
                          {modestPick?.isManual ? '★ MANUEL' : '✦ OTO TEKİL'}
                        </span>
                      </div>
                      <select
                        value={cat.modestProductId || ''}
                        onChange={(e) =>
                          updateCategoryMarqueePin(cat.slug, 'modest', e.target.value)
                        }
                        className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-2.5 py-2 font-mono text-xs"
                      >
                        <option value="">✦ Otomatik (Son Yüklenen Tekil)</option>
                        {(modestBucket?.matchingNewest ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title.tr} ({p.code})
                          </option>
                        ))}
                      </select>
                      {modestPick?.product && (
                        <p className="font-mono text-[10px] opacity-65 truncate">
                          Aktif: {modestPick.product.title.tr}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {deleteTarget && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-[#0D0D0D]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md border border-[#0D0D0D] bg-[#FAF8F5] p-6 space-y-4">
            <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-red-700">
              GÜVENLİ SİLME ONAYI // {deleteTarget.code}
            </p>
            <h3 className="font-serif text-2xl">{deleteTarget.title.tr}</h3>
            <p className="font-mono text-xs leading-relaxed text-[#0D0D0D]/80">
              Bu model kalıcı olarak silinecek. Referans kontrolü:{' '}
              <strong>{deleteOrphanPreview.orphans} yetim görsel</strong> kaldırılacak, başka
              modellerde kullanılan <strong>{deleteOrphanPreview.preserved} ortak görsel</strong>{' '}
              korunacak.
            </p>

            <button
              type="button"
              onClick={() => void downloadImagesBeforeDelete(deleteTarget)}
              className="w-full cursor-pointer border border-[#0D0D0D] bg-[#F3EFEA] py-2.5 font-mono text-[11px] tracking-[0.14em] uppercase hover:bg-[#C5A880]"
            >
              ↓ SİLMEDEN ÖNCE GÖRSELLERİ İNDİR (
              {deleteOrphanPreview.orphans + deleteOrphanPreview.preserved})
            </button>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void executeSafeDelete(deleteTarget)}
                className="cursor-pointer border border-red-700 bg-red-700 py-3 font-mono text-[11px] text-white uppercase hover:bg-red-800"
              >
                {saving ? 'SİLİNİYOR...' : 'MODELİ SİL'}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer border border-[#0D0D0D] bg-white py-3 font-mono text-[11px] uppercase"
              >
                VAZGEÇ
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'popup' && config && (() => {
        const effectiveMediaMode: 'none' | 'image' | 'video' =
          config.popup.mediaMode ||
          (config.popup.videoUrl?.trim() ? 'video' : config.popup.imageUrl?.trim() ? 'image' : 'none');
        const previewVideoRaw = config.popup.videoUrl?.trim() || '';
        const previewSecondaryText = config.popup.secondaryCtaText?.[popupLangTab]?.trim() || '';
        const previewSecondaryUrl = config.popup.secondaryCtaUrl?.trim() || '';
        const previewPrimaryText = config.popup.ctaText?.[popupLangTab]?.trim() || '';
        const previewPrimaryUrl = config.popup.ctaUrl?.trim() || '';
        const isNativeVideoPreview =
          /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(previewVideoRaw) ||
          previewVideoRaw.startsWith('/uploads/');
        const alignJustify =
          config.popup.align === 'left'
            ? 'justify-start'
            : config.popup.align === 'right'
              ? 'justify-end'
              : 'justify-center';

        return (
          <main className="mx-auto max-w-6xl px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              {/* 01 // POPUP DURUM & GÖRÜNÜM */}
              <section className="border border-[#0D0D0D] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(13,13,13,0.12)] pb-3">
                  <div>
                    <h2 className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                      01 // ANASAYFA POPUP DURUM & GÖRÜNÜM
                    </h2>
                    <p className="mt-1 text-[11px] opacity-65">
                      Ziyaretçi siteye ilk girdiğinde açılan karşılama penceresi.
                    </p>
                  </div>
                  <label
                    className={`inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-xs cursor-pointer transition-colors ${
                      config.popup.enabled
                        ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                        : 'border-[rgba(13,13,13,0.3)] bg-[#FAF8F5] text-[#0D0D0D]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={config.popup.enabled}
                      onChange={(e) => updatePopupField('enabled', e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#C5A880]"
                    />
                    {config.popup.enabled ? 'YAYINDA (AKTİF)' : 'KAPALI'}
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Tema</label>
                    <select
                      value={config.popup.theme}
                      onChange={(e) =>
                        updatePopupField('theme', e.target.value as HomepagePopupConfig['theme'])
                      }
                      className="w-full border border-[#0D0D0D] px-2 py-2 bg-white"
                    >
                      <option value="frosted">Frosted Blur</option>
                      <option value="alabaster">Alabaster</option>
                      <option value="obsidian">Obsidian Dark</option>
                      <option value="champagne">Champagne</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Yazı Tipi</label>
                    <select
                      value={config.popup.fontFamily || 'cinzel'}
                      onChange={(e) =>
                        updatePopupField(
                          'fontFamily',
                          e.target.value as HomepagePopupConfig['fontFamily']
                        )
                      }
                      className="w-full border border-[#0D0D0D] px-2 py-2 bg-white"
                    >
                      <option value="cinzel">Cinzel</option>
                      <option value="serif">Serif</option>
                      <option value="sans">Sans</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Boyut</label>
                    <select
                      value={config.popup.fontSize || 'md'}
                      onChange={(e) =>
                        updatePopupField(
                          'fontSize',
                          e.target.value as HomepagePopupConfig['fontSize']
                        )
                      }
                      className="w-full border border-[#0D0D0D] px-2 py-2 bg-white"
                    >
                      <option value="sm">Küçük</option>
                      <option value="md">Orta</option>
                      <option value="lg">Büyük</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Konum</label>
                    <select
                      value={config.popup.align}
                      onChange={(e) =>
                        updatePopupField('align', e.target.value as HomepagePopupConfig['align'])
                      }
                      className="w-full border border-[#0D0D0D] px-2 py-2 bg-white"
                    >
                      <option value="left">Sol</option>
                      <option value="center">Orta</option>
                      <option value="right">Sağ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Gecikme (sn)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={config.popup.delaySeconds}
                      onChange={(e) => updatePopupField('delaySeconds', Number(e.target.value) || 0)}
                      className="w-full border border-[#0D0D0D] px-2 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">Oto-Kapanış (sn)</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={config.popup.autoCloseSeconds}
                      onChange={(e) =>
                        updatePopupField('autoCloseSeconds', Number(e.target.value) || 0)
                      }
                      className="w-full border border-[#0D0D0D] px-2 py-2"
                    />
                  </div>
                </div>
              </section>

              {/* 02 // MEDYA SEÇİMİ (MEDYASIZ / GÖRSEL / PROVA VİDEOSU) */}
              <section className="border border-[#0D0D0D] bg-[#FFFFFF] p-5 space-y-4">
                <div className="border-b border-[rgba(13,13,13,0.12)] pb-3">
                  <h3 className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                    02 // POPUP MEDYASI (GÖRSEL VEYA PROVA VİDEOSU)
                  </h3>
                  <p className="mt-1 text-[11px] opacity-65">
                    Görsel, doğrudan prova videosu veya yalnızca tipografik metin seçebilirsiniz.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                  {(
                    [
                      { id: 'none', label: 'MEDYASIZ' },
                      { id: 'image', label: 'GÖRSEL' },
                      { id: 'video', label: 'VİDEO' },
                    ] as const
                  ).map((modeOpt) => {
                    const active = effectiveMediaMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => updatePopupField('mediaMode', modeOpt.id)}
                        className={`cursor-pointer border py-2.5 px-3 uppercase tracking-[0.12em] transition-colors ${
                          active
                            ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                            : 'border-[rgba(13,13,13,0.22)] bg-[#FAF8F5] text-[#0D0D0D] hover:bg-[#F3EFEA]'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>

                {effectiveMediaMode === 'image' && (
                  <div className="space-y-3 border border-[rgba(13,13,13,0.14)] bg-[#FAF8F5] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-mono text-[10px] uppercase">POPUP GÖRSELİ</label>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-2.5 py-1 font-mono text-[10px] text-[#FAF8F5] uppercase">
                          {uploadingPopupMedia ? 'YÜKLENİYOR...' : '+ GÖRSEL YÜKLE'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => void handlePopupPhotoUpload(e.target.files)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setMediaLimit(48);
                            setShowPopupMediaPicker((v) => !v);
                          }}
                          className="cursor-pointer border border-[#0D0D0D] bg-white px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                        >
                          BELLEKTEN SEÇ ({mediaFiles.length})
                        </button>
                        {config.popup.imageUrl && (
                          <button
                            type="button"
                            onClick={() => updatePopupField('imageUrl', '')}
                            className="cursor-pointer border border-red-700 px-2 py-1 font-mono text-[10px] text-red-700 uppercase"
                          >
                            ✕ KALDIR
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={config.popup.imageUrl || ''}
                      onChange={(e) => updatePopupField('imageUrl', e.target.value)}
                      placeholder="/uploads/couture/...webp"
                      className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                    />
                    {showPopupMediaPicker && (
                      <div className="border border-[#0D0D0D] bg-white p-2.5 space-y-2 max-h-64 overflow-y-auto">
                        <input
                          type="search"
                          value={mediaQuery}
                          onChange={(e) => {
                            setMediaQuery(e.target.value);
                            setMediaLimit(48);
                          }}
                          placeholder="Model adı, kategori veya dosya adıyla ara..."
                          className="w-full border border-[rgba(13,13,13,0.25)] px-2.5 py-1.5 font-mono text-xs"
                        />
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {filteredLibraryFiles.slice(0, mediaLimit).map((fname) => {
                            const url = `/uploads/couture/${fname}`;
                            return (
                              <button
                                key={fname}
                                type="button"
                                onClick={() => {
                                  updatePopupField('imageUrl', url);
                                  setShowPopupMediaPicker(false);
                                }}
                                className={`cursor-pointer border p-0.5 text-left ${
                                  config.popup.imageUrl === url
                                    ? 'border-[#0D0D0D] bg-[#C5A880]/30'
                                    : 'border-[rgba(13,13,13,0.16)]'
                                }`}
                              >
                                <img
                                  src={resolvePreviewSrc(url)}
                                  onError={(e) => {
                                    if (e.currentTarget.src !== url) e.currentTarget.src = url;
                                  }}
                                  alt={fname}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full aspect-[3/4] object-cover object-top bg-[#F3EFEA]"
                                />
                              </button>
                            );
                          })}
                        </div>
                        {filteredLibraryFiles.length > mediaLimit && (
                          <button
                            type="button"
                            onClick={() => setMediaLimit((n) => n + 48)}
                            className="w-full cursor-pointer border border-[#0D0D0D] bg-[#FAF8F5] py-1.5 font-mono text-[10px] uppercase"
                          >
                            + DAHA FAZLA GÖSTER ({filteredLibraryFiles.length - mediaLimit} KALDI)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {effectiveMediaMode === 'video' && (
                  <div className="space-y-3 border border-[rgba(13,13,13,0.14)] bg-[#FAF8F5] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-mono text-[10px] uppercase">
                        POPUP VİDEOSU (MP4 / WEBM / YOUTUBE / VİMEO)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-2.5 py-1 font-mono text-[10px] text-[#FAF8F5] uppercase">
                          {uploadingPopupVideo ? 'VİDEO YÜKLENİYOR...' : '+ VİDEO YÜKLE (≤24MB)'}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                            className="hidden"
                            onChange={(e) => void handlePopupVideoUpload(e.target.files)}
                          />
                        </label>
                        {videoFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowPopupVideoPicker((v) => !v)}
                            className="cursor-pointer border border-[#0D0D0D] bg-white px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                          >
                            YÜKLÜ VİDEOLAR ({videoFiles.length})
                          </button>
                        )}
                        {config.popup.videoUrl && (
                          <button
                            type="button"
                            onClick={() => updatePopupField('videoUrl', '')}
                            className="cursor-pointer border border-red-700 px-2 py-1 font-mono text-[10px] text-red-700 uppercase"
                          >
                            ✕ KALDIR
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      value={config.popup.videoUrl || ''}
                      onChange={(e) => updatePopupField('videoUrl', e.target.value)}
                      placeholder="/uploads/videos/prova-rehberi.mp4 veya YouTube / Vimeo linki"
                      className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                    />

                    {showPopupVideoPicker && videoFiles.length > 0 && (
                      <div className="border border-[#0D0D0D] bg-white p-2.5 space-y-1.5 max-h-44 overflow-y-auto">
                        <p className="font-mono text-[9px] uppercase opacity-60">
                          SİTEDEKİ YÜKLÜ VİDEOLAR
                        </p>
                        {videoFiles.map((vf) => {
                          const vUrl = `/uploads/videos/${vf}`;
                          return (
                            <button
                              key={vf}
                              type="button"
                              onClick={() => {
                                updatePopupField('videoUrl', vUrl);
                                setShowPopupVideoPicker(false);
                              }}
                              className={`w-full text-left cursor-pointer border px-2.5 py-1.5 font-mono text-xs flex items-center justify-between ${
                                config.popup.videoUrl === vUrl
                                  ? 'border-[#0D0D0D] bg-[#C5A880]/25 font-bold'
                                  : 'border-[rgba(13,13,13,0.16)] hover:bg-[#FAF8F5]'
                              }`}
                            >
                              <span className="truncate">{vf}</span>
                              <span className="text-[10px] opacity-65">SEÇ →</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="pt-2 border-t border-[rgba(13,13,13,0.1)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="font-mono text-[10px] uppercase opacity-80">
                          VİDEO KAPAK GÖRSELİ (POSTER - OPSİYONEL)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          <label className="cursor-pointer border border-[#0D0D0D] bg-white px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]">
                            {uploadingPopupMedia ? 'YÜKLENİYOR...' : '+ KAPAK YÜKLE'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => void handlePopupPhotoUpload(e.target.files)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setMediaLimit(48);
                              setShowPopupMediaPicker((v) => !v);
                            }}
                            className="cursor-pointer border border-[#0D0D0D] bg-white px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                          >
                            BELLEKTEN SEÇ
                          </button>
                          {config.popup.imageUrl && (
                            <button
                              type="button"
                              onClick={() => updatePopupField('imageUrl', '')}
                              className="cursor-pointer border border-red-700 px-2 py-1 font-mono text-[10px] text-red-700 uppercase"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={config.popup.imageUrl || ''}
                        onChange={(e) => updatePopupField('imageUrl', e.target.value)}
                        placeholder="Video yüklenirken gösterilecek kapak görseli (opsiyonel)"
                        className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-1.5 font-mono text-xs"
                      />
                      {showPopupMediaPicker && (
                        <div className="border border-[#0D0D0D] bg-white p-2.5 space-y-2 max-h-56 overflow-y-auto">
                          <input
                            type="search"
                            value={mediaQuery}
                            onChange={(e) => {
                              setMediaQuery(e.target.value);
                              setMediaLimit(48);
                            }}
                            placeholder="Görsel ara..."
                            className="w-full border border-[rgba(13,13,13,0.25)] px-2.5 py-1.5 font-mono text-xs"
                          />
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                            {filteredLibraryFiles.slice(0, mediaLimit).map((fname) => {
                              const url = `/uploads/couture/${fname}`;
                              return (
                                <button
                                  key={fname}
                                  type="button"
                                  onClick={() => {
                                    updatePopupField('imageUrl', url);
                                    setShowPopupMediaPicker(false);
                                  }}
                                  className="cursor-pointer border border-[rgba(13,13,13,0.16)] p-0.5"
                                >
                                  <img
                                    src={resolvePreviewSrc(url)}
                                    onError={(e) => {
                                      if (e.currentTarget.src !== url) e.currentTarget.src = url;
                                    }}
                                    alt={fname}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full aspect-[3/4] object-cover object-top bg-[#F3EFEA]"
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* 03 // İÇERİK & ÇİFT BUTON (RANDEVU + İKİNCİ LİNK / PROVA VİDEOSU) */}
              <section className="border border-[#0D0D0D] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(13,13,13,0.12)] pb-3">
                  <div>
                    <h3 className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                      03 // İÇERİK & ÇİFT BUTON YÖNETİMİ
                    </h3>
                    <p className="mt-1 text-[11px] opacity-65">
                      Dil seçerek başlık, açıklama ve 1. / 2. buton metinlerini düzenleyin.
                    </p>
                  </div>
                  <div className="flex border border-[#0D0D0D]">
                    {(['tr', 'en', 'es'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setPopupLangTab(loc)}
                        className={`cursor-pointer px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                          popupLangTab === loc
                            ? 'bg-[#0D0D0D] text-[#FAF8F5]'
                            : 'bg-white text-[#0D0D0D] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        {loc.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 border border-[rgba(13,13,13,0.14)] bg-[#FAF8F5] p-3.5">
                  <div>
                    <label className="block font-mono text-[10px] uppercase mb-1">
                      BAŞLIK ({popupLangTab.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={config.popup.title[popupLangTab] || ''}
                      onChange={(e) =>
                        updatePopupField('title', {
                          ...config.popup.title,
                          [popupLangTab]: e.target.value,
                        })
                      }
                      placeholder={`Başlık (${popupLangTab.toUpperCase()})`}
                      className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase mb-1">
                      AÇIKLAMA METNİ ({popupLangTab.toUpperCase()})
                    </label>
                    <textarea
                      rows={3}
                      value={config.popup.body[popupLangTab] || ''}
                      onChange={(e) =>
                        updatePopupField('body', {
                          ...config.popup.body,
                          [popupLangTab]: e.target.value,
                        })
                      }
                      placeholder={`İçerik (${popupLangTab.toUpperCase()})`}
                      className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-[10px] uppercase mb-1">
                        1. ANA BUTON METNİ ({popupLangTab.toUpperCase()})
                      </label>
                      <input
                        type="text"
                        value={config.popup.ctaText[popupLangTab] || ''}
                        onChange={(e) =>
                          updatePopupField('ctaText', {
                            ...config.popup.ctaText,
                            [popupLangTab]: e.target.value,
                          })
                        }
                        placeholder="Örn: RANDEVU AL"
                        className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase mb-1">
                        2. BUTON METNİ - OPSİYONEL ({popupLangTab.toUpperCase()})
                      </label>
                      <input
                        type="text"
                        value={config.popup.secondaryCtaText?.[popupLangTab] || ''}
                        onChange={(e) => {
                          const prevSec = config.popup.secondaryCtaText || { tr: '', en: '', es: '' };
                          updatePopupField('secondaryCtaText', {
                            ...prevSec,
                            [popupLangTab]: e.target.value,
                          });
                        }}
                        placeholder="Örn: PROVA NASIL YAPILIR?"
                        className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 border border-[rgba(13,13,13,0.14)] p-3">
                    <label className="block font-mono text-[10px] font-bold uppercase">
                      1. ANA BUTON LİNKİ
                    </label>
                    <input
                      type="text"
                      value={config.popup.ctaUrl}
                      onChange={(e) => updatePopupField('ctaUrl', e.target.value)}
                      placeholder="https://wa.me/905421131641"
                      className="w-full border border-[#0D0D0D] px-3 py-2 font-mono text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePopupField('ctaUrl', 'https://wa.me/905421131641')}
                        className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                      >
                        İNEGÖL WA
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePopupField('ctaUrl', 'https://wa.me/34632623300')}
                        className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                      >
                        VALENCIA WA
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePopupField('ctaUrl', '/koleksiyon')}
                        className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                      >
                        KOLEKSİYON
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 border border-[rgba(13,13,13,0.14)] p-3">
                    <label className="block font-mono text-[10px] font-bold uppercase">
                      2. BUTON LİNKİ (OPSİYONEL)
                    </label>
                    <input
                      type="text"
                      value={config.popup.secondaryCtaUrl || ''}
                      onChange={(e) => updatePopupField('secondaryCtaUrl', e.target.value)}
                      placeholder="Boş bırakılırsa 2. buton gizlenir"
                      className="w-full border border-[#0D0D0D] px-3 py-2 font-mono text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {(config.popup.videoUrl || videoFiles.length > 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePopupField(
                              'secondaryCtaUrl',
                              config.popup.videoUrl?.trim() || `/uploads/videos/${videoFiles[0]}`
                            )
                          }
                          className="cursor-pointer border border-[#0D0D0D] bg-[#FAF8F5] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                        >
                          YÜKLÜ VİDEOYA BAĞLA
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updatePopupField('secondaryCtaUrl', '/koleksiyon')}
                        className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                      >
                        KOLEKSİYON
                      </button>
                      {config.popup.secondaryCtaUrl && (
                        <button
                          type="button"
                          onClick={() => updatePopupField('secondaryCtaUrl', '')}
                          className="cursor-pointer border border-red-700 px-2 py-1 font-mono text-[10px] text-red-700 uppercase"
                        >
                          TEMİZLE
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* 04 // GENEL SİTE & KOLEKSİYON AYARLARI */}
              <section className="border border-[#0D0D0D] bg-[#FAF8F5] p-5 space-y-4">
                <h3 className="font-mono text-xs font-bold tracking-[0.18em] uppercase border-b border-[rgba(13,13,13,0.12)] pb-2.5">
                  04 // GENEL SİTE & KOLEKSİYON AYARLARI
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                  <div>
                    <label className="block text-[10px] uppercase mb-1">
                      Mobil Hero Hayalet Hareket
                    </label>
                    <select
                      value={currentMobileHeroMotion}
                      onChange={(e) =>
                        updateDisplayPref(
                          'mobileHeroMotion',
                          e.target.value as MobileHeroMotionPref
                        )
                      }
                      className="w-full border border-[#0D0D0D] bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="auto">Otomatik (Cihaz Kaynağına Göre)</option>
                      <option value="on">Açık (Scroll Hayalet Aktif)</option>
                      <option value="off">Kapalı (Sade / Güvenli)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase mb-1">
                      Koleksiyon Başlangıç Görünümü
                    </label>
                    <select
                      value={currentDefaultCollectionView}
                      onChange={(e) =>
                        updateDisplayPref(
                          'defaultCollectionView',
                          e.target.value as DefaultCollectionViewPref
                        )
                      }
                      className="w-full border border-[#0D0D0D] bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="grid">Editoryal Grid (Önerilen)</option>
                      <option value="auto">Otomatik (Mobil Grid / Masaüstü Küre)</option>
                      <option value="sphere">3D Küre</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="font-mono text-[10px] uppercase opacity-70">GOOGLE YORUMLARI URL</p>
                  <input
                    type="url"
                    value={config.socials.googleReviews || 'https://g.page/r/CZAEx6Z8bihPEAE'}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        socials: { ...config.socials, googleReviews: e.target.value },
                      })
                    }
                    className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
              </section>

              <AtelierButton
                disabled={saving}
                label={saving ? 'KAYDEDİLİYOR...' : 'POPUP & AYARLARI KAYDET'}
                variant="dark"
                glyph="✓"
                className="w-full"
                onClick={() => void persistConfig(config)}
              />
            </div>

            {/* SAĞ SÜTUN: CANLI POPUP ÖNİZLEMESİ */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] tracking-[0.2em] uppercase opacity-65">
                  CANLI POPUP ÖNİZLEMESİ ({popupLangTab.toUpperCase()})
                </p>
                <span className="font-mono text-[10px] uppercase opacity-55">
                  {config.popup.enabled ? 'AKTİF' : 'PASİF'}
                </span>
              </div>
              <div
                className={`relative min-h-[420px] border border-[rgba(13,13,13,0.16)] bg-[linear-gradient(135deg,#EAE3D6_0%,#FAF8F5_100%)] p-5 flex items-end ${alignJustify}`}
              >
                <div
                  className={`w-full max-w-md border border-[#0D0D0D] p-6 ${
                    config.popup.theme === 'obsidian'
                      ? 'bg-[#0D0D0D] text-[#FAF8F5]'
                      : config.popup.theme === 'champagne'
                        ? 'bg-[#C5A880]/95 text-[#0D0D0D]'
                        : config.popup.theme === 'frosted'
                          ? 'bg-[#FAF8F5]/85 text-[#0D0D0D] backdrop-blur-lg'
                          : 'bg-[#FAF8F5] text-[#0D0D0D]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-[10px] tracking-[0.22em] text-[#C5A880] uppercase">
                      02 // ATELIER NOTE
                    </span>
                    <span className="font-mono text-xs border border-[rgba(13,13,13,0.2)] px-1.5">
                      ✕
                    </span>
                  </div>

                  {effectiveMediaMode === 'image' && config.popup.imageUrl?.trim() && (
                    <div className="mt-3 aspect-[4/3] w-full overflow-hidden border border-[rgba(13,13,13,0.16)] bg-[#F3EFEA]">
                      <img
                        src={config.popup.imageUrl}
                        alt={config.popup.title[popupLangTab] || 'Popup preview'}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  )}

                  {effectiveMediaMode === 'video' && previewVideoRaw && (
                    <div className="mt-3 aspect-video w-full overflow-hidden border border-[rgba(13,13,13,0.16)] bg-[#0D0D0D]">
                      {isNativeVideoPreview ? (
                        <video
                          key={previewVideoRaw}
                          src={previewVideoRaw}
                          poster={config.popup.imageUrl?.trim() || undefined}
                          controls
                          playsInline
                          muted
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-[#FAF8F5]">
                          <span className="font-mono text-[10px] tracking-[0.18em] text-[#C5A880] uppercase">
                            HARİCİ VİDEO BAĞLANTISI
                          </span>
                          <span className="mt-1 font-mono text-[10px] opacity-75 break-all">
                            {previewVideoRaw}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <h3
                    className={`mt-3 uppercase tracking-[0.06em] leading-tight ${
                      config.popup.fontFamily === 'cinzel'
                        ? "font-[Cinzel,'Cormorant_Garamond',Georgia,serif]"
                        : config.popup.fontFamily === 'sans'
                          ? 'font-sans'
                          : 'font-serif'
                    } ${
                      config.popup.fontSize === 'sm'
                        ? 'text-lg'
                        : config.popup.fontSize === 'lg'
                          ? 'text-3xl'
                          : 'text-2xl'
                    }`}
                  >
                    {config.popup.title[popupLangTab] || 'Başlık girin'}
                  </h3>

                  <p
                    className={`mt-2 leading-relaxed opacity-85 ${
                      config.popup.fontSize === 'sm'
                        ? 'text-xs'
                        : config.popup.fontSize === 'lg'
                          ? 'text-base'
                          : 'text-sm'
                    }`}
                  >
                    {config.popup.body[popupLangTab] || 'Açıklama metni'}
                  </p>

                  {(previewPrimaryText || previewSecondaryText) && (
                    <div
                      className={`mt-5 grid gap-2.5 ${
                        previewPrimaryText &&
                        previewPrimaryUrl &&
                        previewSecondaryText &&
                        previewSecondaryUrl
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1'
                      }`}
                    >
                      {previewPrimaryText && previewPrimaryUrl && (
                        <a
                          href={previewPrimaryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-btn flex items-center justify-between border border-[#0D0D0D] bg-[#0D0D0D] px-3.5 py-2.5 font-mono text-[10px] tracking-[0.18em] text-[#FAF8F5] uppercase"
                        >
                          <span className="truncate">{previewPrimaryText}</span>
                          <span>↗</span>
                        </a>
                      )}
                      {previewSecondaryText && previewSecondaryUrl && (
                        <a
                          href={previewSecondaryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-btn flex items-center justify-between border border-[#0D0D0D] bg-white px-3.5 py-2.5 font-mono text-[10px] tracking-[0.18em] text-[#0D0D0D] uppercase"
                        >
                          <span className="truncate">{previewSecondaryText}</span>
                          <span>▶</span>
                        </a>
                      )}
                    </div>
                  )}

                  <p className="mt-3 font-mono text-[9px] tracking-[0.14em] opacity-55 uppercase">
                    Dışına tıklama / ESC ile kapanır · Gecikme: {config.popup.delaySeconds}s · Oto:{' '}
                    {config.popup.autoCloseSeconds > 0
                      ? `${config.popup.autoCloseSeconds}s`
                      : 'Kapalı'}
                  </p>
                </div>
              </div>
            </div>
          </main>
        );
      })()}

      {tab === 'satellites' && config && (() => {
        const selectedTargets = resolvedSatellites.filter((s) => s.enabled);
        const adHocStatus = customSatRepo.trim() ? syncStatuses[customSatRepo.trim()] : undefined;

        return (
          <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
            {/* MİMARİ BİLGİ NOTU */}
            <section className="border border-[#0D0D0D] bg-[#F3EFEA] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-bold tracking-[0.18em] uppercase text-[#0D0D0D]">
                  SATELLITE ECOSYSTEM SYNC // ÇALIŞMA MANTIĞI
                </p>
                <span className="border border-[#0D0D0D] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[9px] uppercase">
                  CATALOG HUB
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#0D0D0D]/80">
                Syncs published catalog (<code>collection.json</code> +{' '}
                <code>uploads/couture/</code>). Each satellite preserves its own{' '}
                <code>site-config.json</code> (SEO, Popup, Hero) and any{' '}
                <code>localExclusive</code> gowns.
              </p>
            </section>

            {/* KAYITLI HEDEFLER & TOPLU TETİKLEME */}
            <section className="border border-[#0D0D0D] bg-[#FFFFFF] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(13,13,13,0.12)] pb-3">
                <div>
                  <h2 className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                    01 // KAYITLI SATELLITE HEDEFLER ({resolvedSatellites.length})
                  </h2>
                  <p className="mt-1 text-[11px] opacity-65">
                    Senkronize edilecek siteleri işaretleyin, alan adı/repo/branch düzenleyin veya tek tıkla tetikleyin.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistConfig({ ...config, satellites: resolvedSatellites })}
                  className="cursor-pointer border border-[#0D0D0D] bg-[#FAF8F5] px-3 py-2 font-mono text-[10px] tracking-[0.14em] uppercase hover:bg-[#F3EFEA]"
                >
                  {saving ? 'SAVING...' : 'SAVE TARGETS'}
                </button>
              </div>

              <div className="space-y-3">
                {resolvedSatellites.map((sat, idx) => {
                  const st = syncStatuses[sat.id] || syncStatuses[sat.repo];
                  return (
                    <div
                      key={sat.id}
                      className={`border p-4 space-y-3 transition-colors ${
                        sat.enabled
                          ? 'border-[#0D0D0D] bg-[#FAF8F5]'
                          : 'border-[rgba(13,13,13,0.2)] bg-white opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <label className="inline-flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sat.enabled}
                            onChange={(e) => {
                              const next = resolvedSatellites.map((item, i) =>
                                i === idx ? { ...item, enabled: e.target.checked } : item
                              );
                              updateSatellitesList(next);
                            }}
                            className="mt-1 h-4 w-4 accent-[#0D0D0D]"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-[Cinzel,'Cormorant_Garamond',Georgia,serif] text-base tracking-[0.06em] uppercase">
                                {sat.label}
                              </span>
                              {sat.domain && (
                                <a
                                  href={sat.domain}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-mono text-[10px] underline opacity-65 hover:opacity-100"
                                >
                                  {sat.domain} ↗
                                </a>
                              )}
                            </div>
                            <p className="font-mono text-[10px] opacity-60 mt-0.5">
                              {sat.repo} · branch: {sat.branch || 'main'}
                            </p>
                          </div>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          {st && (
                            <span
                              className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                                st.state === 'dispatched'
                                  ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                                  : st.state === 'error'
                                    ? 'border-red-800 bg-red-50 text-red-800'
                                    : 'border-[#C5A880] bg-[#C5A880]/20 text-[#0D0D0D]'
                              }`}
                            >
                              {st.state === 'dispatched'
                                ? 'DISPATCHED ✓'
                                : st.state === 'error'
                                  ? `ERROR (${st.httpStatus ?? 'ERR'})`
                                  : 'SYNCING...'}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={syncingSatellites}
                            onClick={() => void dispatchSatelliteTargets([sat])}
                            className="cursor-pointer border border-[#0D0D0D] bg-white px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-[#0D0D0D] hover:text-[#FAF8F5] transition-colors"
                          >
                            ⚡ SYNC
                          </button>
                          {resolvedSatellites.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = resolvedSatellites.filter((_, i) => i !== idx);
                                updateSatellitesList(next);
                              }}
                              className="cursor-pointer border border-red-700/40 px-2 py-1 font-mono text-[10px] text-red-700 uppercase hover:bg-red-50"
                              title="Hedeften çıkar"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block font-mono text-[9px] uppercase opacity-60 mb-1">
                            Etiket / Site Adı
                          </label>
                          <input
                            type="text"
                            value={sat.label}
                            onChange={(e) => {
                              const next = resolvedSatellites.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              );
                              updateSatellitesList(next);
                            }}
                            className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[9px] uppercase opacity-60 mb-1">
                            Domain URL
                          </label>
                          <input
                            type="url"
                            value={sat.domain || ''}
                            onChange={(e) => {
                              const next = resolvedSatellites.map((item, i) =>
                                i === idx ? { ...item, domain: e.target.value } : item
                              );
                              updateSatellitesList(next);
                            }}
                            className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[9px] uppercase opacity-60 mb-1">
                            GitHub Repo (owner/repo)
                          </label>
                          <input
                            type="text"
                            value={sat.repo}
                            onChange={(e) => {
                              const next = resolvedSatellites.map((item, i) =>
                                i === idx ? { ...item, repo: e.target.value } : item
                              );
                              updateSatellitesList(next);
                            }}
                            className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[9px] uppercase opacity-60 mb-1">
                            Branch
                          </label>
                          <input
                            type="text"
                            value={sat.branch || 'main'}
                            onChange={(e) => {
                              const next = resolvedSatellites.map((item, i) =>
                                i === idx ? { ...item, branch: e.target.value } : item
                              );
                              updateSatellitesList(next);
                            }}
                            className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                      </div>

                      {st && (
                        <p
                          className={`font-mono text-[10px] ${
                            st.state === 'error' ? 'text-red-700' : 'text-[#0D0D0D]/75'
                          }`}
                        >
                          → {st.message}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <AtelierButton
                disabled={syncingSatellites || selectedTargets.length === 0}
                label={
                  syncingSatellites
                    ? 'SYNCING...'
                    : `↻ SYNC ALL SELECTED SATELLITES (${selectedTargets.length})`
                }
                variant="dark"
                glyph="↻"
                className="w-full"
                onClick={() => void dispatchSatelliteTargets(selectedTargets)}
              />
            </section>

            {/* ÖZEL / TEK SEFERLİK HEDEF GİRİŞİ */}
            <section className="border border-[#0D0D0D] bg-[#FFFFFF] p-5 space-y-4">
              <div className="border-b border-[rgba(13,13,13,0.12)] pb-3">
                <h3 className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                  02 // ÖZEL / YENİ HEDEF REPO (CUSTOM TARGET)
                </h3>
                <p className="mt-1 text-[11px] opacity-65">
                  Yeni bir site açtığınızda repoyu ekosisteme kaydedin veya tek seferlik hemen tetikleyin.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Domain / Etiket (Örn: 3d.minalidya.com)
                  </label>
                  <input
                    type="text"
                    value={customSatLabel}
                    onChange={(e) => setCustomSatLabel(e.target.value)}
                    placeholder="3d.minalidya.com"
                    className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    GitHub Repo (owner/repo)
                  </label>
                  <input
                    type="text"
                    value={customSatRepo}
                    onChange={(e) => setCustomSatRepo(e.target.value)}
                    placeholder="kanuysal/minalidya-3d"
                    className="w-full border border-[#0D0D0D] bg-[#FAF8F5] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Canlı URL (Opsiyonel)
                  </label>
                  <input
                    type="url"
                    value={customSatDomain}
                    onChange={(e) => setCustomSatDomain(e.target.value)}
                    placeholder="https://3d.minalidya.com"
                    className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Branch (Varsayılan: main)
                  </label>
                  <input
                    type="text"
                    value={customSatBranch}
                    onChange={(e) => setCustomSatBranch(e.target.value)}
                    placeholder="main"
                    className="w-full border border-[rgba(13,13,13,0.25)] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              {adHocStatus && (
                <div
                  className={`border p-3 font-mono text-xs ${
                    adHocStatus.state === 'dispatched'
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                      : adHocStatus.state === 'error'
                        ? 'border-red-800 bg-red-50 text-red-800'
                        : 'border-[#C5A880] bg-[#FAF8F5]'
                  }`}
                >
                  {adHocStatus.state === 'dispatched'
                    ? 'DISPATCHED ✓ — '
                    : adHocStatus.state === 'error'
                      ? `ERROR (${adHocStatus.httpStatus ?? 'ERR'}) — `
                      : 'SYNCING... '}
                  {adHocStatus.message}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void addCustomSatelliteToList()}
                  className="cursor-pointer border border-[#0D0D0D] bg-white py-3 px-4 font-mono text-xs tracking-[0.14em] uppercase hover:bg-[#F3EFEA]"
                >
                  + ADD TO ECOSYSTEM
                </button>
                <button
                  type="button"
                  disabled={syncingSatellites || !customSatRepo.trim()}
                  onClick={() =>
                    void dispatchSatelliteTargets([
                      {
                        label: customSatLabel.trim() || customSatRepo.trim(),
                        repo: customSatRepo.trim(),
                        branch: customSatBranch.trim() || 'main',
                      },
                    ])
                  }
                  className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] py-3 px-4 font-mono text-xs tracking-[0.14em] text-[#FAF8F5] uppercase hover:bg-[#C5A880] hover:text-[#0D0D0D] transition-colors disabled:opacity-45"
                >
                  ⚡ ONE-OFF SYNC
                </button>
              </div>
            </section>
          </main>
        );
      })()}

      {editing && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-[#0D0D0D]/70 backdrop-blur-sm flex justify-end"
        >
          <div className="w-full max-w-2xl h-dvh overflow-y-auto bg-[#FAF8F5] border-l border-[#0D0D0D] p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(13,13,13,0.14)] pb-4">
              <div>
                <p className="font-mono text-[10px] text-[#C5A880] uppercase">
                  MODEL EDİTÖRÜ // {editing.code} (OTO-TASLAK AKTİF)
                </p>
                <h2 className="font-serif text-2xl">{editing.title.tr || editing.code}</h2>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    try {
                      const raw = localStorage.getItem(DRAFT_KEY);
                      if (raw) setRecoveryDraft(JSON.parse(raw) as SavedDraftEnvelope);
                    } catch {
                      // ignore
                    }
                  }}
                  className="cursor-pointer border border-[#0D0D0D] px-3 py-1.5 font-mono text-xs"
                  title="Editörü kapat (taslak kurtarma için saklanır)"
                >
                  ✕ GİZLE
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
              <div>
                <label className="block text-[10px] uppercase mb-1">Model Kodu (Yalnızca PDF)</label>
                <input
                  type="text"
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                  className="w-full border border-[#0D0D0D] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase mb-1">URL Slug</label>
                <input
                  type="text"
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: slugifyTr(e.target.value) })}
                  className="w-full border border-[#0D0D0D] bg-white px-3 py-2"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[10px] uppercase mb-1">Hat / Tesettür Uyumu</label>
                <select
                  value={editing.line}
                  onChange={(e) => setEditing({ ...editing, line: e.target.value as CoutureLine })}
                  className="w-full border border-[#0D0D0D] bg-white px-3 py-2"
                >
                  <option value="classic">Klasik</option>
                  <option value="modest">Tesettür</option>
                  <option value="both">Her İkisi (Uyumlu)</option>
                </select>
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase mb-2 opacity-65">KATEGORİLER</p>
              <div className="flex flex-wrap gap-1.5">
                {categoriesList.map((cat) => {
                  const active = editing.categories.includes(cat.slug);
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => {
                        const nextCats = active
                          ? editing.categories.filter((c) => c !== cat.slug)
                          : [...editing.categories, cat.slug];
                        setEditing({
                          ...editing,
                          categories: nextCats.length ? nextCats : ['gelinlik'],
                        });
                      }}
                      className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] uppercase ${
                        active
                          ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                          : 'border-[rgba(13,13,13,0.2)] bg-white'
                      }`}
                    >
                      {cat.label.tr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFiles(true);
              }}
              onDragLeave={() => setIsDraggingFiles(false)}
              onDrop={handleDropZone}
              className={`space-y-3 border-2 p-4 transition-colors ${
                isDraggingFiles
                  ? 'border-[#0D0D0D] bg-[#C5A880]/25 border-dashed'
                  : 'border-[#0D0D0D] bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase">
                    ÜRÜN GALERİSİ ({editingImages.length} GÖRSEL) — YÜKLE VEYA BELLEKTEN SEÇ
                  </p>
                  <p className="font-mono text-[9px] opacity-60">
                    Bilgisayardan çoklu sürükle-bırak yapın veya mevcut {mediaFiles.length} görselden
                    seçin. #01 Ana Kapaktır.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-3 py-1.5 font-mono text-[10px] text-[#FAF8F5] uppercase hover:bg-[#C5A880] hover:text-[#0D0D0D]">
                    {uploadingMedia ? 'OPTİMİZE EDİLİYOR...' : '+ CİHAZDAN YÜKLE'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handlePhotoUpload(e.target.files)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaLimit(48);
                      setShowMediaPicker((v) => !v);
                    }}
                    className={`cursor-pointer border border-[#0D0D0D] px-3 py-1.5 font-mono text-[10px] uppercase ${
                      showMediaPicker
                        ? 'bg-[#C5A880] text-[#0D0D0D]'
                        : 'bg-[#FAF8F5] hover:bg-[#F3EFEA]'
                    }`}
                  >
                    {showMediaPicker
                      ? '✕ BELLEĞİ KAPAT'
                      : `⊞ BELLEKTEN SEÇ (${mediaFiles.length})`}
                  </button>
                </div>
              </div>

              {showMediaPicker && (
                <div className="border border-[#0D0D0D] bg-[#FAF8F5] p-3 space-y-3 max-h-96 overflow-y-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase font-bold">
                      ORTAK MEDYA BELLEĞİ ({filteredLibraryFiles.length} EŞLEŞME)
                    </span>
                    <span className="font-mono text-[9px] opacity-65">
                      Fotoğrafa tıklayarak galeriye ekleyin / çıkarın
                    </span>
                  </div>
                  <input
                    type="search"
                    value={mediaQuery}
                    onChange={(e) => {
                      setMediaQuery(e.target.value);
                      setMediaLimit(48);
                    }}
                    placeholder="Model adı (ör. Leona, Sevillana), kategori veya dosya adı ara..."
                    className="w-full border border-[#0D0D0D] bg-white px-3 py-2 font-mono text-xs outline-none"
                  />
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {filteredLibraryFiles.slice(0, mediaLimit).map((fname) => {
                      const url = `/uploads/couture/${fname}`;
                      const isAttached = editingImages.includes(url);
                      const isCover = editingImages[0] === url;
                      const ownerLabel = mediaMetaMap.get(fname)?.label || fname;

                      return (
                        <div
                          key={fname}
                          className={`border p-1 flex flex-col justify-between bg-white ${
                            isAttached ? 'border-2 border-[#0D0D0D]' : 'border-[rgba(13,13,13,0.18)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleImageFromLibrary(url, false)}
                            className="relative w-full aspect-[3/4] overflow-hidden cursor-pointer bg-[#F3EFEA] block"
                            title={ownerLabel}
                          >
                            <img
                              src={resolvePreviewSrc(url)}
                              onError={(e) => {
                                if (e.currentTarget.src !== url) e.currentTarget.src = url;
                              }}
                              alt={ownerLabel}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-top"
                            />
                            {isAttached && (
                              <span className="absolute top-1 left-1 bg-[#C5A880] text-[#0D0D0D] px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase">
                                {isCover ? '★ KAPAK' : '✓ EKLİ'}
                              </span>
                            )}
                          </button>
                          <div className="mt-1 space-y-1">
                            <p className="font-mono text-[8px] opacity-70 truncate" title={fname}>
                              {ownerLabel}
                            </p>
                            <div className="flex items-center justify-between gap-1 font-mono text-[8px]">
                              <button
                                type="button"
                                onClick={() => toggleImageFromLibrary(url, true)}
                                className="cursor-pointer border border-[rgba(13,13,13,0.25)] px-1 py-0.5 uppercase hover:bg-[#C5A880]"
                              >
                                ★ ANA YAP
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewLightboxUrl(url)}
                                className="cursor-pointer border border-[rgba(13,13,13,0.2)] px-1 py-0.5"
                                title="Büyük gör"
                              >
                                🔍
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredLibraryFiles.length > mediaLimit && (
                    <button
                      type="button"
                      onClick={() => setMediaLimit((n) => n + 48)}
                      className="w-full cursor-pointer border border-[#0D0D0D] bg-white py-2 font-mono text-[10px] uppercase hover:bg-[#F3EFEA]"
                    >
                      + 48 GÖRSEL DAHA GÖSTER ({filteredLibraryFiles.length - mediaLimit} KALDI)
                    </button>
                  )}
                </div>
              )}

              {editingImages.length === 0 ? (
                <div className="border border-dashed border-[rgba(13,13,13,0.3)] bg-[#FAF8F5] p-6 text-center font-mono text-xs opacity-70">
                  Henüz görsel seçilmedi. Yukarıdan cihazdan yükleyin veya{' '}
                  <strong>Bellekten Seç</strong> butonuna tıklayın.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {editingImages.map((url, index) => {
                    const isCover = index === 0;
                    const shortName = url.split('/').pop() || url;
                    return (
                      <div
                        key={url}
                        className={`border p-1.5 space-y-1.5 bg-[#FAF8F5] ${
                          isCover ? 'border-2 border-[#0D0D0D]' : 'border-[rgba(13,13,13,0.22)]'
                        }`}
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F3EFEA]">
                          <img
                            src={isCover ? resolvePreviewSrc(url) : url}
                            onError={(e) => {
                              if (e.currentTarget.src !== url) e.currentTarget.src = url;
                            }}
                            alt={`${editing.title.tr} ${index + 1}`}
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                          />
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                              isCover
                                ? 'bg-[#C5A880] text-[#0D0D0D] font-bold'
                                : 'bg-[#0D0D0D]/80 text-[#FAF8F5]'
                            }`}
                          >
                            #{String(index + 1).padStart(2, '0')} {isCover ? '★ KAPAK' : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewLightboxUrl(url)}
                            className="absolute top-1.5 right-1.5 cursor-pointer bg-[#FAF8F5]/90 border border-[#0D0D0D] px-1.5 py-0.5 font-mono text-[9px]"
                            title="Tam boy incele"
                          >
                            🔍
                          </button>
                        </div>

                        <p className="font-mono text-[8px] opacity-60 truncate" title={shortName}>
                          {shortName}
                        </p>

                        <div className="flex items-center justify-between gap-1 font-mono text-[9px]">
                          <button
                            type="button"
                            onClick={() => promoteToCover(url)}
                            className={`cursor-pointer px-1.5 py-0.5 ${
                              isCover
                                ? 'bg-[#C5A880] text-[#0D0D0D] font-bold'
                                : 'border border-[rgba(13,13,13,0.28)] bg-white hover:bg-[#F3EFEA]'
                            }`}
                          >
                            {isCover ? '★ ANA' : 'ANA YAP'}
                          </button>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveGalleryImage(url, -1)}
                              className="cursor-pointer border border-[rgba(13,13,13,0.25)] bg-white px-1.5 py-0.5 disabled:opacity-30"
                              title="Sola taşı"
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              disabled={index === editingImages.length - 1}
                              onClick={() => moveGalleryImage(url, 1)}
                              className="cursor-pointer border border-[rgba(13,13,13,0.25)] bg-white px-1.5 py-0.5 disabled:opacity-30"
                              title="Sağa taşı"
                            >
                              →
                            </button>
                            <button
                              type="button"
                              onClick={() => removeImageFromProduct(url)}
                              className="cursor-pointer border border-red-700/40 bg-white text-red-700 px-1.5 py-0.5 hover:bg-red-700 hover:text-white"
                              title="Galeriden kaldır"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-4 border border-[rgba(13,13,13,0.14)] bg-white p-4">
              <p className="font-mono text-[10px] uppercase opacity-65">
                ÖZELLİK HAVUZU (MEVCUT + YENİ ÖZELLİK EKLE)
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs">
                <div>
                  <label className="block text-[10px] uppercase mb-1">Silüet</label>
                  <select
                    value={editing.specs.silhouette || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        specs: { ...editing.specs, silhouette: e.target.value },
                      })
                    }
                    className="w-full border border-[#0D0D0D] bg-white px-2 py-2"
                  >
                    <option value="">Seçiniz</option>
                    {attrPools.silhouettes.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase mb-1">Yaka</label>
                  <select
                    value={editing.specs.neckline || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        specs: { ...editing.specs, neckline: e.target.value },
                      })
                    }
                    className="w-full border border-[#0D0D0D] bg-white px-2 py-2"
                  >
                    <option value="">Seçiniz</option>
                    {attrPools.necklines.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase mb-1">Kol</label>
                  <select
                    value={editing.specs.sleeve || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        specs: { ...editing.specs, sleeve: e.target.value },
                      })
                    }
                    className="w-full border border-[#0D0D0D] bg-white px-2 py-2"
                  >
                    <option value="">Seçiniz</option>
                    {attrPools.sleeves.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase mb-1">Kuyruk (Train)</label>
                  <select
                    value={editing.specs.train || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, specs: { ...editing.specs, train: e.target.value } })
                    }
                    className="w-full border border-[#0D0D0D] bg-white px-2 py-2"
                  >
                    <option value="">Seçiniz</option>
                    {attrPools.trains.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase mb-1">Sezon</label>
                  <select
                    value={editing.specs.season || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        specs: { ...editing.specs, season: e.target.value },
                      })
                    }
                    className="w-full border border-[#0D0D0D] bg-white px-2 py-2"
                  >
                    <option value="">Seçiniz</option>
                    {attrPools.seasons.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase mb-1.5 opacity-65">
                  KUMAŞLAR (ÇOKLU SEÇİM)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {attrPools.fabrics.map((opt) => {
                    const selected = (editing.specs.fabric || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const active = selected.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? selected.filter((f) => f !== opt.key)
                            : [...selected, opt.key];
                          setEditing({
                            ...editing,
                            specs: { ...editing.specs, fabric: next.join(', ') },
                          });
                        }}
                        className={`cursor-pointer border px-2 py-1 font-mono text-[10px] ${
                          active
                            ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                            : 'border-[rgba(13,13,13,0.2)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase mb-1.5 opacity-65">
                  BEDEN SEÇENEKLERİ
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {attrPools.sizes.map((size) => {
                    const current = editing.specs.sizes || [];
                    const active = current.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? current.filter((s) => s !== size)
                            : [...current, size];
                          setEditing({ ...editing, specs: { ...editing.specs, sizes: next } });
                        }}
                        className={`cursor-pointer border px-2 py-1 font-mono text-[10px] ${
                          active
                            ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                            : 'border-[rgba(13,13,13,0.2)]'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[rgba(13,13,13,0.1)] pt-3 font-mono text-xs">
                <select
                  value={newAttrGroup}
                  onChange={(e) => setNewAttrGroup(e.target.value as typeof newAttrGroup)}
                  className="border border-[#0D0D0D] bg-[#FAF8F5] px-2 py-1.5 text-[11px]"
                >
                  <option value="fabrics">Yeni Kumaş</option>
                  <option value="silhouettes">Yeni Silüet</option>
                  <option value="necklines">Yeni Yaka</option>
                  <option value="sleeves">Yeni Kol</option>
                  <option value="trains">Yeni Kuyruk</option>
                  <option value="seasons">Yeni Sezon</option>
                  <option value="sizes">Yeni Beden</option>
                </select>
                <input
                  type="text"
                  value={newAttrValue}
                  onChange={(e) => setNewAttrValue(e.target.value)}
                  placeholder="Yeni özellik değeri..."
                  className="flex-1 min-w-[140px] border border-[#0D0D0D] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void addNewAttributeToPool()}
                  className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-3 py-1.5 text-[10px] text-[#FAF8F5] uppercase"
                >
                  + EKLE VE SEÇ
                </button>
              </div>
            </div>

            <div className="space-y-3 border border-[rgba(13,13,13,0.14)] bg-white p-4">
              <p className="font-mono text-[10px] uppercase opacity-65">COUTURE RENK KARTELASI</p>
              <div className="flex flex-wrap gap-2">
                {attrPools.colors.map((sw) => {
                  const current = editing.specs.colors || [];
                  const active = current.includes(sw.name);
                  return (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? current.filter((c) => c !== sw.name)
                          : [...current, sw.name];
                        setEditing({ ...editing, specs: { ...editing.specs, colors: next } });
                      }}
                      className={`cursor-pointer inline-flex items-center gap-2 border px-2.5 py-1.5 font-mono text-[10px] ${
                        active
                          ? 'border-[#0D0D0D] bg-[#0D0D0D] text-[#FAF8F5]'
                          : 'border-[rgba(13,13,13,0.22)] bg-[#FAF8F5]'
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 border border-[#0D0D0D]/30 shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(13,13,13,0.1)] pt-3 font-mono text-xs">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-9 h-9 border border-[#0D0D0D] p-0.5 cursor-pointer"
                  aria-label="Yeni renk tonu"
                />
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Yeni Renk Adı (ör. Kırık Şampanya)"
                  className="flex-1 min-w-[160px] border border-[#0D0D0D] px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void addNewColorSwatch()}
                  className="cursor-pointer border border-[#0D0D0D] bg-[#0D0D0D] px-3 py-2 text-[10px] text-[#FAF8F5] uppercase"
                >
                  + YENİ RENK EKLE
                </button>
              </div>
            </div>

            <div className="space-y-2 border border-[rgba(13,13,13,0.14)] bg-white p-4">
              <p className="font-mono text-[10px] uppercase opacity-65">
                ARAMA ANAHTAR KELİMELERİ (SPOTLIGHT INDEX)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(editing.keywords || []).map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1.5 border border-[rgba(13,13,13,0.25)] bg-[#FAF8F5] px-2 py-0.5 font-mono text-[10px]"
                  >
                    <span>{kw}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          keywords: (editing.keywords || []).filter((k) => k !== kw),
                        })
                      }
                      className="cursor-pointer text-red-700 font-bold"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      const val = keywordInput.replace(/,/g, '').trim();
                      if (val) {
                        setEditing({
                          ...editing,
                          keywords: Array.from(new Set([...(editing.keywords || []), val])),
                        });
                        setKeywordInput('');
                      }
                    }
                  }}
                  placeholder="Anahtar kelime yazıp Enter’a basın (ör. helenistik, inci işleme)..."
                  className="flex-1 border border-[#0D0D0D] px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = keywordInput.trim();
                    if (!val) return;
                    setEditing({
                      ...editing,
                      keywords: Array.from(new Set([...(editing.keywords || []), val])),
                    });
                    setKeywordInput('');
                  }}
                  className="cursor-pointer border border-[#0D0D0D] px-3 py-2 font-mono text-[10px] uppercase"
                >
                  + EKLE
                </button>
              </div>
            </div>

            <div className="space-y-3 border border-[rgba(13,13,13,0.14)] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase opacity-65">
                  BAŞLIK & EDİTORYAL HİKAYE
                </p>
                <button
                  type="button"
                  onClick={autoFillTranslations}
                  className="cursor-pointer border border-[#0D0D0D] bg-[#F3EFEA] px-3 py-1 font-mono text-[10px] uppercase hover:bg-[#C5A880]"
                >
                  [ ✦ TR METNİNİ ŞABLONLA EN/ES DOLDUR ]
                </button>
              </div>

              {(['tr', 'en', 'es'] as const).map((loc) => (
                <div key={loc} className="space-y-1.5 border-t border-[rgba(13,13,13,0.1)] pt-2">
                  <input
                    type="text"
                    value={editing.title[loc] || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        title: { ...editing.title, [loc]: e.target.value },
                      })
                    }
                    placeholder={`Model Adı (${loc.toUpperCase()})`}
                    className="w-full border border-[rgba(13,13,13,0.25)] px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={editing.editorialNote[loc] || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        editorialNote: { ...editing.editorialNote, [loc]: e.target.value },
                      })
                    }
                    placeholder={`Editoryal Not (${loc.toUpperCase()})`}
                    className="w-full border border-[rgba(13,13,13,0.25)] px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[10px] uppercase">RUNWAY VİDEO / REEL URL</label>
                {isValidRunwayUrl(editing.videoUrl) ? (
                  <span className="bg-[#C5A880] px-2 py-0.5 font-mono text-[9px] uppercase">
                    ▶ RUNWAY AKTİF
                  </span>
                ) : (
                  <span className="font-mono text-[9px] opacity-55">
                    Opsiyonel (/reel/, /p/, .mp4)
                  </span>
                )}
              </div>
              <input
                type="url"
                value={editing.videoUrl || ''}
                onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value || null })}
                placeholder="https://www.instagram.com/reel/..."
                className="w-full border border-[#0D0D0D] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <AtelierButton
                disabled={saving}
                label={saving ? 'KAYDEDİLİYOR...' : 'MODELİ KAYDET'}
                variant="dark"
                glyph="✓"
                className="flex-1"
                onClick={() => void saveEditingProduct()}
              />
              <AtelierButton
                compact
                label="İPTAL (TASLAĞI SİL)"
                variant="light"
                glyph="✕"
                onClick={() => {
                  setEditing(null);
                  clearDraftStorage();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {previewLightboxUrl && (
        <div
          data-lenis-prevent
          onClick={() => setPreviewLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-[#0D0D0D]/90 p-4 flex flex-col items-center justify-center"
        >
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono text-xs text-[#FAF8F5]/80">
              {previewLightboxUrl.split('/').pop()}
            </span>
            <button
              type="button"
              onClick={() => setPreviewLightboxUrl(null)}
              className="cursor-pointer border border-[#FAF8F5] bg-[#0D0D0D] px-3 py-1 font-mono text-xs text-[#FAF8F5] uppercase"
            >
              ✕ KAPAT
            </button>
          </div>
          <img
            src={previewLightboxUrl}
            alt="Önizleme"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[84dvh] max-w-full object-contain border border-[#FAF8F5]/25 bg-[#FAF8F5]"
          />
        </div>
      )}
    </div>
  );
}