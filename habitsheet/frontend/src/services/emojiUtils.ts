const EXTENDED_PICT_OR_PRES_RE = /[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u;
const FLAG_EMOJI_RE = /^(?:[\u{1F1E6}-\u{1F1FF}]{2})$/u;
const KEYCAP_EMOJI_RE = /^[0-9#*]\uFE0F?\u20E3$/u;

interface GraphemeSegmenter {
  segment(input: string): Iterable<{ segment: string }>;
}

type SegmenterCtor = new (
  locales?: string | string[],
  options?: { granularity?: 'grapheme' | 'word' | 'sentence' }
) => GraphemeSegmenter;

function segmentGraphemes(text: string): string[] {
  const intlWithSegmenter = Intl as typeof Intl & { Segmenter?: SegmenterCtor };
  if (typeof Intl !== 'undefined' && typeof intlWithSegmenter.Segmenter === 'function') {
    const segmenter = new intlWithSegmenter.Segmenter('en', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Checks whether a single grapheme cluster is a valid emoji
 * (including ZWJ sequences like 👨‍💻, skin-tone variants like 🧘🏽‍♀️, flags like 🇮🇳, and keycaps).
 * Rejects plain letters, numbers, whitespace, and punctuation.
 */
export function isEmojiGrapheme(grapheme: string): boolean {
  if (!grapheme) return false;
  return (
    EXTENDED_PICT_OR_PRES_RE.test(grapheme) ||
    FLAG_EMOJI_RE.test(grapheme) ||
    KEYCAP_EMOJI_RE.test(grapheme)
  );
}

/**
 * Extracts all valid emoji grapheme clusters from arbitrary text.
 */
export function extractAllEmojis(input: string): string[] {
  if (!input) return [];
  return segmentGraphemes(input).filter(isEmojiGrapheme);
}

/**
 * Extracts only the first valid emoji grapheme from arbitrary text/pasted input.
 * Returns empty string if no valid emoji exists.
 */
export function extractFirstEmoji(input: string): string {
  const emojis = extractAllEmojis(input);
  return emojis[0] || '';
}

/**
 * Resolves the active single emoji when an input changes from `previousEmoji` to `rawInput`:
 * - Rejects plain text/numbers (returns null).
 * - If user typed a new emoji alongside `previousEmoji` (e.g. mobile emoji picker without selection),
 *   returns the newly typed emoji.
 * - If user pasted multiple emojis or text, keeps only the first valid emoji.
 */
export function resolveEmojiInput(
  rawInput: string,
  previousEmoji: string
): string | null {
  const emojis = extractAllEmojis(rawInput);
  if (emojis.length === 0) return null;

  if (emojis.length === 2 && previousEmoji) {
    if (emojis[0] === previousEmoji && emojis[1] !== previousEmoji) {
      return emojis[1];
    }
    if (emojis[1] === previousEmoji && emojis[0] !== previousEmoji) {
      return emojis[0];
    }
  }

  return emojis[0];
}

/**
 * Sanitizes an emoji input, falling back to `fallback` when no valid emoji is found.
 */
export function sanitizeEmojiInput(input: string, fallback: string = '🌸'): string {
  return extractFirstEmoji(input) || fallback;
}
