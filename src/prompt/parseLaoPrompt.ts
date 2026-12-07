import type { CanvasPresetId } from '../domain/poster';
import {
  UNSUPPORTED_SIZE_NOTE,
  type ParsedPrompt,
  type PromptArtworkKind,
  type PromptColorMood,
  type PromptIntent,
} from './types';

const MAX_PROMPT_LENGTH = 2000;
const MAX_CONTACT_ITEMS = 2;
const MASK_SEPARATOR = '\uE000';

const LAO_DIGITS = '໐໑໒໓໔໕໖໗໘໙';
const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
const LAO_LEADING_VOWEL = /^[ເແໂໃໄ]+$/;

// PR-1: Ratio patterns match ':' (and 'x'/'×' for vertical/pixel dimensions), NEVER '/' so dates like 4/5 or 9/16 are untouched.
const UNSUPPORTED_VERTICAL_PATTERN =
  /(?:^|[^\d:/])9 ?[:x×] ?16(?![\d:/])|1080 ?[x×] ?1920|\btiktok\b|\breels?\b|\bstor(?:y|ies)\b|ຕິກຕັອກ|ຕິ໊ກຕັອກ|ສະຕໍຣີ|ສຕໍຣີ/i;

const LANDSCAPE_PATTERN =
  /(?:^|[^\d:/])16 ?: ?9(?![\d:/])|1200 ?[x×] ?630|ແນວນອນ|\blandscape\b|\bbanner\b|ປົກ ?facebook/i;

const PORTRAIT_PATTERN =
  /(?:^|[^\d:/])4 ?: ?5(?![\d:/])|1080 ?[x×] ?1350|ແນວຕັ້ງ|\bportrait\b/i;

const SQUARE_PATTERN =
  /(?:^|[^\d:/])1 ?: ?1(?![\d:/])|1080 ?[x×] ?1080|ສີ່ຫຼ່ຽມ|ຈະຕຸລັດ|\bsquare\b/i;

const INTENT_PATTERNS: Record<PromptIntent, Array<{ pattern: RegExp; weight: number }>> = {
  hiring: [
    { pattern: /ຮັບສະໝັກ|ສະໝັກງານ|ຮັບພະນັກງານ/i, weight: 4 },
    { pattern: /ຕຳແໜ່ງ|ເງິນເດືອນ|ສະຫວັດດີການ|ເງື່ອນໄຂ/i, weight: 3 },
    { pattern: /ພະນັກງານ|\bhiring\b|\brecruit(?:ing|ment)?\b|\bvacancy\b|\bjob\b|\bsalary\b/i, weight: 2 },
    { pattern: /full-?time|part-?time|ປະຈຳສາຂາ|ສຳພາດ/i, weight: 1 },
  ],
  news: [
    { pattern: /ແຈ້ງຂ່າວ|ແຈ້ງການ|ປະກາດ/i, weight: 3 },
    { pattern: /ປິດຮ້ານ|ຢຸດຮ້ານ|ພັກຮ້ານ|ຍ້າຍຮ້ານ|ປ່ຽນເວລາ/i, weight: 4 },
    { pattern: /ເປີດໃຫ້ບໍລິການ|ເປີດບໍລິການ|ເປີດຮ້ານ|ວັນພັກ|\bnotice\b|\bannouncement\b|\bclosed\b|\bholiday\b/i, weight: 2 },
  ],
  promo: [
    { pattern: /flash ?sale/i, weight: 4 },
    { pattern: /ຫຼຸດ(?: ?ສູງສຸດ)? ?\d{1,3} ?%|ຊື້ ?\d+ ?ແຖມ ?\d+/i, weight: 3 },
    { pattern: /ໂປຣໂມຊັນ|ໂປຣແຮງ|ໂປຣພິເສດ|ຫຼຸດລາຄາ|ຫຼຸດແຮງ|ແຖມຟຣີ|\bsale\b|\bpromo\b|\bdiscount\b/i, weight: 2 },
    { pattern: /ຈຳນວນຈຳກັດ|ສະເພາະມື້ນີ້|ບໍ່ຄວນພາດ|ໂປຣ/i, weight: 1 },
  ],
  price: [
    { pattern: /ປ້າຍລາຄາ|ລາຄາພິເສດ|ລາຄາ/i, weight: 3 },
    { pattern: /ຊານົມ|ກາເຟ|ເມນູ|ສິນຄ້າ|ຂາຍດີ|ພ້ອມສົ່ງ|ຂາຍ/i, weight: 2 },
    { pattern: /₭|ກີບ|\bkip\b|ບາດ|฿/i, weight: 1 },
  ],
};

const MOOD_PATTERNS: Array<{ mood: PromptColorMood; pattern: RegExp; weight: number }> = [
  { mood: 'dark-gold', pattern: /ໂທນ(?:ສີ)?ດຳ|ສີດຳ|ດຳ-?ທອງ|ຫລູຫລາ|ຫຼູຫຼາ|ສີທອງ|\bluxury\b|\bgold\b|\bblack\b|\bdark\b|\bpremium\b|\bvip\b|ນ້ຳຫອມ|ໂມງ/i, weight: 4 },
  { mood: 'red-orange', pattern: /ໂທນ(?:ສີ)?ແດງ|ສີແດງ|ສີສົ້ມ|flash ?sale|ໂປຣແຮງ|ຫຼຸດແຮງ|\bred\b|\borange\b/i, weight: 4 },
  { mood: 'emerald', pattern: /ໂທນ(?:ສີ)?ຂຽວ|ສີຂຽວ|ອາຫານສົດ|ຜັກສົດ|ຜັກ|ໝາກໄມ້|ອໍແກນິກ|ສຸຂະພາບ|ສະຫຼັດ|ຊາຂຽວ|ມັດຊະ|\bmatcha\b|\borganic\b|\bfresh\b|\bgreen\b|\bemerald\b/i, weight: 4 },
  { mood: 'warm-caramel', pattern: /ຊານົມ|ກາເຟ|ຄາເຟ່|ຄາຣາເມລ|ເບເກີຣີ|ເຂົ້າໜົມ|ເຄັກ|ສີຄຣີມ|ສີນ້ຳຕານ|ອົບອຸ່ນ|\bcoffee\b|\btea\b|\bcafe\b|\bboba\b|\bcaramel\b|\bwarm\b/i, weight: 4 },
  { mood: 'navy-blue', pattern: /ໂທນ(?:ສີ)?ຟ້າ|ສີຟ້າ|ສີນ້ຳເງິນ|ທຸລະກິດ|ບໍລິສັດ|ຮັບສະໝັກ|ສະໝັກງານ|ແຈ້ງຂ່າວ|ແຈ້ງການ|ປະກາດ|\bnavy\b|\bblue\b|\bcorporate\b|\boffice\b/i, weight: 3 },
];

const DRINK_ARTWORK_PATTERN = /ຊານົມ|ກາເຟ|ຄາເຟ່|ນ້ຳດື່ມ|ຊາຂຽວ|ມັດຊະ|ນ້ຳປັ່ນ|ເຄື່ອງດື່ມ|ໄຂ່ມຸກ|\bdrink\b|\bcoffee\b|\btea\b|\bboba\b|\blatte\b|\bcafe\b/i;
const GADGET_ARTWORK_PATTERN = /ຫູຟັງ|ໂທລະສັບ|ມືຖື|ກະເປົາ|ລຳໂພງ|ຄອມ|ໂມງ|ອຸປະກອນ|ແກັດເຈັດ|\bgadget\b|\bheadphone\b|\bphone\b|\bbag\b|\btech\b/i;

const FILLER_PREFIX =
  /^(?:ຊ່ວຍ)?(?:ສ້າງ|ເຮັດ|ອອກແບບ|ຂໍ)? ?(?:ໂປສເຕີ|ປ້າຍໂຄສະນາ|ປ້າຍລາຄາ|ປ້າຍໂປຣໂມຊັນ|ປ້າຍໂປຣ|ປ້າຍປະກາດ|ປ້າຍ|poster|ad) ?(?:ສຳລັບ|ກ່ຽວກັບ|ຂາຍ|ຮ້ານ)? ?/i;

const META_STRIP_PATTERNS: RegExp[] = [
  /(?:^|[^\d:/])(?:1 ?: ?1|4 ?: ?5|16 ?: ?9|9 ?[:x×] ?16)(?![\d:/])/gi,
  /(?:1080 ?[x×] ?(?:1080|1350|1920)|1200 ?[x×] ?630)/gi,
  /\b(?:facebook|fb|tiktok|reels?|stories|story|square|portrait|landscape)\b/gi,
  /ຕິກຕັອກ|ຕິ໊ກຕັອກ|ສະຕໍຣີ|ສຕໍຣີ/gi,
  /ຂະໜາດ ?(?:ແນວຕັ້ງ|ແນວນອນ|ສີ່ຫຼ່ຽມ|ຈະຕຸລັດ)?/gi,
  /ໂທນ(?:ສີ)? ?(?:ແດງ-?ສົ້ມ|ແດງ|ສົ້ມ|ຄາຣາເມລ|ອົບອຸ່ນ|ຟ້າ|ນ້ຳເງິນ|ຂຽວ|ດຳ-?ທອງ|ດຳ|ທອງ|ຫລູຫລາ|ຫຼູຫຼາ)/gi,
];

const wordSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('lo', { granularity: 'word' })
    : undefined;

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('lo', { granularity: 'grapheme' })
    : undefined;

function segmentGraphemes(text: string): string[] {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (entry) => entry.segment);
  }
  return Array.from(text);
}

function segmentWords(text: string): string[] {
  if (wordSegmenter) {
    return Array.from(wordSegmenter.segment(text), (entry) => entry.segment);
  }
  return text.split(/(\s+)/).filter(Boolean);
}

function normalizeDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const laoIndex = LAO_DIGITS.indexOf(ch);
    if (laoIndex >= 0) {
      out += String(laoIndex);
      continue;
    }
    const thaiIndex = THAI_DIGITS.indexOf(ch);
    if (thaiIndex >= 0) {
      out += String(thaiIndex);
      continue;
    }
    out += ch;
  }
  return out;
}

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if ((code <= 0x1f && code !== 0x0a && code !== 0x09) || code === 0x7f || code === 0xe000) continue;
    out += input[i];
  }
  return out;
}

// PR-4: Strip control chars (U+0000-U+001F except \n, plus U+007F) and invisible format chars, and collapse horizontal spaces.
function sanitizeRaw(raw: string): string {
  const normalizedLines = raw.slice(0, MAX_PROMPT_LENGTH).replace(/\r\n?/g, '\n');
  const cleaned = stripControlChars(normalizedLines)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\t\u00A0]+/g, ' ')
    .replace(/ {2,}/g, ' ');
  return normalizeDigits(cleaned).trim();
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function formatMoneyAmount(rawNumber: string, rawUnit = ''): string | undefined {
  const compact = rawNumber.replace(/ /g, '');
  const normalizedUnit = rawUnit.trim().toLowerCase();

  let numeric: number;
  if (normalizedUnit === 'k') {
    const parsed = Number.parseFloat(compact.replace(/,/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
    numeric = parsed * 1000;
    return `${formatNumber(numeric)} ₭`;
  }
  if (rawUnit.includes('ລ້ານ')) {
    const parsed = Number.parseFloat(compact.replace(/,/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
    numeric = parsed * 1_000_000;
    return `${formatNumber(numeric)} ₭`;
  }

  const digitsOnly = compact.replace(/,/g, '');
  const parsed = Number.parseFloat(digitsOnly);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;

  if (normalizedUnit === '$' || normalizedUnit === 'usd') {
    return `$${Number.isInteger(parsed) ? formatNumber(parsed) : parsed}`;
  }
  if (rawUnit.includes('ບາດ') || normalizedUnit === '฿' || normalizedUnit === 'thb') {
    return `${formatNumber(parsed)} ບາດ`;
  }
  return `${formatNumber(parsed)} ₭`;
}

function maskRange(source: string, start: number, end: number): string {
  const len = Math.max(0, end - start);
  if (len === 0) return source;
  return source.slice(0, start) + MASK_SEPARATOR.repeat(len) + source.slice(end);
}

interface ExtractedContact {
  contact?: string;
  masked: string;
}

function maskRatiosAndTimes(text: string): string {
  return text
    .replace(/(?:1080 ?[x×] ?(?:1080|1350|1920)|1200 ?[x×] ?630)/gi, (m) => MASK_SEPARATOR.repeat(m.length))
    .replace(/(?:^|[^\d:/])(?:1 ?: ?1|4 ?: ?5|16 ?: ?9|9 ?[:x×] ?16)(?![\d:/])/gi, (m) => MASK_SEPARATOR.repeat(m.length))
    .replace(/\b\d{1,2}:\d{2}(?: ?[-–—] ?\d{1,2}:\d{2})?/g, (m) => MASK_SEPARATOR.repeat(m.length));
}

// PR-2: Linear-time contact extraction (no nested optional whitespace backtracking; bounded to max 2 contacts).
const PHONE_NUMBER_REGEX =
  /(?:^|[^\d])((?:\+?856[ -]?)?0?(?:20|30|21)[ -]?\d{2,4}[ -]?\d{3,4}(?:[ -]?\d{1,4})?)(?![\d:])/g;

const PHONE_LABEL_BEFORE_REGEX =
  /(?:ໂທ(?: ?\/ ?(?:wa|whatsapp|line))?|whatsapp|wa|tel|call)(?:: ?| )$/i;

const SOCIAL_HANDLE_REGEX =
  /\b(line|whatsapp|wa|fb|facebook|ig)(?:: ?| )(@[\w.-]{2,40}|[A-Za-z0-9\u0E80-\u0EFF][\w\u0E80-\u0EFF.-]{2,28})/gi;

function extractContact(text: string): ExtractedContact {
  let masked = text;
  const searchable = maskRatiosAndTimes(text);
  const parts: string[] = [];

  PHONE_NUMBER_REGEX.lastIndex = 0;
  let phoneAttempts = 0;
  let match: RegExpExecArray | null;
  while ((match = PHONE_NUMBER_REGEX.exec(searchable)) !== null) {
    phoneAttempts += 1;
    if (phoneAttempts > 12) break;
    const num = match[1];
    if (!num) continue;
    const digits = num.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 13) continue;

    const numStart = match.index + match[0].length - num.length;
    const numEnd = numStart + num.length;
    const lookbackStart = Math.max(0, numStart - 24);
    const prefixWindow = searchable.slice(lookbackStart, numStart);
    const labelMatch = PHONE_LABEL_BEFORE_REGEX.exec(prefixWindow);
    const maskStart = labelMatch ? numStart - labelMatch[0].length : numStart;
    const label = labelMatch && /wa|whatsapp/i.test(labelMatch[0]) ? 'ໂທ/WA' : 'ໂທ';
    const formattedPhone = num.trim();
    const entry = `${label}: ${formattedPhone}`;

    if (!parts.some((existing) => existing.includes(formattedPhone))) {
      parts.push(entry);
    }
    masked = maskRange(masked, maskStart, numEnd);
    if (parts.length >= MAX_CONTACT_ITEMS) break;
  }

  if (parts.length < MAX_CONTACT_ITEMS) {
    SOCIAL_HANDLE_REGEX.lastIndex = 0;
    let socialAttempts = 0;
    while ((match = SOCIAL_HANDLE_REGEX.exec(masked)) !== null) {
      socialAttempts += 1;
      if (socialAttempts > 12) break;
      const full = match[0].trim();
      const handle = match[2]?.trim();
      if (!handle || /^\d+$/.test(handle)) continue;
      if (!parts.some((existing) => existing.toLowerCase().includes(handle.toLowerCase()))) {
        parts.push(full);
      }
      masked = maskRange(masked, match.index, match.index + match[0].length);
      if (parts.length >= MAX_CONTACT_ITEMS) break;
    }
  }

  return {
    contact: parts.length ? `📞 ${parts.slice(0, MAX_CONTACT_ITEMS).join(' · ')}` : undefined,
    masked,
  };
}

interface ExtractedPrices {
  price?: string;
  oldPrice?: string;
  masked: string;
}

function extractPrices(text: string): ExtractedPrices {
  let masked = text;
  let oldPrice: string | undefined;
  let price: string | undefined;

  const sep = '(?:: ?| ?)';
  const amountAtom = '(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?) ?(k|K|ລ້ານ|₭|ກີບ|kip|ບາດ|฿|\\$)?';

  // 1. Salary or price range (e.g. ເງິນເດືອນ 3,500,000 - 5,000,000 ₭)
  const rangeRegex = new RegExp(
    `(?:(?:ເງິນເດືອນ|ລາຄາ|salary)${sep})?(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?) ?(k|K|ລ້ານ)? ?(?:-|–|—|ຫາ|to) ?(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?) ?(k|K|ລ້ານ)? ?(₭|ກີບ|kip|ບາດ|฿|\\$)`,
    'i',
  );
  const rangeMatch = rangeRegex.exec(masked);
  if (rangeMatch) {
    const lowUnit = rangeMatch[2] || rangeMatch[4] || rangeMatch[5] || '';
    const highUnit = rangeMatch[4] || rangeMatch[5] || '';
    const low = formatMoneyAmount(rangeMatch[1], lowUnit);
    const high = formatMoneyAmount(rangeMatch[3], highUnit);
    if (low && high) {
      const lowClean = low.replace(/ ?(?:₭|ບາດ)$/, '');
      price = `${lowClean} - ${high}`;
      masked = maskRange(masked, rangeMatch.index, rangeMatch.index + rangeMatch[0].length);
    }
  }

  // 2. Old price -> new price pair (e.g. ຈາກ 180,000 ₭ ເຫຼືອ 89,000 ₭)
  const pairRegex = new RegExp(
    `(?:ຈາກ(?:ລາຄາ)?|ປົກກະຕິ|ລາຄາເດີມ|ເດີມ|was|from)${sep}${amountAtom}(?: ?(?:ຫຼຸດ)?(?:ເຫຼືອ(?:ພຽງ)?|ພິເສດ(?:ພຽງ)?|->|→|=>) ?${amountAtom})?`,
    'i',
  );
  const pairMatch = pairRegex.exec(masked);
  if (pairMatch) {
    const first = formatMoneyAmount(pairMatch[1], pairMatch[2] || pairMatch[4] || '');
    if (first) {
      oldPrice = first;
      if (pairMatch[3]) {
        const second = formatMoneyAmount(pairMatch[3], pairMatch[4] || pairMatch[2] || '');
        if (second) price = second;
      }
      masked = maskRange(masked, pairMatch.index, pairMatch.index + pairMatch[0].length);
    }
  }

  // 3. Explicit new/discounted/salary price
  if (!price) {
    const labeledPriceRegex = new RegExp(
      `(?:ຫຼຸດເຫຼືອ|ເຫຼືອ(?:ພຽງ)?|ລາຄາ(?:ພິເສດ)?|ເງິນເດືອນ|ພຽງ|ຂາຍ(?:ພຽງ)?|salary|price)${sep}${amountAtom}`,
      'i',
    );
    const labeled = labeledPriceRegex.exec(masked);
    if (labeled) {
      const amount = formatMoneyAmount(labeled[1], labeled[2] || '');
      if (amount) {
        price = amount;
        masked = maskRange(masked, labeled.index, labeled.index + labeled[0].length);
      }
    }
  }

  // 4. Standalone money with explicit currency unit
  if (!price) {
    const currencyRegex =
      /(?:\$ ?(\d+(?:\.\d{1,2})?))|(?:(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(₭|ກີບ|kip|ບາດ|฿|ລ້ານ ?(?:ກີບ|₭)?))|(?:(?:^|[ \n\uE000])(\d{2,3}) ?(k|K)(?=[ \n\uE000,·|]|$))/i;
    const standalone = currencyRegex.exec(masked);
    if (standalone) {
      let amount: string | undefined;
      if (standalone[1]) amount = formatMoneyAmount(standalone[1], '$');
      else if (standalone[2]) amount = formatMoneyAmount(standalone[2], standalone[3] || '');
      else if (standalone[4]) amount = formatMoneyAmount(standalone[4], standalone[5] || 'k');
      if (amount) {
        price = amount;
        masked = maskRange(masked, standalone.index, standalone.index + standalone[0].length);
      }
    }
  }

  return { price, oldPrice, masked };
}

interface ExtractedBadges {
  badges: string[];
  masked: string;
}

function extractBadges(text: string): ExtractedBadges {
  let masked = text;
  const badges: string[] = [];

  const rules: Array<{ pattern: RegExp; format: (match: RegExpExecArray) => string }> = [
    { pattern: /flash ?sale/i, format: () => '⚡ FLASH SALE' },
    { pattern: /ຫຼຸດ(?: ?ສູງສຸດ)? ?(\d{1,3}) ?%/i, format: (m) => m[0].replace(/ +/g, ' ').trim() },
    { pattern: /ຊື້ ?(\d+) ?ແຖມ ?(\d+)/i, format: (m) => `ຊື້ ${m[1]} ແຖມ ${m[2]}` },
    { pattern: /ສົ່ງຟຣີ(?:ທົ່ວປະເທດ|ທົ່ວນະຄອນຫຼວງ|ນະຄອນຫຼວງ)?/i, format: (m) => m[0].trim() },
    { pattern: /ແຖມຟຣີ/i, format: () => 'ແຖມຟຣີ' },
    { pattern: /ຂາຍດີ|best ?seller/i, format: () => 'ຂາຍດີ' },
    { pattern: /ເມນູໃໝ່/i, format: () => 'ເມນູໃໝ່' },
    { pattern: /ສິນຄ້າໃໝ່/i, format: () => 'ສິນຄ້າໃໝ່' },
    { pattern: /ພ້ອມສົ່ງ/i, format: () => 'ພ້ອມສົ່ງ' },
    { pattern: /ຮັບດ່ວນ!?|ດ່ວນ!?|\burgent\b/i, format: () => 'ດ່ວນ!' },
    { pattern: /ຈຳນວນຈຳກັດ|ສະເພາະມື້ນີ້/i, format: (m) => m[0].trim() },
    { pattern: /ຮັບໂອນ ?BCEL ?One|BCEL ?One/i, format: () => 'ຮັບໂອນ BCEL One' },
  ];

  for (const rule of rules) {
    const match = rule.pattern.exec(masked);
    if (!match) continue;
    const label = rule.format(match);
    if (!badges.includes(label) && badges.length < 3) {
      badges.push(label);
    }
    masked = maskRange(masked, match.index, match.index + match[0].length);
  }

  return { badges, masked };
}

export function detectPromptPreset(
  raw: string,
  fallbackPresetId: CanvasPresetId = 'fb-square',
): {
  presetId: CanvasPresetId;
  presetSource: 'prompt' | 'fallback';
  unsupportedSizeNote?: string;
} {
  const text = sanitizeRaw(raw);
  const unsupportedSizeNote = UNSUPPORTED_VERTICAL_PATTERN.test(text) ? UNSUPPORTED_SIZE_NOTE : undefined;
  if (LANDSCAPE_PATTERN.test(text)) {
    return { presetId: 'fb-landscape', presetSource: 'prompt', unsupportedSizeNote };
  }
  if (PORTRAIT_PATTERN.test(text)) {
    return { presetId: 'fb-portrait', presetSource: 'prompt', unsupportedSizeNote };
  }
  if (SQUARE_PATTERN.test(text)) {
    return { presetId: 'fb-square', presetSource: 'prompt', unsupportedSizeNote };
  }
  return { presetId: fallbackPresetId, presetSource: 'fallback', unsupportedSizeNote };
}

function detectIntent(text: string, hasOldPrice: boolean, badges: readonly string[]): PromptIntent {
  const scores: Record<PromptIntent, number> = { price: 0, promo: 0, hiring: 0, news: 0 };
  for (const intent of ['hiring', 'news', 'promo', 'price'] as const) {
    for (const { pattern, weight } of INTENT_PATTERNS[intent]) {
      if (pattern.test(text)) scores[intent] += weight;
    }
  }
  if (hasOldPrice) scores.promo += 3;
  if (badges.some((badge) => /FLASH SALE|ຫຼຸດ|ແຖມ/i.test(badge))) scores.promo += 2;

  if (scores.hiring >= 3 || (scores.hiring > 0 && scores.hiring >= scores.promo && scores.hiring >= scores.news)) {
    return 'hiring';
  }
  if (scores.news >= 3 && scores.promo < 3) {
    return 'news';
  }
  if (scores.promo >= 2 && scores.promo >= scores.news && (hasOldPrice || scores.promo >= scores.price)) {
    return 'promo';
  }
  if (scores.news > scores.price && scores.news > 0) {
    return 'news';
  }
  return 'price';
}

function detectColorMood(text: string, intent: PromptIntent): PromptColorMood {
  let bestMood: PromptColorMood | undefined;
  let bestScore = 0;

  for (const { mood, pattern, weight } of MOOD_PATTERNS) {
    if (pattern.test(text) && weight > bestScore) {
      bestScore = weight;
      bestMood = mood;
    }
  }
  if (bestMood) return bestMood;

  switch (intent) {
    case 'promo':
      return 'red-orange';
    case 'hiring':
    case 'news':
      return 'navy-blue';
    default:
      return 'warm-caramel';
  }
}

function detectArtwork(text: string, intent: PromptIntent): PromptArtworkKind {
  if (intent === 'hiring' || intent === 'news') return 'none';
  if (DRINK_ARTWORK_PATTERN.test(text)) return 'drink';
  if (GADGET_ARTWORK_PATTERN.test(text)) return 'gadget';
  return 'product';
}

function defaultBadgeForIntent(intent: PromptIntent): string {
  switch (intent) {
    case 'promo':
      return '🔥 ໂປຣໂມຊັນພິເສດ';
    case 'hiring':
      return '💼 ຮັບສະໝັກພະນັກງານ';
    case 'news':
      return '📢 ປະກາດແຈ້ງຂ່າວ';
    default:
      return '✨ ແນະນຳປະຈຳຮ້ານ';
  }
}

function defaultHeadlineForIntent(intent: PromptIntent): string {
  switch (intent) {
    case 'promo':
      return 'ໂປຣໂມຊັນຫຼຸດລາຄາພິເສດ';
    case 'hiring':
      return 'ຮັບສະໝັກພະນັກງານດ່ວນ';
    case 'news':
      return 'ປະກາດແຈ້ງການຈາກທາງຮ້ານ';
    default:
      return 'ສິນຄ້າຄຸນນະພາບດີ ພ້ອມສົ່ງ';
  }
}

function defaultDetailsForIntent(intent: PromptIntent, badges: readonly string[]): string {
  if (badges.length > 1) {
    return badges.slice(1).join(' · ') + ' · ສອບຖາມເພີ່ມເຕີມໄດ້ທັນທີ';
  }
  switch (intent) {
    case 'promo':
      return 'ສັ່ງຊື້ໄດ້ທັນທີ · ຈຳນວນຈຳກັດ ບໍ່ຄວນພາດ';
    case 'hiring':
      return 'ຍິນດີຕ້ອນຮັບຜູ້ທີ່ມັກຮັກໃນງານບໍລິການ · ສະໝັກໄດ້ທັນທີ';
    case 'news':
      return 'ຂອບໃຈລູກຄ້າທຸກທ່ານທີ່ໃຫ້ການສະໜັບສະໜູນສະເໝີມາ';
    default:
      return 'ຄຸນນະພາບດີ ລາຄາເປັນກັນເອງ · ທັກແຊັດສັ່ງຊື້ໄດ້ທັນທີ';
  }
}

function stripEdgePunctuation(value: string): string {
  return value
    .replace(/^[\s,·|—–/:;-]+|[\s,·|—–/:;-]+$/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

// PR-3: Grapheme & Lao-word boundary safe splitter; never tears emoji surrogates, combining marks, or leaves dangling [ເແໂໃໄ].
export function splitAtSafeBoundary(value: string, maxLength: number): { head: string; tail: string } {
  const normalized = stripEdgePunctuation(value);
  if (normalized.length <= maxLength) {
    return { head: normalized, tail: '' };
  }

  const graphemes = segmentGraphemes(normalized);

  // First try splitting at a Lao/word boundary within the length budget
  const words = segmentWords(normalized);
  let headUnits: string[] = [];
  let headLength = 0;
  let wordIndex = 0;

  for (; wordIndex < words.length; wordIndex++) {
    const word = words[wordIndex];
    if (headLength + word.length > maxLength) break;
    headUnits.push(...segmentGraphemes(word));
    headLength += word.length;
  }

  let tailUnits: string[];
  if (headLength >= Math.max(4, Math.floor(maxLength * 0.45))) {
    tailUnits = segmentGraphemes(words.slice(wordIndex).join(''));
  } else {
    headUnits = [];
    headLength = 0;
    let gIndex = 0;
    for (; gIndex < graphemes.length; gIndex++) {
      const cluster = graphemes[gIndex];
      if (headLength + cluster.length > maxLength && headUnits.length > 0) break;
      headUnits.push(cluster);
      headLength += cluster.length;
    }
    tailUnits = graphemes.slice(gIndex);
  }

  // Trim trailing whitespace from headUnits and prevent dangling Lao leading vowels [ເແໂໃໄ]
  while (headUnits.length > 0 && /^\s+$/.test(headUnits[headUnits.length - 1])) {
    headUnits.pop();
  }
  while (headUnits.length > 1 && LAO_LEADING_VOWEL.test(headUnits[headUnits.length - 1])) {
    const popped = headUnits.pop()!;
    tailUnits.unshift(popped);
  }
  // If every character in head was a leading vowel (degenerate input like 'ເ'.repeat(100)), drop trailing lone vowel if needed
  while (headUnits.length > 0 && /^\s+$/.test(headUnits[headUnits.length - 1])) {
    headUnits.pop();
  }

  return {
    head: stripEdgePunctuation(headUnits.join('')),
    tail: stripEdgePunctuation(tailUnits.join('')),
  };
}

export function trimClean(value: string, maxGraphemes: number): string {
  return splitAtSafeBoundary(value, maxGraphemes).head;
}

function extractHeadlineAndDetails(
  remainingMasked: string,
  intent: PromptIntent,
  badges: readonly string[],
): { headline: string; details: string } {
  let cleaned = remainingMasked;
  for (const pattern of META_STRIP_PATTERNS) {
    cleaned = cleaned.replace(pattern, MASK_SEPARATOR);
  }

  // Split on explicit delimiters (newlines, pipes, bullets, commas, or masked metadata gaps)
  const rawSegments = cleaned
    .split(/\n+|\uE000+|\s*[|·•,]\s*/)
    .map((segment) => segment.replace(/ {2,}/g, ' ').trim())
    .filter((segment) => segment.length > 1);

  const normalizedSegments = rawSegments
    .map((segment, index) => (index === 0 ? segment.replace(FILLER_PREFIX, '').trim() : segment))
    .map((segment) =>
      segment
        .replace(/^(?:ປະກາດແຈ້ງຂ່າວ|ແຈ້ງຂ່າວ|ແຈ້ງການ|ປະກາດ) /i, (prefix) =>
          intent === 'news' && rawSegments.length > 1 ? '' : prefix,
        )
        .trim(),
    )
    .filter((segment) => segment.length > 1);

  if (normalizedSegments.length === 0) {
    return {
      headline: defaultHeadlineForIntent(intent),
      details: defaultDetailsForIntent(intent, badges),
    };
  }

  let headline = normalizedSegments[0];
  const detailParts = normalizedSegments.slice(1);

  // If the first segment exceeds headline budget (including space-less Lao text), split safely and carry overflow to details
  const headLimit = detailParts.length === 0 ? 44 : 54;
  const split = splitAtSafeBoundary(headline, headLimit);
  headline = split.head;
  if (split.tail) {
    detailParts.unshift(split.tail);
  }

  const finalHeadline = trimClean(headline, 54) || defaultHeadlineForIntent(intent);
  const finalDetails =
    detailParts.length > 0
      ? trimClean(detailParts.join(' · '), 150) || defaultDetailsForIntent(intent, badges)
      : defaultDetailsForIntent(intent, badges);

  return { headline: finalHeadline, details: finalDetails };
}

export function parseLaoPrompt(raw: string, fallbackPresetId: CanvasPresetId = 'fb-square'): ParsedPrompt {
  const sanitized = sanitizeRaw(raw);
  const { presetId, presetSource, unsupportedSizeNote } = detectPromptPreset(sanitized, fallbackPresetId);

  const contactResult = extractContact(sanitized);
  const priceResult = extractPrices(contactResult.masked);
  const badgeResult = extractBadges(priceResult.masked);

  const intent = detectIntent(sanitized, Boolean(priceResult.oldPrice), badgeResult.badges);
  const badges = badgeResult.badges.length > 0 ? badgeResult.badges : [defaultBadgeForIntent(intent)];
  const colorMood = detectColorMood(sanitized, intent);
  const artwork = detectArtwork(sanitized, intent);
  const { headline, details } = extractHeadlineAndDetails(badgeResult.masked, intent, badges);

  return {
    raw: sanitized,
    intent,
    headline,
    details,
    price: priceResult.price,
    oldPrice: priceResult.oldPrice,
    badges,
    contact: contactResult.contact,
    colorMood,
    artwork,
    presetId,
    presetSource,
    unsupportedSizeNote,
  };
}
