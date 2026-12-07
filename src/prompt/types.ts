import type { BrandKit } from '../domain/brand';
import type { CanvasPresetId } from '../domain/poster';

export type PromptIntent = 'price' | 'promo' | 'hiring' | 'news';

export type PromptColorMood =
  | 'warm-caramel'
  | 'red-orange'
  | 'navy-blue'
  | 'emerald'
  | 'dark-gold';

export type PromptArtworkKind = 'drink' | 'product' | 'gadget' | 'none';

export interface ParsedPrompt {
  raw: string;
  intent: PromptIntent;
  headline: string;
  details: string;
  price?: string;
  oldPrice?: string;
  badges: string[];
  contact?: string;
  colorMood: PromptColorMood;
  artwork: PromptArtworkKind;
  presetId: CanvasPresetId;
  presetSource: 'prompt' | 'fallback';
  unsupportedSizeNote?: string;
}

export interface ComposePromptOptions {
  presetId?: CanvasPresetId;
  useBrandKit?: boolean;
  brandKit?: BrandKit;
}

export interface PromptSample {
  id: string;
  label: string;
  intent: PromptIntent;
  presetId: CanvasPresetId;
  prompt: string;
}

export const UNSUPPORTED_SIZE_NOTE = 'ຮອງຮັບສະເພາະຂະໜາດ Facebook (1:1, 4:5, 16:9)';

export const INTENT_LABELS: Record<PromptIntent, string> = {
  price: 'ປ້າຍລາຄາ',
  promo: 'ໂປຣໂມຊັນ',
  hiring: 'ຮັບສະໝັກງານ',
  news: 'ແຈ້ງຂ່າວ',
};

export const MOOD_LABELS: Record<PromptColorMood, string> = {
  'warm-caramel': 'ຄາຣາເມລອົບອຸ່ນ',
  'red-orange': 'ແດງ-ສົ້ມ (ໂປຣແຮງ)',
  'navy-blue': 'ຟ້າ-ນ້ຳເງິນທຸລະກິດ',
  emerald: 'ຂຽວສົດໃສ',
  'dark-gold': 'ດຳ-ທອງຫຼູຫຼາ',
};

export const PROMPT_SAMPLES: PromptSample[] = [
  {
    id: 'sample-bubble-tea',
    label: 'ປ້າຍລາຄາຊານົມ',
    intent: 'price',
    presetId: 'fb-square',
    prompt: 'ປ້າຍລາຄາ ຊານົມໄຂ່ມຸກບຣາວຊູກ້າ 25,000 ₭ ຫອມຊາແທ້ ໄຂ່ມຸກນຸ້ມໜຶບ ຂາຍດີ ສົ່ງຟຣີ ໂທ 020 5555 8899',
  },
  {
    id: 'sample-flash-sale',
    label: 'Flash Sale',
    intent: 'promo',
    presetId: 'fb-square',
    prompt: 'Flash Sale ກະເປົາແຟຊັ່ນ ຫຼຸດ 50% ຈາກ 180,000 ₭ ເຫຼືອ 89,000 ₭ ຊື້ 2 ແຖມ 1 ດ່ວນ! ສົ່ງຟຣີທົ່ວປະເທດ ໂທ 020 9988 7766',
  },
  {
    id: 'sample-hiring',
    label: 'ຮັບສະໝັກງານ',
    intent: 'hiring',
    presetId: 'fb-portrait',
    prompt: 'ຮັບສະໝັກພະນັກງານຂາຍໜ້າຮ້ານ 2 ຕຳແໜ່ງ ເງິນເດືອນ 3,500,000 ₭ ປະຈຳສາຂາວຽງຈັນ ດ່ວນ! ໂທ/WA 020 7766 5544 4:5',
  },
  {
    id: 'sample-notice',
    label: 'ແຈ້ງຂ່າວ / ປິດຮ້ານ',
    intent: 'news',
    presetId: 'fb-landscape',
    prompt: 'ປະກາດແຈ້ງຂ່າວ ປິດຮ້ານຊົ່ວຄາວ ວັນທີ 14-16 ເມສາ ເປີດບໍລິການປົກກະຕິ ວັນທີ 17 ເມສາ ໂທ 020 5555 9999 16:9',
  },
];
