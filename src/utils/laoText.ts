import { stripLaoBreaks } from '../text/segmenter';

export { FACEBOOK_PRESETS } from '../domain/presets';
export { LAO_FONTS, getLaoTypographyHealth } from '../text/typographyHealth';

/** Legacy callers can display clean text while the stage uses explicit layout lines. */
export function formatLaoSafeWrap(text: string, enabled: boolean): string {
  return enabled ? stripLaoBreaks(text) : text;
}

export const QUICK_LAO_SNIPPETS: string[] = [
  '₭',
  'ກີບ',
  'ພ້ອມສົ່ງ',
  'ສົ່ງຟຣີ!',
  'ຫຼຸດສູງສຸດ',
  'ຊື້ 1 ແຖມ 1',
  'ທັກແຊັດສັ່ງຊື້',
  'ດ່ວນ! ຈຳນວນຈຳກັດ',
  'ໂທ/WA',
];

export const BRAND_BACKGROUNDS = [
  { name: 'ຂາວສະອາດ', value: '#FFFFFF', type: 'solid' as const },
  { name: 'ຄຣີມອົບອຸ່ນ', value: '#FFF8F0', type: 'solid' as const },
  { name: 'ດຳຫຼູຫຼາ', value: '#111827', type: 'solid' as const },
  {
    name: 'ແດງ-ສົ້ມ (ໂປຣແຮງ)',
    value: 'linear-gradient(135deg, #DC2626 0%, #EA580C 55%, #F59E0B 100%)',
    type: 'gradient' as const,
  },
  {
    name: 'ຂຽວມິ້ນສົດໃສ',
    value: 'linear-gradient(135deg, #059669 0%, #10B981 55%, #34D399 100%)',
    type: 'gradient' as const,
  },
  {
    name: 'ຟ້າທຸລະກິດ',
    value: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 60%, #2563EB 100%)',
    type: 'gradient' as const,
  },
  {
    name: 'ບົວອ່ອນ-ພີຊ',
    value: 'linear-gradient(135deg, #FFF1F2 0%, #FFE4E6 50%, #FFEDD5 100%)',
    type: 'gradient' as const,
  },
  {
    name: 'ຄາຣາເມລ-ຄຣີມ',
    value: 'linear-gradient(160deg, #FEF3C7 0%, #FDE68A 45%, #F59E0B 100%)',
    type: 'gradient' as const,
  },
];
