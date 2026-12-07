import type { LaoFontId, LaoFontMeta } from '../types/poster';

export const LAO_FONTS: LaoFontMeta[] = [
  {
    id: 'Noto Sans Lao',
    label: 'Noto Sans Lao (ທັນສະໄໝ)',
    description: 'ອ່ານງ່າຍ, ຄົມຊັດ, ເໝາະກັບປ້າຍລາຄາ ແລະ ໂປຣໂມຊັນ',
    recommendedLineHeight: 1.45,
    safePaddingEm: 0.24,
    weights: [400, 500, 600, 700, 800, 900],
  },
  {
    id: 'Noto Sans Lao Looped',
    label: 'Noto Sans Lao Looped (ມີຫົວ)',
    description: 'ຟອນມີຫົວອ່ານສະບາຍຕາ, ເໝາະກັບເນື້ອຫາຍາວ ແລະ ປະກາດ',
    recommendedLineHeight: 1.52,
    safePaddingEm: 0.26,
    weights: [400, 500, 600, 700, 800, 900],
  },
  {
    id: 'Noto Serif Lao',
    label: 'Noto Serif Lao (ຫຼູຫຼາ)',
    description: 'ສະໄຕລ໌ຄລາສສິກ, ເໝາະກັບແຟຊັ່ນ, ຄາເຟ່ ແລະ ຄວາມງາມ',
    recommendedLineHeight: 1.55,
    safePaddingEm: 0.26,
    weights: [400, 500, 600, 700, 800, 900],
  },
  {
    id: 'Phetsarath',
    label: 'Phetsarath OT (ມາດຕະຖານລາວ)',
    description: 'ຟອນທາງການລາວ, ເໝາະກັບປະກາດຮັບສະໝັກງານ ແລະ ຂ່າວສານ',
    recommendedLineHeight: 1.55,
    safePaddingEm: 0.28,
    weights: [400, 700],
  },
];

export function getLaoTypographyHealth(
  lineHeight: number,
  safeLaoBox: boolean,
  fontId?: LaoFontId,
  letterSpacing = 0,
): { ok: boolean; message: string } {
  if (!safeLaoBox) {
    return { ok: false, message: 'ປິດກອບກັນສະຫຼະຂາດຢູ່. ສະຫຼະເທິງອາດຖືກຕັດຂອບ' };
  }
  if (lineHeight < 1.28) {
    return { ok: false, message: 'ໄລຍະບັນທັດຕ່ຳກວ່າ 1.28. ໄມ້ເອກ ແລະ ໄມ້ໂທອາດຊ້ອນກັນ' };
  }
  if (letterSpacing !== 0) {
    return { ok: false, message: 'ຕັ້ງໄລຍະຕົວອັກສອນລາວເປັນ 0 ເພື່ອໃຫ້ສະຫຼະຢູ່ຖືກບ່ອນ' };
  }
  const recommendation = LAO_FONTS.find((font) => font.id === fontId)?.recommendedLineHeight;
  if (recommendation !== undefined && lineHeight < recommendation - 0.1) {
    return { ok: false, message: 'ໄລຍະບັນທັດທີ່ແນະນຳສຳລັບຟອນນີ້ແມ່ນ ' + recommendation };
  }
  return { ok: true, message: 'ຟອນລາວປົກກະຕິ ✓' };
}
