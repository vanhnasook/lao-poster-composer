import type { PosterElement } from '../types/poster';

// Ā is exclusive to latin-ext in Noto's stylesheets. ₭ alone doesn't select it.
export const FONT_SUBSET_SAMPLE = 'ກຳ ນ້ຳ ຫຼື ໊ ₭ A123 Ā';

function familyName(value: string): string {
  return value.trim().replace(/^["']|["']$/g, '');
}

export async function ensureFonts(elements: readonly PosterElement[]): Promise<FontFace[]> {
  const fonts = new Map<string, { family: string; sample: Set<string> }>();
  for (const element of elements) {
    if (element.type !== 'text') continue;
    const descriptor = element.fontWeight + ' 32px "' + element.fontFamily + '"';
    const font = fonts.get(descriptor) ?? { family: element.fontFamily, sample: new Set(FONT_SUBSET_SAMPLE) };
    for (const character of element.text) font.sample.add(character);
    fonts.set(descriptor, font);
  }

  const groups = await Promise.all(Array.from(fonts, async ([descriptor, { family, sample }]) => {
    const faces = await document.fonts.load(descriptor, Array.from(sample).join(''));
    const matched = faces.filter((face) => familyName(face.family) === family && face.status === 'loaded');
    const expectedCount = family === 'Phetsarath' ? 1 : 3;
    if (matched.length < expectedCount) throw new Error('ບໍ່ສາມາດໂຫຼດຟອນ ' + family + ' ໄດ້ຄົບ');
    return matched;
  }));
  await document.fonts.ready;
  return [...new Set(groups.flat())];
}
