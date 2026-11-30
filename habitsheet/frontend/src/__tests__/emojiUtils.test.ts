import { describe, it, expect } from 'vitest';
import {
  extractFirstEmoji,
  isEmojiGrapheme,
  resolveEmojiInput,
  sanitizeEmojiInput,
} from '../services/emojiUtils';

describe('emojiUtils sanitizer & grapheme validation', () => {
  it('accepts single standard emojis', () => {
    expect(isEmojiGrapheme('🌸')).toBe(true);
    expect(isEmojiGrapheme('🐍')).toBe(true);
    expect(extractFirstEmoji('🐍')).toBe('🐍');
  });

  it('accepts multi-codepoint ZWJ sequences and skin-tone variants as one grapheme', () => {
    expect(extractFirstEmoji('🧘🏽‍♀️')).toBe('🧘🏽‍♀️');
    expect(extractFirstEmoji('👨‍💻')).toBe('👨‍💻');
    expect(extractFirstEmoji('🏳️‍🌈')).toBe('🏳️‍🌈');
  });

  it('accepts regional indicator flag emojis and keycaps', () => {
    expect(extractFirstEmoji('🇮🇳')).toBe('🇮🇳');
    expect(extractFirstEmoji('1️⃣')).toBe('1️⃣');
  });

  it('rejects plain letters, numbers, and punctuation', () => {
    expect(extractFirstEmoji('hello')).toBe('');
    expect(extractFirstEmoji('12345')).toBe('');
    expect(extractFirstEmoji('   !@#   ')).toBe('');
    expect(sanitizeEmojiInput('abc123', '🌸')).toBe('🌸');
  });

  it('keeps only the first valid emoji when multiple emojis or mixed text are pasted', () => {
    expect(extractFirstEmoji('🔥💧🌸')).toBe('🔥');
    expect(extractFirstEmoji('hello 🐍 world 🚀')).toBe('🐍');
    expect(extractFirstEmoji('123 🧘🏽‍♀️ 🇮🇳')).toBe('🧘🏽‍♀️');
  });

  it('resolves newly typed emoji next to previous emoji while rejecting plain text', () => {
    expect(resolveEmojiInput('🌸🐍', '🌸')).toBe('🐍');
    expect(resolveEmojiInput('🔥💧🌸', '🌸')).toBe('🔥');
    expect(resolveEmojiInput('abc', '🌸')).toBeNull();
  });
});
