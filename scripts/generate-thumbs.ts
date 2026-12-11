import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { CoutureProduct } from '../src/types/couture.ts';

const ROOT_DIR = process.cwd();
const COLLECTION_PATH = path.join(ROOT_DIR, 'src', 'data', 'collection.json');
const COUTURE_DIR = path.join(ROOT_DIR, 'public', 'uploads', 'couture');
const THUMBS_DIR = path.join(COUTURE_DIR, 'thumbs');

const CONCURRENCY = 6;
sharp.concurrency(2);

async function generateThumb(coverImage: string): Promise<'created' | 'skipped' | 'missing'> {
  if (!coverImage || !coverImage.startsWith('/uploads/couture/')) return 'missing';
  const fileName = path.basename(coverImage);
  const srcPath = path.join(COUTURE_DIR, fileName);
  const dstPath = path.join(THUMBS_DIR, fileName);

  if (!fs.existsSync(srcPath)) return 'missing';
  if (fs.existsSync(dstPath) && fs.statSync(dstPath).size > 256) return 'skipped';

  await sharp(srcPath)
    .rotate()
    .resize({
      width: 480,
      height: 640,
      fit: 'cover',
      position: 'north',
    })
    .toColorspace('srgb')
    .webp({ quality: 84 })
    .toFile(dstPath);

  return 'created';
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const current = items[cursor++];
      if (current !== undefined) await worker(current);
    }
  });
  await Promise.all(workers);
}

async function main() {
  if (!fs.existsSync(COLLECTION_PATH)) {
    throw new Error(`Collection JSON not found at ${COLLECTION_PATH}`);
  }

  fs.mkdirSync(THUMBS_DIR, { recursive: true });
  const products = JSON.parse(fs.readFileSync(COLLECTION_PATH, 'utf-8')) as CoutureProduct[];
  const uniqueCovers = Array.from(new Set(products.map((p) => p.coverImage).filter(Boolean)));

  let created = 0;
  let skipped = 0;
  let missing = 0;

  await runPool(uniqueCovers, CONCURRENCY, async (coverImage) => {
    const status = await generateThumb(coverImage);
    if (status === 'created') created++;
    else if (status === 'skipped') skipped++;
    else missing++;
  });

  console.log(
    `Sphere thumbnails ready (480x640 3:4 sRGB WebP): total=${uniqueCovers.length}, created=${created}, skipped=${skipped}, missing=${missing}`
  );
}

main().catch((err) => {
  console.error('Thumbnail generation failed:', err);
  process.exit(1);
});
