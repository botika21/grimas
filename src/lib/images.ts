import type { ImageMetadata } from 'astro';

/**
 * All images live in src/assets so Astro can optimise them (WebP, responsive sizes).
 * Data files reference them relative to src/assets, e.g. "products/xyz-1.jpg".
 */
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/**/*.{jpg,jpeg,png,webp}', { eager: true });

const map = new Map<string, ImageMetadata>();
for (const [path, mod] of Object.entries(files)) map.set(path.replace('../assets/', ''), mod.default);

export function asset(path: string | null | undefined): ImageMetadata | undefined {
  if (!path) return undefined;
  return map.get(path.replace(/^\/?(src\/)?assets\//, ''));
}

import { getImage } from 'astro:assets';
/** Small WebP thumbnail URL (same params everywhere so the file is generated once). */
export async function thumb(path: string | null | undefined, width = 400): Promise<string> {
  const a = asset(path);
  if (!a) return '';
  const img = await getImage({ src: a, width: Math.min(width, a.width), format: 'webp', quality: 72 });
  return img.src;
}
