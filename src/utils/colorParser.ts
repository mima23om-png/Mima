export interface ParsedColorToken {
  label: string;
  emoji: string;
  hex: string;
}

interface ColorEntry {
  keywords: string[];
  emoji: string;
  hex: string;
}

const COMPOUND_AND_BASE_COLORS: ColorEntry[] = [
  // Multi-word / specific shades first (matched before base color names)
  { keywords: ['deep blue', 'dark blue', 'navy', 'navy blue', 'midnight blue'], emoji: '🔵', hex: '#1E3A8A' },
  { keywords: ['royal blue', 'cobalt', 'cobalt blue', 'sapphire'], emoji: '🔵', hex: '#1D4ED8' },
  { keywords: ['baby blue', 'sky blue', 'powder blue', 'ice blue', 'pastel blue', 'light blue'], emoji: '🩵', hex: '#93C5FD' },
  { keywords: ['steel blue', 'slate blue', 'denim', 'dusty blue'], emoji: '🔵', hex: '#4B6B94' },
  { keywords: ['tiffany blue', 'tiffany', 'robin egg', 'aqua', 'cyan', 'turquoise'], emoji: '🩵', hex: '#06B6D4' },
  { keywords: ['deep teal', 'dark teal', 'teal'], emoji: '🩵', hex: '#0D9488' },

  { keywords: ['dark gray', 'dark grey', 'deep gray', 'deep grey', 'charcoal', 'charcoal gray', 'charcoal grey', 'gunmetal', 'graphite'], emoji: '🩶', hex: '#374151' },
  { keywords: ['light gray', 'light grey', 'soft gray', 'soft grey', 'silver', 'platinum', 'ash', 'ash gray', 'ash grey', 'fog', 'mist'], emoji: '🩶', hex: '#CBD5E1' },
  { keywords: ['slate', 'slate gray', 'slate grey', 'pewter', 'stone', 'smoke'], emoji: '🩶', hex: '#64748B' },
  { keywords: ['gray', 'grey'], emoji: '🩶', hex: '#6B7280' },

  { keywords: ['deep purple', 'dark purple', 'eggplant', 'aubergine', 'plum', 'dark plum'], emoji: '🟣', hex: '#4C1D95' },
  { keywords: ['mauve', 'mauve taupe', 'dusty purple'], emoji: '🟣', hex: '#6B4547' },
  { keywords: ['lavender', 'lilac', 'pale lavender', 'soft lavender', 'pastel purple', 'wisteria'], emoji: '🪻', hex: '#C084FC' },
  { keywords: ['violet', 'amethyst', 'orchid', 'periwinkle'], emoji: '🟣', hex: '#7C3AED' },

  { keywords: ['deep red', 'dark red', 'burgundy', 'wine', 'maroon', 'oxblood', 'garnet', 'bordeaux'], emoji: '🔴', hex: '#881337' },
  { keywords: ['crimson', 'scarlet', 'cherry', 'ruby'], emoji: '🔴', hex: '#DC2626' },

  { keywords: ['hot pink', 'magenta', 'fuchsia', 'neon pink', 'bright pink'], emoji: '🩷', hex: '#EC4899' },
  { keywords: ['dusty pink', 'dusty rose', 'antique rose', 'mauve pink'], emoji: '🩷', hex: '#C08497' },
  { keywords: ['rose gold', 'rosegold'], emoji: '🩷', hex: '#B76E79' },
  { keywords: ['baby pink', 'blush', 'blush pink', 'light pink', 'pastel pink', 'soft pink'], emoji: '🩷', hex: '#F9A8D4' },

  { keywords: ['deep green', 'dark green', 'forest green', 'hunter green', 'emerald', 'pine', 'bottle green'], emoji: '🟢', hex: '#065F46' },
  { keywords: ['sage', 'sage green', 'eucalyptus', 'moss'], emoji: '🟢', hex: '#84A98C' },
  { keywords: ['mint', 'mint green', 'seafoam', 'pistachio'], emoji: '🟢', hex: '#6EE7B7' },
  { keywords: ['olive', 'olive green', 'army green', 'khaki'], emoji: '🟢', hex: '#65A30D' },
  { keywords: ['lime', 'lime green', 'neon green', 'apple green'], emoji: '🟢', hex: '#84CC16' },

  { keywords: ['burnt orange', 'terracotta', 'rust', 'rust orange', 'pumpkin', 'copper'], emoji: '🟠', hex: '#C2410C' },
  { keywords: ['coral', 'salmon', 'peach', 'apricot'], emoji: '🍑', hex: '#FB7185' },
  { keywords: ['mustard', 'ochre', 'amber', 'honey', 'caramel', 'butterscotch'], emoji: '🟡', hex: '#CA8A04' },
  { keywords: ['champagne', 'gold', 'golden', 'metallic gold', 'antique gold'], emoji: '🟡', hex: '#D97706' },
  { keywords: ['butter yellow', 'pastel yellow', 'light yellow', 'lemon', 'canary'], emoji: '🟡', hex: '#FDE047' },

  { keywords: ['off white', 'off-white', 'ivory', 'cream', 'pearl', 'eggshell', 'alabaster', 'vanilla'], emoji: '⚪', hex: '#FAF6F0' },
  { keywords: ['beige', 'nude', 'sand', 'oatmeal', 'biscuit', 'taupe', 'tan'], emoji: '🟤', hex: '#D2B48C' },
  { keywords: ['dark brown', 'espresso', 'chocolate', 'cocoa', 'mahogany', 'walnut'], emoji: '🟤', hex: '#4A2C1A' },
  { keywords: ['mocha', 'coffee', 'bronze', 'chestnut', 'caramel brown', 'light brown'], emoji: '🟤', hex: '#8B5A2B' },
  { keywords: ['black', 'noir', 'ebony', 'jet', 'onyx', 'obsidian', 'midnight'], emoji: '⚫', hex: '#18181B' },

  // Standard base single-word colors
  { keywords: ['blue'], emoji: '🔵', hex: '#2563EB' },
  { keywords: ['purple'], emoji: '🟣', hex: '#7C3AED' },
  { keywords: ['red'], emoji: '🔴', hex: '#DC2626' },
  { keywords: ['pink', 'rose'], emoji: '🩷', hex: '#F472B6' },
  { keywords: ['green'], emoji: '🟢', hex: '#15803D' },
  { keywords: ['yellow'], emoji: '🟡', hex: '#EAB308' },
  { keywords: ['orange', 'tangerine'], emoji: '🟠', hex: '#EA580C' },
  { keywords: ['brown'], emoji: '🟤', hex: '#78350F' },
  { keywords: ['white'], emoji: '⚪', hex: '#FDFBF7' },
  { keywords: ['indigo'], emoji: '🟣', hex: '#4338CA' }
];

const SHADE_MODIFIERS = [
  'deep',
  'dark',
  'midnight',
  'rich',
  'royal',
  'light',
  'baby',
  'pastel',
  'pale',
  'soft',
  'powder',
  'ice',
  'bright',
  'hot',
  'neon',
  'vibrant',
  'dusty',
  'muted',
  'matte',
  'metallic',
  'burnt',
  'warm',
  'cool',
  'antique',
  'off'
];

function adjustHexBrightness(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const adjustChannel = (c: number) => {
    if (factor < 0) {
      return Math.max(0, Math.round(c * (1 + factor)));
    }
    return Math.min(255, Math.round(c + (255 - c) * factor));
  };

  const toHex = (c: number) => c.toString(16).padStart(2, '0');
  return `#${toHex(adjustChannel(r))}${toHex(adjustChannel(g))}${toHex(adjustChannel(b))}`.toUpperCase();
}

function deterministicShadeHex(label: string): string {
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = label.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  // Convert HSL(hue, 52%, 52%) -> RGB hex cleanly
  const s = 0.52;
  const l = 0.52;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function resolveColorPhrase(phrase: string): ParsedColorToken | null {
  const cleaned = phrase.trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // 1. Exact compound or keyword match
  const exact = COMPOUND_AND_BASE_COLORS.find((entry) =>
    entry.keywords.some((kw) => kw === lower)
  );
  if (exact) {
    return {
      label: formatTitleCase(cleaned),
      emoji: exact.emoji,
      hex: exact.hex
    };
  }

  // 2. Check modifier + base color (e.g. "deep magenta", "light teal", "dusty sage")
  const words = lower.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && SHADE_MODIFIERS.includes(words[0])) {
    const rest = words.slice(1).join(' ');
    const baseHit = COMPOUND_AND_BASE_COLORS.find((entry) =>
      entry.keywords.some((kw) => kw === rest || rest.includes(kw))
    );
    if (baseHit) {
      let hex = baseHit.hex;
      if (['deep', 'dark', 'midnight', 'rich', 'burnt'].includes(words[0])) {
        hex = adjustHexBrightness(hex, -0.32);
      } else if (['light', 'baby', 'pastel', 'pale', 'soft', 'powder', 'ice'].includes(words[0])) {
        hex = adjustHexBrightness(hex, 0.38);
      }
      return {
        label: formatTitleCase(cleaned),
        emoji: baseHit.emoji,
        hex
      };
    }
  }

  // 3. Contains a known color keyword anywhere in the short phrase
  const partial = COMPOUND_AND_BASE_COLORS.find((entry) =>
    entry.keywords.some((kw) => new RegExp(`\\b${kw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(lower))
  );
  if (partial) {
    return {
      label: formatTitleCase(cleaned),
      emoji: partial.emoji,
      hex: partial.hex
    };
  }

  return null;
}

function formatTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((w) => (w.length ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function isKnownExactColor(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return COMPOUND_AND_BASE_COLORS.some((entry) => entry.keywords.includes(lower));
}

/**
 * Parses ANY customer-written color string (e.g. "gray, deep blue", "gray deep blue white",
 * "dusty sage green & champagne", or any arbitrary custom shade name) into clean display tokens
 * with accurate swatch hex colors. Zero written colors are ever dropped.
 */
export function parseColorPalette(rawText: string): ParsedColorToken[] {
  if (!rawText || !rawText.trim()) return [];

  // Strip emojis cleanly while preserving letters, numbers, hyphens, spaces, separators
  const stripped = rawText
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) return [];

  const commaParts = stripped
    .split(/[,&+/;]+|\band\b|\bwith\b/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const tokens: ParsedColorToken[] = [];
  const pushUnique = (tok: ParsedColorToken) => {
    const key = tok.label.toLowerCase();
    if (!tokens.some((t) => t.label.toLowerCase() === key)) {
      tokens.push(tok);
    }
  };

  for (const part of commaParts) {
    const words = part.split(/\s+/).filter(Boolean);

    // If user wrote a single phrase (1-2 words, e.g. "deep blue", "rose gold", "gray", "sunset ombre")
    if (words.length <= 2) {
      // Edge case: two unrelated single colors separated by space ("gray blue", "red white")
      if (
        words.length === 2 &&
        !SHADE_MODIFIERS.includes(words[0].toLowerCase()) &&
        !isKnownExactColor(part) &&
        isKnownExactColor(words[0]) &&
        isKnownExactColor(words[1])
      ) {
        const first = resolveColorPhrase(words[0]);
        const second = resolveColorPhrase(words[1]);
        if (first) pushUnique(first);
        if (second) pushUnique(second);
        continue;
      }

      const resolved = resolveColorPhrase(part);
      if (resolved) {
        pushUnique(resolved);
      } else {
        pushUnique({
          label: formatTitleCase(part),
          emoji: '🎨',
          hex: deterministicShadeHex(part)
        });
      }
      continue;
    }

    // Longer space-separated string without commas (e.g. "gray deep blue rose gold white")
    // Scan left-to-right matching 2-word compounds/modifier+color pairs first, then 1-word colors
    let i = 0;
    const unmatchedWords: string[] = [];

    const flushUnmatched = () => {
      if (unmatchedWords.length === 0) return;
      const customPhrase = unmatchedWords.join(' ');
      unmatchedWords.length = 0;
      const resolvedCustom = resolveColorPhrase(customPhrase);
      pushUnique(
        resolvedCustom || {
          label: formatTitleCase(customPhrase),
          emoji: '🎨',
          hex: deterministicShadeHex(customPhrase)
        }
      );
    };

    while (i < words.length) {
      const twoWord = i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : '';
      const twoWordLower = twoWord.toLowerCase();

      const isTwoWordKnown =
        twoWord &&
        (isKnownExactColor(twoWordLower) ||
          (SHADE_MODIFIERS.includes(words[i].toLowerCase()) && isKnownExactColor(words[i + 1].toLowerCase())));

      if (isTwoWordKnown) {
        flushUnmatched();
        const resolved = resolveColorPhrase(twoWord);
        if (resolved) pushUnique(resolved);
        i += 2;
        continue;
      }

      if (isKnownExactColor(words[i])) {
        flushUnmatched();
        const resolved = resolveColorPhrase(words[i]);
        if (resolved) pushUnique(resolved);
        i += 1;
        continue;
      }

      unmatchedWords.push(words[i]);
      i += 1;
    }

    flushUnmatched();
  }

  return tokens;
}

const DEFAULT_STUDIO_PLACEHOLDER_HEX = '#4D0E13';

/**
 * Strips hex color codes (#4D0E13, #2563EB, etc.) and color emojis so user-facing
 * orders, specifications, and invoices always display plain color names (e.g. "Blue, Red").
 */
export function sanitizeColorString(raw?: string): string {
  if (!raw || !raw.trim()) return '';
  const withoutEmojis = raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutEmojis) return '';

  // Map any stray hex token (except the old #4D0E13 placeholder) to a readable name if known, else drop it
  const cleaned = withoutEmojis
    .replace(/#[0-9a-fA-F]{3,8}\b/g, (hexMatch) => {
      const upper = hexMatch.toUpperCase();
      if (upper === DEFAULT_STUDIO_PLACEHOLDER_HEX) return '';
      const matched = COMPOUND_AND_BASE_COLORS.find((c) => c.hex.toUpperCase() === upper);
      return matched ? formatTitleCase(matched.keywords[0]) : '';
    })
    .replace(/\s*,\s*(?:,\s*)+/g, ', ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned;
}

/**
 * Resolves a plain, human-readable color palette string from custom cake or cupcake fields,
 * guaranteeing hex codes and emojis never leak into order cards, specs, or invoices.
 */
export function formatPlainColorPalette(
  customColorsDescription?: string,
  colorPaletteDescription?: string,
  selectedColors?: string[],
  frostingColor?: string
): string {
  const fromCustom = sanitizeColorString(customColorsDescription);
  if (fromCustom) return fromCustom;

  const fromPaletteDesc = sanitizeColorString(colorPaletteDescription);
  if (fromPaletteDesc) return fromPaletteDesc;

  if (selectedColors && selectedColors.length > 0) {
    const cleanedList = selectedColors.map((c) => sanitizeColorString(c)).filter(Boolean);
    if (cleanedList.length > 0) return cleanedList.join(', ');
  }

  return sanitizeColorString(frostingColor);
}

