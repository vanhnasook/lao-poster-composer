import { describe, expect, it, vi } from 'vitest';
import type { TextElement } from '../../src/types/poster';
import { layoutText } from '../../src/text/layoutText';
import { graphemes, lineRuns } from '../../src/text/segmenter';
import { FACEBOOK_PRESETS, formatLaoSafeWrap, getLaoTypographyHealth, LAO_FONTS } from '../../src/utils/laoText';

function sample(text: string, options: Partial<TextElement> = {}): TextElement {
  return {
    id: 'test', type: 'text', name: 'Fixture', x: 0, y: 0, width: 100, height: 60,
    text, fontFamily: 'Noto Sans Lao', fontSize: 20, fontWeight: 400, lineHeight: 1.2,
    letterSpacing: 1, textAlign: 'left', color: '#111827', autoWrapLao: true, safeLaoBox: true,
    ...options,
  };
}

const measure = (value: string) => ({
  width: Array.from(value).length * 10, fontBoundingBoxAscent: 16, fontBoundingBoxDescent: 4,
});

describe('Lao layout', () => {
  it('re-exports exactly the three approved Facebook canvases', () => {
    expect(FACEBOOK_PRESETS.map(({ id, width, height }) => [id, width, height])).toEqual([
      ['fb-square', 1080, 1080], ['fb-portrait', 1080, 1350], ['fb-landscape', 1200, 630],
    ]);
  });

  it('keeps the four Lao font families and validates per-font line height and letter spacing', () => {
    expect(LAO_FONTS.map(({ id }) => id)).toEqual(['Noto Sans Lao', 'Noto Sans Lao Looped', 'Noto Serif Lao', 'Phetsarath']);
    expect(getLaoTypographyHealth(1.28, true).ok).toBe(true);
    expect(getLaoTypographyHealth(1.27, true).ok).toBe(false);
    expect(getLaoTypographyHealth(1.55, false).ok).toBe(false);
    expect(getLaoTypographyHealth(1.3, true, 'Phetsarath').ok).toBe(false);
    expect(getLaoTypographyHealth(1.55, true, 'Phetsarath', 1).ok).toBe(false);
  });

  it('removes legacy zero-width breaks only when requested, without changing punctuation', () => {
    const text = 'ເມ\u200bນູ! WhatsApp: 020 5555 8888 · 25,000 ₭';
    const clean = 'ເມນູ! WhatsApp: 020 5555 8888 · 25,000 ₭';
    expect(formatLaoSafeWrap(text, true)).toBe(clean);
    expect(formatLaoSafeWrap(clean, true)).toBe(clean);
    expect(formatLaoSafeWrap(text, false)).toBe(text);
  });

  it('wraps around Lao loan words, phones, prices, and punctuation when they fit an empty line', () => {
    expect(layoutText(sample('ແຊັດ: 020 5555 8888 25,000 ₭', { width: 140 }), measure)
      .lines.map((line) => line.text)).toEqual(['ແຊັດ:', '020 5555 8888', '25,000 ₭']);
    expect(lineRuns('ເມນູ ບຣາວຊູກ້າ!', true)).toEqual(['ເມນູ ', 'ບຣາວຊູກ້າ!']);
  });

  it('never breaks a Lao leading vowel or stacked vowel and tone marks during emergency wrap', () => {
    const text = 'ເຂົ້ານ້ຳຫຼື';
    const clusters = graphemes(text);
    expect(clusters.join('')).toBe(text);
    expect(clusters).toContain('ເຂົ້');
    expect(clusters).toContain('ນ້ຳ');
    const result = layoutText(sample(text, { width: 30 }), measure).lines.map((line) => line.text);
    expect(result.join('')).toBe(text);
    expect(result.every((line) => !/^(?:\p{Mark}|ຳ)/u.test(line))).toBe(true);
  });

  it('preserves hard breaks and uses shared line baselines and additive Lao padding', () => {
    const element = sample('ກຳ\n\nA', { paddingY: 5, paddingX: 8, textAlign: 'right' });
    const result = layoutText(element, measure);
    expect(result.style.letterSpacing).toBe(0);
    expect(result.style.lineHeight).toBe(25.6);
    expect(result.style.paddingY).toBe(9.8);
    expect(result.top).toBeCloseTo(9.8);
    expect(result.lines.map(({ text }) => text)).toEqual(['ກຳ', '', 'A']);
    expect(result.lines[0].x).toBe(72);
    expect(result.lines[2].y - result.lines[0].y).toBeCloseTo(51.2);
    expect(layoutText(sample('English'), measure).style.letterSpacing).toBe(1);
  });

  it('wraps by grapheme without Intl.Segmenter', () => {
    const modifiedIntl = Object.create(Intl);
    Object.defineProperty(modifiedIntl, 'Segmenter', { value: undefined });
    vi.stubGlobal('Intl', modifiedIntl);
    try {
      expect(graphemes('ເຂົ້ານ້ຳ')).toEqual(['ເຂົ້', 'າ', 'ນ້ຳ']);
      expect(layoutText(sample('abcdefgh', { width: 30 }), measure).lines.map(({ text }) => text)).toEqual(['abc', 'def', 'gh']);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
