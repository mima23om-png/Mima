export const slugifyMediaPart = (raw: string): string => {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'default';
};

const capMediaKey = (rawKey: string): string => {
  const safe = rawKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (safe.length <= 120) return safe;
  let hash = 0;
  for (let i = 0; i < safe.length; i += 1) {
    hash = (hash * 31 + safe.charCodeAt(i)) >>> 0;
  }
  return `${safe.slice(0, 108)}_${hash.toString(36)}`;
};

export const getMenuProductMediaKey = (itemId: string): string =>
  capMediaKey(`prod__${slugifyMediaPart(itemId)}`);

export const getMenuOptionMediaKey = (itemId: string, optionName: string): string =>
  capMediaKey(`menu__${slugifyMediaPart(itemId)}__${slugifyMediaPart(optionName)}`);

export const getCustomFlavorMediaKey = (flavorName: string): string =>
  capMediaKey(`cflv__${slugifyMediaPart(flavorName)}`);

export const getFillingMediaKey = (fillingId: string): string =>
  capMediaKey(`fil__${slugifyMediaPart(fillingId)}`);

export const getBentoComboMediaKey = (cupcakeCount: number): string =>
  capMediaKey(`bcombo__${Math.max(1, Math.round(cupcakeCount))}`);
