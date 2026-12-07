import { describe, expect, it } from 'vitest';
import type { BrandKit } from '../../src/domain/brand';
import type { CanvasPresetId, TextElement } from '../../src/domain/poster';
import { FACEBOOK_PRESETS, getPreset } from '../../src/domain/presets';
import { composePromptScene, parseLaoPrompt, PROMPT_SAMPLES, splitAtSafeBoundary, trimClean, UNSUPPORTED_SIZE_NOTE } from '../../src/prompt';
import { prepareScene } from '../../src/storage/sceneCodec';
import { getLaoTypographyHealth } from '../../src/text/typographyHealth';

const ALL_PRESET_IDS: CanvasPresetId[] = ['fb-square', 'fb-portrait', 'fb-landscape'];

const SAMPLE_BRAND: BrandKit = {
  logo: 'asset:brand-logo-123',
  primary: '#0F766E',
  accent: '#F59E0B',
  phone: '020 2222 3333',
  whatsapp: '020 2222 3333',
  facebook: 'LaoShopOfficial',
  shopName: 'ຮ້ານຊາວຽງຈັນ',
};

describe('parseLaoPrompt — offline Lao prompt parser', () => {
  it('parses a Lao drink price poster prompt with price, badges, contact, and warm-caramel mood', () => {
    const parsed = parseLaoPrompt(
      'ປ້າຍລາຄາ ຊານົມໄຂ່ມຸກບຣາວຊູກ້າ 25,000 ₭ ຫອມຊາແທ້ ຂາຍດີ ສົ່ງຟຣີ ໂທ 020 5555 8899',
    );
    expect(parsed.intent).toBe('price');
    expect(parsed.headline).toContain('ຊານົມໄຂ່ມຸກ');
    expect(parsed.price).toBe('25,000 ₭');
    expect(parsed.oldPrice).toBeUndefined();
    expect(parsed.badges).toEqual(expect.arrayContaining(['ຂາຍດີ', 'ສົ່ງຟຣີ']));
    expect(parsed.contact).toContain('020 5555 8899');
    expect(parsed.colorMood).toBe('warm-caramel');
    expect(parsed.artwork).toBe('drink');
    expect(parsed.presetId).toBe('fb-square');
    expect(parsed.unsupportedSizeNote).toBeUndefined();
  });

  it('parses a Flash Sale promo prompt with oldPrice, new price, discount & BOGO badges, and red-orange mood', () => {
    const parsed = parseLaoPrompt(
      'Flash Sale ກະເປົາແຟຊັ່ນ ຫຼຸດ 50% ຈາກ 180,000 ₭ ເຫຼືອ 89,000 ₭ ຊື້ 2 ແຖມ 1 ດ່ວນ! ໂທ 020 9988 7766',
    );
    expect(parsed.intent).toBe('promo');
    expect(parsed.oldPrice).toBe('180,000 ₭');
    expect(parsed.price).toBe('89,000 ₭');
    expect(parsed.badges).toEqual(expect.arrayContaining(['⚡ FLASH SALE', 'ຫຼຸດ 50%', 'ຊື້ 2 ແຖມ 1']));
    expect(parsed.colorMood).toBe('red-orange');
    expect(parsed.contact).toContain('020 9988 7766');
  });

  it('parses a hiring prompt with salary range, 4:5 portrait preset, and navy-blue mood without misclassifying as price', () => {
    const parsed = parseLaoPrompt(
      'ຮັບສະໝັກພະນັກງານຂາຍໜ້າຮ້ານ 2 ຕຳແໜ່ງ ເງິນເດືອນ 3,500,000 - 5,000,000 ₭ ປະຈຳວຽງຈັນ ໂທ/WA 020 7766 5544 4:5',
    );
    expect(parsed.intent).toBe('hiring');
    expect(parsed.price).toBe('3,500,000 - 5,000,000 ₭');
    expect(parsed.presetId).toBe('fb-portrait');
    expect(parsed.presetSource).toBe('prompt');
    expect(parsed.colorMood).toBe('navy-blue');
    expect(parsed.artwork).toBe('none');
    expect(parsed.contact).toContain('020 7766 5544');
    expect(parsed.contact).not.toContain('4:5');
  });

  it('parses a store closing news announcement in 16:9 landscape without mistaking dates or ratio for phone/price', () => {
    const parsed = parseLaoPrompt(
      'ປະກາດແຈ້ງຂ່າວ ປິດຮ້ານຊົ່ວຄາວ ວັນທີ 14-16 ເມສາ ເປີດບໍລິການປົກກະຕິ ວັນທີ 17 ເມສາ ໂທ 020 5555 9999 16:9',
    );
    expect(parsed.intent).toBe('news');
    expect(parsed.price).toBeUndefined();
    expect(parsed.oldPrice).toBeUndefined();
    expect(parsed.presetId).toBe('fb-landscape');
    expect(parsed.presetSource).toBe('prompt');
    expect(parsed.contact).toContain('020 5555 9999');
    expect(parsed.contact).not.toContain('16');
  });

  it('supports emerald (fresh food/green) and dark-gold (luxury/black) color moods and Lao digits / k shorthand', () => {
    const fresh = parseLaoPrompt('ສະຫຼັດຜັກອໍແກນິກສົດ ໂທນສີຂຽວ 35k ສົ່ງຟຣີ ໂທ 030 987 6543');
    expect(fresh.colorMood).toBe('emerald');
    expect(fresh.price).toBe('35,000 ₭');
    expect(fresh.contact).toContain('030 987 6543');

    const luxury = parseLaoPrompt('ນ້ຳຫອມຫລູຫລາ ໂທນດຳທອງ ປົກກະຕິ ໒໕໐,໐໐໐ ກີບ ເຫຼືອ ໑໙໐,໐໐໐ ກີບ');
    expect(luxury.colorMood).toBe('dark-gold');
    expect(luxury.oldPrice).toBe('250,000 ₭');
    expect(luxury.price).toBe('190,000 ₭');
  });

  it.each([
    'ສ້າງໂປສເຕີ ຊານົມ 25,000 ₭ 9:16',
    'ຂໍປ້າຍ Flash Sale ຫຼຸດ 50% ສຳລັບ tiktok',
    'ເຮັດໂປສເຕີ 1080x1920 ຊື້ 1 ແຖມ 1',
    'ໂປສເຕີ ຕິກຕັອກ ຫຼຸດລາຄາ',
  ])('never switches to unsupported vertical format and shows Facebook-only note for "%s"', (input) => {
    const parsed = parseLaoPrompt(input, 'fb-portrait');
    expect(ALL_PRESET_IDS).toContain(parsed.presetId);
    expect(parsed.presetId).toBe('fb-portrait');
    expect(parsed.unsupportedSizeNote).toBe(UNSUPPORTED_SIZE_NOTE);
  });

  it('strips ZWSP and gracefully handles empty or extremely long prompts', () => {
    const empty = parseLaoPrompt('   ');
    expect(empty.headline.length).toBeGreaterThan(0);
    expect(empty.details.length).toBeGreaterThan(0);
    expect(ALL_PRESET_IDS).toContain(empty.presetId);

    const messy = parseLaoPrompt('ຊາ\u200Bນົມ\u200Bໄຂ່\u200Bມຸກ ' + 'ອະທິບາຍຍາວ '.repeat(300));
    expect(messy.headline).not.toContain('\u200B');
    expect(messy.details).not.toContain('\u200B');
    expect(messy.headline.length).toBeLessThanOrEqual(54);
    expect(messy.details.length).toBeLessThanOrEqual(150);
  });

  it('PR-1: does not mistake dates with / (4/5, 9/16, 1/1, 16/9/2026) for aspect ratios', () => {
    const mayDate = parseLaoPrompt('ແຈ້ງປິດຮ້ານ ວັນທີ 4/5/2026 ຫາ 6/5/2026 ໂທ 020 5555 9999', 'fb-square');
    expect(mayDate.presetId).toBe('fb-square');
    expect(mayDate.presetSource).toBe('fallback');
    expect(mayDate.unsupportedSizeNote).toBeUndefined();
    expect(`${mayDate.headline} ${mayDate.details}`).toContain('4/5/2026');

    const sepDate = parseLaoPrompt('ປະກາດວັນທີ 16/9/2026 ເປີດສາຂາໃໝ່', 'fb-square');
    expect(sepDate.presetId).toBe('fb-square');
    expect(sepDate.presetSource).toBe('fallback');

    const newYear = parseLaoPrompt('ວັນທີ 1/1 ເປີດບໍລິການປົກກະຕິ', 'fb-portrait');
    expect(newYear.presetId).toBe('fb-portrait');
    expect(newYear.presetSource).toBe('fallback');

    const dateNineSixteen = parseLaoPrompt('ງານບຸນປະຈຳປີ ວັນທີ 9/16 ຮ່ວມມ່ວນຊື່ນ', 'fb-square');
    expect(dateNineSixteen.presetId).toBe('fb-square');
    expect(dateNineSixteen.unsupportedSizeNote).toBeUndefined();
  });

  it('PR-2: parses adversarial long phone/digit/whitespace inputs in linear time (< 50ms) and caps contacts at 2', () => {
    const adversarial = [
      'ໂທ 020 5555 8899 '.repeat(130),
      '020 '.repeat(500),
      'wa' + ' '.repeat(1500) + '!',
      '020' + '5'.repeat(1990),
      '0'.repeat(2000),
    ];
    for (const input of adversarial) {
      const start = performance.now();
      const parsed = parseLaoPrompt(input);
      const elapsed = performance.now() - start;
      expect(elapsed, `slow parse (${elapsed.toFixed(1)}ms)`).toBeLessThan(50);
      expect(parsed.headline.length).toBeGreaterThan(0);
    }

    const multiPhone = parseLaoPrompt('ຊານົມ 25,000 ₭ ໂທ 020 1111 2222 ໂທ 020 3333 4444 ໂທ 020 5555 6666');
    expect(multiPhone.contact).toContain('020 1111 2222');
    expect(multiPhone.contact).toContain('020 3333 4444');
    expect(multiPhone.contact).not.toContain('020 5555 6666');
  });

  it('PR-3: trims by grapheme/Lao word without dangling leading vowels [ເແໂໃໄ] or broken emoji surrogates, and carries overflow to details', () => {
    const loneSurrogate = /(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]|[\uD800-\uDBFF](?:[^\uDC00-\uDFFF]|$)/;
    const laoStream = 'ຊານົມໄຂ່ມຸກບຣາວຊູກ້າສົດໃໝ່ທຸກແກ້ວເພື່ອລູກຄ້າແທ້ຈິງໂດຍສະເພາະໃນມື້ນີ້ໄວໆນີ້ຫຼູ້ກຳລັງດີ';
    for (let limit = 10; limit <= 70; limit++) {
      const { head, tail } = splitAtSafeBoundary(laoStream, limit);
      expect(head.length).toBeGreaterThan(0);
      expect(/[ເແໂໃໄ]$/.test(head), `dangling leading vowel at limit ${limit}: ${head}`).toBe(false);
      expect(loneSurrogate.test(head)).toBe(false);
      expect(loneSurrogate.test(tail)).toBe(false);
    }

    const emojiBoundary = 'ກ'.repeat(53) + '🔥✨🧋👨‍👩‍👧‍👦🎉'.repeat(10);
    const trimmedEmoji = trimClean(emojiBoundary, 54);
    expect(loneSurrogate.test(trimmedEmoji)).toBe(false);
    expect(trimmedEmoji.length).toBeLessThanOrEqual(54);
    const trimmedAfterEmoji = trimClean(emojiBoundary, 55);
    expect(loneSurrogate.test(trimmedAfterEmoji)).toBe(false);
    expect(trimmedAfterEmoji.endsWith('🔥')).toBe(true);

    const longNoSpaceLao =
      'ຊານົມໄຂ່ມຸກບຣາວຊູກ້າສູດຕົ້ນຕຳລັບຫອມຊາແທ້ໄຂ່ມຸກນຸ້ມໜຶບຫວານມັນກຳລັງດີພ້ອມສົ່ງທົ່ວນະຄອນຫຼວງວຽງຈັນ';
    const parsed = parseLaoPrompt(longNoSpaceLao);
    expect(/[ເແໂໃໄ]$/.test(parsed.headline)).toBe(false);
    expect(parsed.details).toContain('ວຽງຈັນ');
  });

  it('PR-4: strips ASCII control characters while preserving newline structure', () => {
    const dirty = 'ຊານົມ\u0000ໄຂ່ມຸກ\u0007\u0008\u000B\u000C\u001B\u001F\u007F 25,000 ₭\nຫອມຊາແທ້\u0001 ໂທ 020 5555 8899';
    const parsed = parseLaoPrompt(dirty);
    const hasControl = (text: string) =>
      Array.from(text).some((ch) => {
        const code = ch.charCodeAt(0);
        return (code <= 0x1f && code !== 0x0a) || code === 0x7f;
      });
    expect(hasControl(parsed.raw)).toBe(false);
    expect(hasControl(parsed.headline)).toBe(false);
    expect(hasControl(parsed.details)).toBe(false);
    expect(parsed.headline).toContain('ຊານົມໄຂ່ມຸກ');
    expect(parsed.details).toContain('ຫອມຊາແທ້');
    expect(parsed.price).toBe('25,000 ₭');
  });

});

describe('composePromptScene — Lao guardrails, Safe Zone 5%, and schema validity', () => {
  it('generates safe-zone, Lao-healthy, schema-valid scenes for all 4 samples × 3 Facebook presets (with and without Brand Kit)', async () => {
    expect(FACEBOOK_PRESETS.map((p) => p.id)).toEqual(ALL_PRESET_IDS);

    for (const sample of PROMPT_SAMPLES) {
      const parsed = parseLaoPrompt(sample.prompt, sample.presetId);
      for (const presetId of ALL_PRESET_IDS) {
        for (const useBrandKit of [false, true]) {
          const scene = composePromptScene(parsed, {
            presetId,
            useBrandKit,
            brandKit: useBrandKit ? SAMPLE_BRAND : undefined,
          });
          const preset = getPreset(presetId);
          const safeLeft = Math.ceil(preset.width * 0.05);
          const safeTop = Math.ceil(preset.height * 0.05);
          const safeRight = Math.floor(preset.width * 0.95);
          const safeBottom = Math.floor(preset.height * 0.95);

          expect(scene.presetId).toBe(presetId);
          expect(scene.elements.length).toBeGreaterThanOrEqual(4);

          // Unique element IDs
          const ids = scene.elements.map((el) => el.id);
          expect(new Set(ids).size).toBe(ids.length);

          // Every element stays inside the 5% safe zone
          for (const el of scene.elements) {
            expect(el.x, `${sample.id}/${presetId}/${el.id} left`).toBeGreaterThanOrEqual(safeLeft);
            expect(el.y, `${sample.id}/${presetId}/${el.id} top`).toBeGreaterThanOrEqual(safeTop);
            expect(el.x + el.width, `${sample.id}/${presetId}/${el.id} right`).toBeLessThanOrEqual(safeRight);
            expect(el.y + el.height, `${sample.id}/${presetId}/${el.id} bottom`).toBeLessThanOrEqual(safeBottom);
          }

          // Every TextElement satisfies strict Lao typography guardrails
          const textElements = scene.elements.filter((el): el is TextElement => el.type === 'text');
          expect(textElements.length).toBeGreaterThanOrEqual(3);
          for (const text of textElements) {
            expect(text.letterSpacing).toBe(0);
            expect(text.lineHeight).toBeGreaterThanOrEqual(1.28);
            expect(text.safeLaoBox).toBe(true);
            expect(text.autoWrapLao).toBe(true);
            expect(getLaoTypographyHealth(text.lineHeight, text.safeLaoBox, text.fontFamily, text.letterSpacing).ok).toBe(true);
          }

          // Passes Zod storage boundary validation (colors, gradients, sources, IDs)
          const prepared = await prepareScene(scene);
          expect(prepared.document.presetId).toBe(presetId);

          if (useBrandKit) {
            expect(scene.elements.some((el) => el.id === 'brand-logo')).toBe(true);
            expect(scene.elements.some((el) => el.id === 'brand-name' && el.type === 'text' && el.text === SAMPLE_BRAND.shopName)).toBe(true);
          }
        }
      }
    }
  });

  it('adds a line-through old-price TextElement when oldPrice is present', () => {
    const parsed = parseLaoPrompt('Flash Sale ຫຼຸດ 50% ຈາກ 120,000 ₭ ເຫຼືອ 59,000 ₭');
    for (const presetId of ALL_PRESET_IDS) {
      const scene = composePromptScene(parsed, { presetId });
      const oldPriceEl = scene.elements.find((el): el is TextElement => el.type === 'text' && el.id === 'el-old-price');
      expect(oldPriceEl).toBeDefined();
      expect(oldPriceEl?.textDecoration).toBe('line-through');
      expect(oldPriceEl?.text).toContain('120,000 ₭');
      expect(oldPriceEl?.letterSpacing).toBe(0);
      expect(oldPriceEl?.lineHeight).toBeGreaterThanOrEqual(1.28);
    }
  });

  it('fills contact from Brand Kit when the prompt omits contact details', () => {
    const parsed = parseLaoPrompt('ຊານົມໄຂ່ມຸກ 25,000 ₭');
    const scene = composePromptScene(parsed, { useBrandKit: true, brandKit: SAMPLE_BRAND });
    const contactEl = scene.elements.find((el): el is TextElement => el.type === 'text' && el.id === 'el-contact');
    expect(contactEl?.text).toContain(SAMPLE_BRAND.phone);
  });
});
