import { CandleSelection, CartItem } from '../types';
import { CANDLE_OPTION_ITEMS, CANDLE_STAPLE_COLORS } from '../data/initialData';

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

export const compressInspoImageFile = async (
  file: File,
  maxDimension = 620,
  quality = 0.62
): Promise<string> => {
  const dataUrl = await readFileAsDataUrl(file);
  if (!dataUrl || typeof document === 'undefined') return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDimension) * scale));
        const height = Math.max(1, Math.round((img.height || maxDimension) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed && compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const compressCatalogImageFile = async (
  file: File,
  maxDimension = 480,
  quality = 0.66
): Promise<string> => compressInspoImageFile(file, maxDimension, quality);

export const compressInspoImages = async (
  files: FileList | File[],
  existing: string[] = [],
  maxCount = 5
): Promise<string[]> => {
  const remaining = Math.max(0, maxCount - existing.length);
  if (remaining === 0) return existing;

  const picked = Array.from(files)
    .filter((file) => !file.type || file.type.startsWith('image/'))
    .slice(0, remaining);

  if (picked.length === 0) return existing;

  const compressed = await Promise.all(
    picked.map((file) => compressInspoImageFile(file))
  );

  const merged = [...existing];
  compressed.forEach((url) => {
    if (url && !merged.includes(url) && merged.length < maxCount) {
      merged.push(url);
    }
  });
  return merged;
};

export const extractItemInspoPhotos = (item?: CartItem): string[] => {
  if (!item) return [];
  const candidates = [
    ...(item.inspoImageUrls || []),
    item.inspoImageUrl,
    ...(item.customCakeConfig?.inspoPhotoUrls || []),
    item.customCakeConfig?.inspoPhotoUrl
  ].filter((url): url is string => Boolean(url && typeof url === 'string' && url.trim()));

  return Array.from(new Set(candidates));
};

export interface OrderInspoPhotoEntry {
  url: string;
  itemName: string;
  itemType: string;
}

export const extractOrderInspoPhotos = (items?: CartItem[]): OrderInspoPhotoEntry[] => {
  if (!items || items.length === 0) return [];
  const seen = new Set<string>();
  const entries: OrderInspoPhotoEntry[] = [];

  items.forEach((item) => {
    const urls = extractItemInspoPhotos(item);
    urls.forEach((url) => {
      if (!seen.has(url)) {
        seen.add(url);
        entries.push({
          url,
          itemName: item.name,
          itemType: item.type
        });
      }
    });
  });

  return entries;
};

const parseImageBlobFromUrl = async (
  url: string
): Promise<{ blob: Blob; ext: string } | null> => {
  if (!url) return null;

  if (url.startsWith('data:')) {
    const commaIndex = url.indexOf(',');
    if (commaIndex === -1) return null;
    const header = url.slice(0, commaIndex);
    const body = url.slice(commaIndex + 1);
    const mimeMatch = header.match(/data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const isBase64 = /;base64/i.test(header);
    const ext = mime.includes('png')
      ? 'png'
      : mime.includes('webp')
      ? 'webp'
      : 'jpg';

    try {
      if (isBase64) {
        const binary = atob(body);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        return { blob: new Blob([bytes], { type: mime }), ext };
      }
      return { blob: new Blob([decodeURIComponent(body)], { type: mime }), ext };
    } catch {
      return null;
    }
  }

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const mime = blob.type || 'image/jpeg';
    const ext = mime.includes('png')
      ? 'png'
      : mime.includes('webp')
      ? 'webp'
      : 'jpg';
    return { blob, ext };
  } catch {
    return null;
  }
};

export const saveImageFile = async (
  url: string,
  baseFilename = 'mima-inspo-photo'
): Promise<'shared' | 'downloaded' | 'failed'> => {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !url) {
    return 'failed';
  }

  const parsed = await parseImageBlobFromUrl(url);
  if (!parsed) return 'failed';

  const sanitizedBase =
    baseFilename
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mima-inspo-photo';
  const filename = `${sanitizedBase}.${parsed.ext}`;

  // On iOS Safari / iPhone, sharing the image File opens the native "Save Image" to Photos sheet.
  const isIOS =
    /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (isIOS && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([parsed.blob], filename, { type: parsed.blob.type });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  const objectUrl = URL.createObjectURL(parsed.blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 2500);
    return 'downloaded';
  } catch {
    URL.revokeObjectURL(objectUrl);
    return 'failed';
  }
};

export const saveMultipleImageFiles = async (
  photos: { url: string }[],
  filenamePrefix: string
): Promise<number> => {
  let savedCount = 0;
  for (let i = 0; i < photos.length; i += 1) {
    const result = await saveImageFile(photos[i].url, `${filenamePrefix}-${i + 1}`);
    if (result !== 'failed') {
      savedCount += 1;
    }
    if (i < photos.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    }
  }
  return savedCount;
};

export const formatCandleSelectionSummary = (sel?: CandleSelection): string => {
  if (!sel) return '';
  const typeParts = (sel.types || []).map((t) => {
    const label = CANDLE_OPTION_ITEMS.find((item) => item.id === t)?.label || t;
    if (t === 'number' && sel.numberText?.trim()) {
      return `${label} (${sel.numberText.trim()})`;
    }
    return label;
  });

  const colorParts = (sel.colors || []).map(
    (c) => CANDLE_STAPLE_COLORS.find((item) => item.id === c)?.label || c
  );
  if (sel.customColor?.trim()) {
    colorParts.push(`Custom: ${sel.customColor.trim()}`);
  }

  const sections: string[] = [];
  if (typeParts.length > 0) sections.push(`Types: ${typeParts.join(', ')}`);
  if (colorParts.length > 0) sections.push(`Colors: ${colorParts.join(', ')}`);
  return sections.join(' · ');
};
