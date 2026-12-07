import type { BrandKit } from '../domain/brand';
import type {
  CanvasPreset,
  ImageElement,
  LaoFontId,
  PosterBackground,
  PosterElement,
  ShapeElement,
  TextElement,
} from '../domain/poster';
import { getPreset } from '../domain/presets';
import type { Scene } from '../domain/scene';
import { findBuiltinImage } from '../domain/schemas';
import { PLACEHOLDER_DRINK_SVG, PLACEHOLDER_GADGET_SVG, PLACEHOLDER_PRODUCT_SVG } from '../utils/defaultImages';
import { LAO_FONTS } from '../text/typographyHealth';
import { isSafeColor, readAssetId } from '../utils/imageValidation';
import { trimClean } from './parseLaoPrompt';
import type { ComposePromptOptions, ParsedPrompt, PromptArtworkKind, PromptColorMood } from './types';

interface MoodPalette {
  background: PosterBackground;
  cardFill: string;
  cardStroke: string;
  cardBorderWidth: number;
  titleColor: string;
  detailsColor: string;
  badgeBg: string;
  badgeText: string;
  priceBoxFill: string;
  priceLabelColor: string;
  priceTextColor: string;
  oldPriceColor: string;
  secondaryBg: string;
  secondaryText: string;
  contactBg: string;
  contactText: string;
  imageBorder: string;
  dividerFill: string;
  headlineFont: LaoFontId;
  bodyFont: LaoFontId;
}

const PALETTES: Record<PromptColorMood, MoodPalette> = {
  'warm-caramel': {
    background: { type: 'solid', value: '#FFF8F0' },
    cardFill: '#FFFFFF',
    cardStroke: '#FDE68A',
    cardBorderWidth: 4,
    titleColor: '#451A03',
    detailsColor: '#78350F',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
    priceBoxFill: '#D97706',
    priceLabelColor: '#FEF3C7',
    priceTextColor: '#FFFFFF',
    oldPriceColor: '#FDE68A',
    secondaryBg: '#FEF3C7',
    secondaryText: '#92400E',
    contactBg: '#451A03',
    contactText: '#FEF3C7',
    imageBorder: '#FDE68A',
    dividerFill: '#D97706',
    headlineFont: 'Noto Sans Lao',
    bodyFont: 'Noto Sans Lao Looped',
  },
  'red-orange': {
    background: { type: 'gradient', value: 'linear-gradient(135deg, #B91C1C 0%, #EA580C 55%, #F59E0B 100%)' },
    cardFill: 'rgba(15, 23, 42, 0.24)',
    cardStroke: 'rgba(255, 255, 255, 0.28)',
    cardBorderWidth: 3,
    titleColor: '#FFFFFF',
    detailsColor: '#FEF3C7',
    badgeBg: '#FDE047',
    badgeText: '#7F1D1D',
    priceBoxFill: '#FFFFFF',
    priceLabelColor: '#9A3412',
    priceTextColor: '#DC2626',
    oldPriceColor: '#6B7280',
    secondaryBg: '#7F1D1D',
    secondaryText: '#FEF08A',
    contactBg: '#111827',
    contactText: '#FFFFFF',
    imageBorder: '#FDE047',
    dividerFill: '#FDE047',
    headlineFont: 'Noto Sans Lao',
    bodyFont: 'Noto Sans Lao Looped',
  },
  'navy-blue': {
    background: { type: 'gradient', value: 'linear-gradient(145deg, #0F172A 0%, #1E3A8A 60%, #1D4ED8 100%)' },
    cardFill: 'rgba(255, 255, 255, 0.08)',
    cardStroke: 'rgba(147, 197, 253, 0.35)',
    cardBorderWidth: 3,
    titleColor: '#FFFFFF',
    detailsColor: '#E2E8F0',
    badgeBg: '#FBBF24',
    badgeText: '#0F172A',
    priceBoxFill: '#0EA5E9',
    priceLabelColor: '#E0F2FE',
    priceTextColor: '#FFFFFF',
    oldPriceColor: '#BAE6FD',
    secondaryBg: 'rgba(255, 255, 255, 0.16)',
    secondaryText: '#F8FAFC',
    contactBg: '#F8FAFC',
    contactText: '#0F172A',
    imageBorder: '#93C5FD',
    dividerFill: '#38BDF8',
    headlineFont: 'Noto Sans Lao',
    bodyFont: 'Noto Sans Lao Looped',
  },
  emerald: {
    background: { type: 'solid', value: '#ECFDF5' },
    cardFill: '#FFFFFF',
    cardStroke: '#A7F3D0',
    cardBorderWidth: 4,
    titleColor: '#064E3B',
    detailsColor: '#065F46',
    badgeBg: '#D1FAE5',
    badgeText: '#065F46',
    priceBoxFill: '#059669',
    priceLabelColor: '#D1FAE5',
    priceTextColor: '#FFFFFF',
    oldPriceColor: '#A7F3D0',
    secondaryBg: '#FEF3C7',
    secondaryText: '#92400E',
    contactBg: '#064E3B',
    contactText: '#ECFDF5',
    imageBorder: '#6EE7B7',
    dividerFill: '#10B981',
    headlineFont: 'Noto Sans Lao',
    bodyFont: 'Noto Sans Lao Looped',
  },
  'dark-gold': {
    background: { type: 'gradient', value: 'linear-gradient(145deg, #09090B 0%, #18181B 55%, #27272A 100%)' },
    cardFill: 'rgba(255, 255, 255, 0.04)',
    cardStroke: '#D4AF37',
    cardBorderWidth: 3,
    titleColor: '#FEF3C7',
    detailsColor: '#E4E4E7',
    badgeBg: '#D4AF37',
    badgeText: '#09090B',
    priceBoxFill: '#D4AF37',
    priceLabelColor: '#27272A',
    priceTextColor: '#09090B',
    oldPriceColor: '#3F3F46',
    secondaryBg: 'rgba(212, 175, 55, 0.18)',
    secondaryText: '#FDE68A',
    contactBg: '#1F2937',
    contactText: '#FDE68A',
    imageBorder: '#D4AF37',
    dividerFill: '#D4AF37',
    headlineFont: 'Noto Serif Lao',
    bodyFont: 'Noto Sans Lao Looped',
  },
};

function parseHexLuminance(hex: string): number | undefined {
  const clean = hex.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(clean);
  if (!match) return undefined;
  const raw = match[1];
  const expanded = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const r = Number.parseInt(expanded.slice(0, 2), 16) / 255;
  const g = Number.parseInt(expanded.slice(2, 4), 16) / 255;
  const b = Number.parseInt(expanded.slice(4, 6), 16) / 255;
  const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function readableOn(background: string): string {
  const lum = parseHexLuminance(background);
  if (lum === undefined) return '#FFFFFF';
  return lum > 0.42 ? '#111827' : '#FFFFFF';
}

function applyBrandPalette(base: MoodPalette, kit?: BrandKit): MoodPalette {
  if (!kit) return base;
  const primary = kit.primary && isSafeColor(kit.primary) ? kit.primary : undefined;
  const accent = kit.accent && isSafeColor(kit.accent) ? kit.accent : undefined;
  if (!primary && !accent) return base;

  const priceBoxFill = primary ?? base.priceBoxFill;
  const priceTextColor = readableOn(priceBoxFill);
  const badgeBg = accent ?? base.badgeBg;
  const badgeText = readableOn(badgeBg);
  const contactBg = primary ?? base.contactBg;
  const contactText = readableOn(contactBg);

  return {
    ...base,
    badgeBg,
    badgeText,
    priceBoxFill,
    priceTextColor,
    priceLabelColor: priceTextColor === '#FFFFFF' ? '#F3F4F6' : '#374151',
    oldPriceColor: priceTextColor === '#FFFFFF' ? '#E5E7EB' : '#4B5563',
    contactBg,
    contactText,
    dividerFill: accent ?? base.dividerFill,
  };
}

function artworkPlaceholder(kind: PromptArtworkKind): string | undefined {
  switch (kind) {
    case 'drink':
      return PLACEHOLDER_DRINK_SVG;
    case 'gadget':
      return PLACEHOLDER_GADGET_SVG;
    case 'product':
      return PLACEHOLDER_PRODUCT_SVG;
    default:
      return undefined;
  }
}

function buildBrandContact(kit?: BrandKit): string | undefined {
  if (!kit) return undefined;
  const items = [
    kit.phone.trim() && `ໂທ ${kit.phone.trim()}`,
    kit.whatsapp.trim() && `WA ${kit.whatsapp.trim()}`,
    kit.facebook.trim() && `FB: ${kit.facebook.trim()}`,
  ].filter(Boolean);
  return items.length ? `📞 ${items.join(' · ')}` : undefined;
}

function validLogoSource(logo: string | undefined): string | undefined {
  if (!logo) return undefined;
  if (readAssetId(logo) || findBuiltinImage(logo)) return logo;
  return undefined;
}

function minHealthyLineHeight(fontFamily: LaoFontId): number {
  const recommended = LAO_FONTS.find((font) => font.id === fontFamily)?.recommendedLineHeight ?? 1.45;
  return Math.max(1.28, Number((recommended - 0.08).toFixed(2)));
}

function textEl(
  params: Omit<TextElement, 'type' | 'letterSpacing' | 'autoWrapLao' | 'safeLaoBox'> & {
    lineHeight: number;
  },
): TextElement {
  return {
    ...params,
    type: 'text',
    letterSpacing: 0,
    lineHeight: Math.max(minHealthyLineHeight(params.fontFamily), params.lineHeight),
    autoWrapLao: true,
    safeLaoBox: true,
  };
}

function shapeEl(params: Omit<ShapeElement, 'type'>): ShapeElement {
  return { ...params, type: 'shape' };
}

function imageEl(params: Omit<ImageElement, 'type'>): ImageElement {
  return { ...params, type: 'image' };
}

function clampToSafeZone(element: PosterElement, preset: CanvasPreset): PosterElement {
  const safeLeft = Math.ceil(preset.width * 0.05);
  const safeTop = Math.ceil(preset.height * 0.05);
  const safeRight = Math.floor(preset.width * 0.95);
  const safeBottom = Math.floor(preset.height * 0.95);
  const maxWidth = safeRight - safeLeft;
  const maxHeight = safeBottom - safeTop;

  const width = Math.max(1, Math.min(Math.round(element.width), maxWidth));
  const height = Math.max(1, Math.min(Math.round(element.height), maxHeight));
  const x = Math.max(safeLeft, Math.min(Math.round(element.x), safeRight - width));
  const y = Math.max(safeTop, Math.min(Math.round(element.y), safeBottom - height));

  if (element.type === 'text') {
    return {
      ...element,
      x,
      y,
      width,
      height,
      letterSpacing: 0,
      lineHeight: Math.max(minHealthyLineHeight(element.fontFamily), element.lineHeight),
      safeLaoBox: true,
      autoWrapLao: true,
    };
  }
  return { ...element, x, y, width, height };
}

function priceLabelFor(parsed: ParsedPrompt): string {
  if (parsed.intent === 'hiring') return 'ເງິນເດືອນ';
  if (parsed.oldPrice) return 'ລາຄາໂປຣພິເສດ';
  return 'ລາຄາພິເສດພຽງ';
}

function fitFontSize(text: string, maxFontSize: number, minFontSize: number, thresholdChars: number): number {
  if (text.length <= thresholdChars) return maxFontSize;
  const ratio = thresholdChars / text.length;
  return Math.max(minFontSize, Math.round(maxFontSize * Math.sqrt(ratio)));
}

function addHeaderBrand(
  elements: PosterElement[],
  kit: BrandKit | undefined,
  rightEdge: number,
  topY: number,
  rowHeight: number,
  textColor: string,
  bodyFont: LaoFontId,
) {
  if (!kit) return;
  const logoSrc = validLogoSource(kit.logo);
  const shopName = trimClean(kit.shopName.trim(), 36);
  if (!logoSrc && !shopName) return;

  const logoSize = Math.min(rowHeight, 64);
  if (logoSrc) {
    elements.push(
      imageEl({
        id: 'brand-logo',
        name: 'ໂລໂກ້ຮ້ານ',
        src: logoSrc,
        x: rightEdge - logoSize,
        y: topY,
        width: logoSize,
        height: logoSize,
        objectFit: 'contain',
        borderRadius: 12,
        borderWidth: 0,
        borderColor: '#FFFFFF',
        shadow: false,
        isPlaceholder: false,
      }),
    );
  }
  if (shopName) {
    const nameWidth = Math.min(340, logoSrc ? 260 : 340);
    const nameRight = logoSrc ? rightEdge - logoSize - 12 : rightEdge;
    elements.push(
      textEl({
        id: 'brand-name',
        name: 'ຊື່ຮ້ານ',
        text: shopName,
        x: nameRight - nameWidth,
        y: topY + Math.max(0, Math.round((rowHeight - 48) / 2)),
        width: nameWidth,
        height: 48,
        fontFamily: bodyFont,
        fontSize: fitFontSize(shopName, 26, 20, 18),
        fontWeight: 700,
        lineHeight: 1.4,
        color: textColor,
        textAlign: 'right',
      }),
    );
  }
}

function buildSquareLayout(
  parsed: ParsedPrompt,
  palette: MoodPalette,
  preset: CanvasPreset,
  contactText: string,
  brandKit?: BrandKit,
): PosterElement[] {
  const elements: PosterElement[] = [];
  const artSrc = artworkPlaceholder(parsed.artwork);
  const hasBrandHeader = Boolean(brandKit && (validLogoSource(brandKit.logo) || brandKit.shopName.trim()));

  elements.push(
    shapeEl({
      id: 'el-card-bg',
      name: 'ກອບພື້ນຫຼັງ',
      shapeKind: 'rect',
      x: 54,
      y: 54,
      width: 972,
      height: 972,
      fill: palette.cardFill,
      strokeColor: palette.cardStroke,
      strokeWidth: palette.cardBorderWidth,
      borderRadius: 36,
      shadow: true,
    }),
  );

  elements.push(
    textEl({
      id: 'el-badge',
      name: 'ປ້າຍໂປຣ',
      text: parsed.badges[0],
      x: 88,
      y: 86,
      width: hasBrandHeader ? 460 : 520,
      height: 62,
      fontFamily: palette.headlineFont,
      fontSize: 26,
      fontWeight: 800,
      lineHeight: 1.38,
      color: palette.badgeText,
      backgroundColor: palette.badgeBg,
      paddingX: 22,
      paddingY: 10,
      borderRadius: 999,
      textAlign: 'center',
    }),
  );

  addHeaderBrand(elements, brandKit, 992, 86, 62, palette.titleColor, palette.bodyFont);

  if (artSrc) {
    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຊື່ສິນຄ້າ',
        text: parsed.headline,
        x: 88,
        y: 168,
        width: 904,
        height: 120,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 58, 42, 24),
        fontWeight: 900,
        lineHeight: 1.36,
        color: palette.titleColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 88,
        y: 294,
        width: 904,
        height: 94,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 28, 22, 68),
        fontWeight: 500,
        lineHeight: 1.5,
        color: palette.detailsColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      imageEl({
        id: 'el-product-img',
        name: 'ຮູບສິນຄ້າ (ກົດປ່ຽນໄດ້)',
        src: artSrc,
        x: 88,
        y: 412,
        width: 448,
        height: 448,
        objectFit: 'cover',
        borderRadius: 28,
        borderWidth: 4,
        borderColor: palette.imageBorder,
        shadow: true,
        isPlaceholder: true,
      }),
    );

    if (parsed.price) {
      const boxHeight = parsed.oldPrice ? 276 : 228;
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບລາຄາ',
          shapeKind: 'rect',
          x: 564,
          y: 412,
          width: 428,
          height: boxHeight,
          fill: palette.priceBoxFill,
          borderRadius: 28,
          shadow: true,
        }),
      );
      elements.push(
        textEl({
          id: 'el-price-label',
          name: 'ຫົວຂໍ້ລາຄາ',
          text: priceLabelFor(parsed),
          x: 584,
          y: 434,
          width: 388,
          height: 50,
          fontFamily: palette.headlineFont,
          fontSize: 26,
          fontWeight: 700,
          lineHeight: 1.4,
          color: palette.priceLabelColor,
          textAlign: 'center',
        }),
      );
      if (parsed.oldPrice) {
        elements.push(
          textEl({
            id: 'el-old-price',
            name: 'ລາຄາເດີມ',
            text: `ປົກກະຕິ ${parsed.oldPrice}`,
            x: 584,
            y: 488,
            width: 388,
            height: 52,
            fontFamily: palette.headlineFont,
            fontSize: 30,
            fontWeight: 600,
            lineHeight: 1.4,
            color: palette.oldPriceColor,
            textAlign: 'center',
            textDecoration: 'line-through',
          }),
        );
      }
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ລາຄາ',
          text: parsed.price,
          x: 576,
          y: parsed.oldPrice ? 548 : 494,
          width: 404,
          height: 118,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 60, 40, 10),
          fontWeight: 900,
          lineHeight: 1.32,
          color: palette.priceTextColor,
          textAlign: 'center',
        }),
      );

      const extraBadges = parsed.badges.slice(1);
      if (extraBadges.length > 0) {
        elements.push(
          textEl({
            id: 'el-promo-note',
            name: 'ປ້າຍເສີມ',
            text: extraBadges.join(' · '),
            x: 564,
            y: 412 + boxHeight + 24,
            width: 428,
            height: Math.min(120, 860 - (412 + boxHeight + 24)),
            fontFamily: palette.headlineFont,
            fontSize: 28,
            fontWeight: 800,
            lineHeight: 1.42,
            color: palette.secondaryText,
            backgroundColor: palette.secondaryBg,
            paddingX: 20,
            paddingY: 14,
            borderRadius: 20,
            textAlign: 'center',
          }),
        );
      }
    } else {
      elements.push(
        textEl({
          id: 'el-promo-note',
          name: 'ຈຸດເດັ່ນໂປຣ',
          text: parsed.badges.join(' · '),
          x: 564,
          y: 460,
          width: 428,
          height: 170,
          fontFamily: palette.headlineFont,
          fontSize: 36,
          fontWeight: 800,
          lineHeight: 1.42,
          color: palette.priceTextColor,
          backgroundColor: palette.priceBoxFill,
          paddingX: 24,
          paddingY: 22,
          borderRadius: 28,
          textAlign: 'center',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 88,
        y: 892,
        width: 904,
        height: 86,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 28, 22, 42),
        fontWeight: 700,
        lineHeight: 1.42,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 24,
        paddingY: 16,
        borderRadius: 20,
        textAlign: 'center',
      }),
    );
  } else {
    // Typography-first layout for Hiring & News (1:1)
    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຫົວຂໍ້',
        text: parsed.headline,
        x: 96,
        y: 184,
        width: 888,
        height: 172,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 64, 44, 24),
        fontWeight: 900,
        lineHeight: 1.38,
        color: palette.titleColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      shapeEl({
        id: 'el-divider',
        name: 'ເສັ້ນຂັ້ນ',
        shapeKind: 'pill',
        x: 96,
        y: 374,
        width: 180,
        height: 10,
        fill: palette.dividerFill,
        borderRadius: 999,
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 96,
        y: 414,
        width: 888,
        height: parsed.price ? 200 : 340,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 34, 24, 72),
        fontWeight: 500,
        lineHeight: 1.56,
        color: palette.detailsColor,
        textAlign: 'left',
      }),
    );

    if (parsed.price) {
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບເງິນເດືອນ',
          shapeKind: 'rect',
          x: 96,
          y: 642,
          width: 888,
          height: 176,
          fill: palette.priceBoxFill,
          borderRadius: 24,
          shadow: true,
        }),
      );
      elements.push(
        textEl({
          id: 'el-price-label',
          name: 'ຫົວຂໍ້ເງິນເດືອນ',
          text: priceLabelFor(parsed),
          x: 124,
          y: 660,
          width: 832,
          height: 46,
          fontFamily: palette.headlineFont,
          fontSize: 26,
          fontWeight: 700,
          lineHeight: 1.4,
          color: palette.priceLabelColor,
          textAlign: 'left',
        }),
      );
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ເງິນເດືອນ / ລາຄາ',
          text: parsed.price,
          x: 124,
          y: 712,
          width: 832,
          height: 90,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 52, 34, 18),
          fontWeight: 900,
          lineHeight: 1.34,
          color: palette.priceTextColor,
          textAlign: 'left',
        }),
      );
    } else if (parsed.badges.length > 1) {
      elements.push(
        textEl({
          id: 'el-promo-note',
          name: 'ປ້າຍເສີມ',
          text: parsed.badges.slice(1).join(' · '),
          x: 96,
          y: 760,
          width: 888,
          height: 76,
          fontFamily: palette.headlineFont,
          fontSize: 28,
          fontWeight: 700,
          lineHeight: 1.42,
          color: palette.secondaryText,
          backgroundColor: palette.secondaryBg,
          paddingX: 24,
          paddingY: 14,
          borderRadius: 18,
          textAlign: 'left',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 96,
        y: 868,
        width: 888,
        height: 98,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 30, 22, 42),
        fontWeight: 700,
        lineHeight: 1.45,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 24,
        paddingY: 18,
        borderRadius: 20,
        textAlign: 'center',
      }),
    );
  }

  return elements.map((el) => clampToSafeZone(el, preset));
}

function buildPortraitLayout(
  parsed: ParsedPrompt,
  palette: MoodPalette,
  preset: CanvasPreset,
  contactText: string,
  brandKit?: BrandKit,
): PosterElement[] {
  const elements: PosterElement[] = [];
  const artSrc = artworkPlaceholder(parsed.artwork);
  const hasBrandHeader = Boolean(brandKit && (validLogoSource(brandKit.logo) || brandKit.shopName.trim()));

  elements.push(
    shapeEl({
      id: 'el-card-bg',
      name: 'ກອບພື້ນຫຼັງ',
      shapeKind: 'rect',
      x: 54,
      y: 68,
      width: 972,
      height: 1214,
      fill: palette.cardFill,
      strokeColor: palette.cardStroke,
      strokeWidth: palette.cardBorderWidth,
      borderRadius: 38,
      shadow: true,
    }),
  );

  elements.push(
    textEl({
      id: 'el-badge',
      name: 'ປ້າຍໂປຣ',
      text: parsed.badges[0],
      x: 90,
      y: 102,
      width: hasBrandHeader ? 460 : 520,
      height: 64,
      fontFamily: palette.headlineFont,
      fontSize: 28,
      fontWeight: 800,
      lineHeight: 1.4,
      color: palette.badgeText,
      backgroundColor: palette.badgeBg,
      paddingX: 22,
      paddingY: 10,
      borderRadius: 999,
      textAlign: 'center',
    }),
  );

  addHeaderBrand(elements, brandKit, 990, 102, 64, palette.titleColor, palette.bodyFont);

  if (artSrc) {
    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຊື່ສິນຄ້າ',
        text: parsed.headline,
        x: 90,
        y: 190,
        width: 900,
        height: 136,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 62, 44, 24),
        fontWeight: 900,
        lineHeight: 1.38,
        color: palette.titleColor,
        textAlign: 'center',
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 90,
        y: 334,
        width: 900,
        height: 104,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 30, 22, 70),
        fontWeight: 500,
        lineHeight: 1.52,
        color: palette.detailsColor,
        textAlign: 'center',
      }),
    );

    elements.push(
      imageEl({
        id: 'el-product-img',
        name: 'ຮູບສິນຄ້າ (ກົດປ່ຽນໄດ້)',
        src: artSrc,
        x: 220,
        y: 454,
        width: 640,
        height: 416,
        objectFit: 'cover',
        borderRadius: 30,
        borderWidth: 4,
        borderColor: palette.imageBorder,
        shadow: true,
        isPlaceholder: true,
      }),
    );

    const extraBadges = parsed.badges.slice(1);
    if (parsed.price) {
      const priceWidth = extraBadges.length > 0 ? 556 : 900;
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບລາຄາ',
          shapeKind: 'rect',
          x: 90,
          y: 896,
          width: priceWidth,
          height: 222,
          fill: palette.priceBoxFill,
          borderRadius: 28,
          shadow: true,
        }),
      );
      elements.push(
        textEl({
          id: 'el-price-label',
          name: 'ຫົວຂໍ້ລາຄາ',
          text: priceLabelFor(parsed),
          x: 112,
          y: 912,
          width: priceWidth - 44,
          height: 44,
          fontFamily: palette.headlineFont,
          fontSize: 24,
          fontWeight: 700,
          lineHeight: 1.38,
          color: palette.priceLabelColor,
          textAlign: 'center',
        }),
      );
      if (parsed.oldPrice) {
        elements.push(
          textEl({
            id: 'el-old-price',
            name: 'ລາຄາເດີມ',
            text: `ປົກກະຕິ ${parsed.oldPrice}`,
            x: 112,
            y: 958,
            width: priceWidth - 44,
            height: 46,
            fontFamily: palette.headlineFont,
            fontSize: 28,
            fontWeight: 600,
            lineHeight: 1.38,
            color: palette.oldPriceColor,
            textAlign: 'center',
            textDecoration: 'line-through',
          }),
        );
      }
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ລາຄາ',
          text: parsed.price,
          x: 106,
          y: parsed.oldPrice ? 1006 : 968,
          width: priceWidth - 32,
          height: 104,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 64, 42, 11),
          fontWeight: 900,
          lineHeight: 1.32,
          color: palette.priceTextColor,
          textAlign: 'center',
        }),
      );

      if (extraBadges.length > 0) {
        elements.push(
          textEl({
            id: 'el-promo-note',
            name: 'ປ້າຍເສີມ',
            text: extraBadges.join('\n'),
            x: 670,
            y: 896,
            width: 320,
            height: 222,
            fontFamily: palette.headlineFont,
            fontSize: 30,
            fontWeight: 800,
            lineHeight: 1.45,
            color: palette.secondaryText,
            backgroundColor: palette.secondaryBg,
            paddingX: 20,
            paddingY: 22,
            borderRadius: 28,
            textAlign: 'center',
          }),
        );
      }
    } else {
      elements.push(
        textEl({
          id: 'el-promo-note',
          name: 'ຈຸດເດັ່ນໂປຣ',
          text: parsed.badges.join(' · '),
          x: 90,
          y: 936,
          width: 900,
          height: 140,
          fontFamily: palette.headlineFont,
          fontSize: 38,
          fontWeight: 800,
          lineHeight: 1.42,
          color: palette.priceTextColor,
          backgroundColor: palette.priceBoxFill,
          paddingX: 28,
          paddingY: 24,
          borderRadius: 28,
          textAlign: 'center',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 90,
        y: 1148,
        width: 900,
        height: 92,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 30, 22, 42),
        fontWeight: 700,
        lineHeight: 1.42,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 24,
        paddingY: 18,
        borderRadius: 20,
        textAlign: 'center',
      }),
    );
  } else {
    // Typography-first layout for Hiring & News (4:5 Portrait)
    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຫົວຂໍ້',
        text: parsed.headline,
        x: 94,
        y: 206,
        width: 892,
        height: 200,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 68, 46, 24),
        fontWeight: 900,
        lineHeight: 1.38,
        color: palette.titleColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      shapeEl({
        id: 'el-divider',
        name: 'ເສັ້ນຂັ້ນ',
        shapeKind: 'pill',
        x: 94,
        y: 428,
        width: 200,
        height: 12,
        fill: palette.dividerFill,
        borderRadius: 999,
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 94,
        y: 472,
        width: 892,
        height: parsed.price ? 280 : 480,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 36, 26, 74),
        fontWeight: 500,
        lineHeight: 1.58,
        color: palette.detailsColor,
        textAlign: 'left',
      }),
    );

    if (parsed.price) {
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບເງິນເດືອນ',
          shapeKind: 'rect',
          x: 94,
          y: 786,
          width: 892,
          height: 196,
          fill: palette.priceBoxFill,
          borderRadius: 28,
          shadow: true,
        }),
      );
      elements.push(
        textEl({
          id: 'el-price-label',
          name: 'ຫົວຂໍ້ເງິນເດືອນ',
          text: priceLabelFor(parsed),
          x: 126,
          y: 806,
          width: 828,
          height: 50,
          fontFamily: palette.headlineFont,
          fontSize: 28,
          fontWeight: 700,
          lineHeight: 1.4,
          color: palette.priceLabelColor,
          textAlign: 'left',
        }),
      );
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ເງິນເດືອນ / ລາຄາ',
          text: parsed.price,
          x: 126,
          y: 866,
          width: 828,
          height: 100,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 56, 36, 18),
          fontWeight: 900,
          lineHeight: 1.34,
          color: palette.priceTextColor,
          textAlign: 'left',
        }),
      );
    }

    if (parsed.badges.length > 1) {
      elements.push(
        textEl({
          id: 'el-promo-note',
          name: 'ປ້າຍເສີມ',
          text: parsed.badges.slice(1).join(' · '),
          x: 94,
          y: 1008,
          width: 892,
          height: 82,
          fontFamily: palette.headlineFont,
          fontSize: 30,
          fontWeight: 700,
          lineHeight: 1.42,
          color: palette.secondaryText,
          backgroundColor: palette.secondaryBg,
          paddingX: 24,
          paddingY: 16,
          borderRadius: 20,
          textAlign: 'left',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 94,
        y: 1126,
        width: 892,
        height: 112,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 32, 24, 42),
        fontWeight: 700,
        lineHeight: 1.45,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 26,
        paddingY: 22,
        borderRadius: 22,
        textAlign: 'center',
      }),
    );
  }

  return elements.map((el) => clampToSafeZone(el, preset));
}

function buildLandscapeLayout(
  parsed: ParsedPrompt,
  palette: MoodPalette,
  preset: CanvasPreset,
  contactText: string,
  brandKit?: BrandKit,
): PosterElement[] {
  const elements: PosterElement[] = [];
  const artSrc = artworkPlaceholder(parsed.artwork);
  const hasBrandHeader = Boolean(brandKit && (validLogoSource(brandKit.logo) || brandKit.shopName.trim()));

  elements.push(
    shapeEl({
      id: 'el-card-bg',
      name: 'ກອບພື້ນຫຼັງ',
      shapeKind: 'rect',
      x: 60,
      y: 32,
      width: 1080,
      height: 566,
      fill: palette.cardFill,
      strokeColor: palette.cardStroke,
      strokeWidth: palette.cardBorderWidth,
      borderRadius: 28,
      shadow: true,
    }),
  );

  if (artSrc) {
    elements.push(
      textEl({
        id: 'el-badge',
        name: 'ປ້າຍໂປຣ',
        text: parsed.badges[0],
        x: 92,
        y: 56,
        width: hasBrandHeader ? 340 : 400,
        height: 52,
        fontFamily: palette.headlineFont,
        fontSize: 22,
        fontWeight: 800,
        lineHeight: 1.38,
        color: palette.badgeText,
        backgroundColor: palette.badgeBg,
        paddingX: 18,
        paddingY: 8,
        borderRadius: 999,
        textAlign: 'center',
      }),
    );

    addHeaderBrand(elements, brandKit, 728, 56, 52, palette.titleColor, palette.bodyFont);

    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຊື່ສິນຄ້າ',
        text: parsed.headline,
        x: 92,
        y: 120,
        width: 636,
        height: 112,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 48, 34, 22),
        fontWeight: 900,
        lineHeight: 1.36,
        color: palette.titleColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 92,
        y: 238,
        width: 636,
        height: 92,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 24, 19, 64),
        fontWeight: 500,
        lineHeight: 1.48,
        color: palette.detailsColor,
        textAlign: 'left',
      }),
    );

    if (parsed.price) {
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບລາຄາ',
          shapeKind: 'rect',
          x: 92,
          y: 342,
          width: 636,
          height: 130,
          fill: palette.priceBoxFill,
          borderRadius: 22,
          shadow: true,
        }),
      );
      if (parsed.oldPrice) {
        elements.push(
          textEl({
            id: 'el-old-price',
            name: 'ລາຄາເດີມ',
            text: `ປົກກະຕິ ${parsed.oldPrice}`,
            x: 116,
            y: 354,
            width: 588,
            height: 38,
            fontFamily: palette.headlineFont,
            fontSize: 22,
            fontWeight: 600,
            lineHeight: 1.38,
            color: palette.oldPriceColor,
            textAlign: 'left',
            textDecoration: 'line-through',
          }),
        );
      } else {
        elements.push(
          textEl({
            id: 'el-price-label',
            name: 'ຫົວຂໍ້ລາຄາ',
            text: priceLabelFor(parsed),
            x: 116,
            y: 354,
            width: 588,
            height: 36,
            fontFamily: palette.headlineFont,
            fontSize: 20,
            fontWeight: 700,
            lineHeight: 1.38,
            color: palette.priceLabelColor,
            textAlign: 'left',
          }),
        );
      }
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ລາຄາ',
          text: parsed.price,
          x: 116,
          y: 392,
          width: 588,
          height: 74,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 48, 34, 14),
          fontWeight: 900,
          lineHeight: 1.32,
          color: palette.priceTextColor,
          textAlign: 'left',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 92,
        y: 490,
        width: 636,
        height: 76,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 24, 19, 36),
        fontWeight: 700,
        lineHeight: 1.4,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 20,
        paddingY: 14,
        borderRadius: 16,
        textAlign: 'left',
      }),
    );

    const extraBadges = parsed.badges.slice(1);
    const imgSize = extraBadges.length > 0 ? 356 : 460;
    elements.push(
      imageEl({
        id: 'el-product-img',
        name: 'ຮູບສິນຄ້າ (ກົດປ່ຽນໄດ້)',
        src: artSrc,
        x: 756,
        y: 62,
        width: 352,
        height: imgSize,
        objectFit: 'cover',
        borderRadius: 24,
        borderWidth: 4,
        borderColor: palette.imageBorder,
        shadow: true,
        isPlaceholder: true,
      }),
    );

    if (extraBadges.length > 0) {
      elements.push(
        textEl({
          id: 'el-promo-note',
          name: 'ປ້າຍເສີມ',
          text: extraBadges.join(' · '),
          x: 756,
          y: 438,
          width: 352,
          height: 128,
          fontFamily: palette.headlineFont,
          fontSize: 24,
          fontWeight: 800,
          lineHeight: 1.42,
          color: palette.secondaryText,
          backgroundColor: palette.secondaryBg,
          paddingX: 18,
          paddingY: 16,
          borderRadius: 20,
          textAlign: 'center',
        }),
      );
    }
  } else {
    // Typography-first layout for Hiring & News (16:9 Landscape)
    elements.push(
      textEl({
        id: 'el-badge',
        name: 'ປ້າຍແຈ້ງການ',
        text: parsed.badges[0],
        x: 96,
        y: 58,
        width: hasBrandHeader ? 420 : 470,
        height: 54,
        fontFamily: palette.headlineFont,
        fontSize: 24,
        fontWeight: 800,
        lineHeight: 1.38,
        color: palette.badgeText,
        backgroundColor: palette.badgeBg,
        paddingX: 20,
        paddingY: 8,
        borderRadius: 999,
        textAlign: 'center',
      }),
    );

    addHeaderBrand(elements, brandKit, 1104, 58, 54, palette.titleColor, palette.bodyFont);

    elements.push(
      textEl({
        id: 'el-title',
        name: 'ຫົວຂໍ້',
        text: parsed.headline,
        x: 96,
        y: 128,
        width: 1008,
        height: 112,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(parsed.headline, 56, 38, 28),
        fontWeight: 900,
        lineHeight: 1.38,
        color: palette.titleColor,
        textAlign: 'left',
      }),
    );

    elements.push(
      textEl({
        id: 'el-subtitle',
        name: 'ລາຍລະອຽດ',
        text: parsed.details,
        x: 96,
        y: 254,
        width: parsed.price ? 656 : 1008,
        height: 186,
        fontFamily: palette.bodyFont,
        fontSize: fitFontSize(parsed.details, 30, 22, 76),
        fontWeight: 500,
        lineHeight: 1.54,
        color: palette.detailsColor,
        textAlign: 'left',
      }),
    );

    if (parsed.price) {
      elements.push(
        shapeEl({
          id: 'el-price-box',
          name: 'ກອບເງິນເດືອນ',
          shapeKind: 'rect',
          x: 780,
          y: 254,
          width: 324,
          height: 186,
          fill: palette.priceBoxFill,
          borderRadius: 22,
          shadow: true,
        }),
      );
      elements.push(
        textEl({
          id: 'el-price-label',
          name: 'ຫົວຂໍ້ເງິນເດືອນ',
          text: priceLabelFor(parsed),
          x: 798,
          y: 274,
          width: 288,
          height: 44,
          fontFamily: palette.headlineFont,
          fontSize: 22,
          fontWeight: 700,
          lineHeight: 1.4,
          color: palette.priceLabelColor,
          textAlign: 'center',
        }),
      );
      elements.push(
        textEl({
          id: 'el-price',
          name: 'ເງິນເດືອນ / ລາຄາ',
          text: parsed.price,
          x: 792,
          y: 326,
          width: 300,
          height: 98,
          fontFamily: palette.headlineFont,
          fontSize: fitFontSize(parsed.price, 38, 26, 12),
          fontWeight: 900,
          lineHeight: 1.34,
          color: palette.priceTextColor,
          textAlign: 'center',
        }),
      );
    }

    elements.push(
      textEl({
        id: 'el-contact',
        name: 'ຊ່ອງທາງຕິດຕໍ່',
        text: contactText,
        x: 96,
        y: 468,
        width: 1008,
        height: 86,
        fontFamily: palette.headlineFont,
        fontSize: fitFontSize(contactText, 28, 22, 48),
        fontWeight: 700,
        lineHeight: 1.42,
        color: palette.contactText,
        backgroundColor: palette.contactBg,
        paddingX: 24,
        paddingY: 16,
        borderRadius: 18,
        textAlign: 'left',
      }),
    );
  }

  return elements.map((el) => clampToSafeZone(el, preset));
}

export function composePromptScene(parsed: ParsedPrompt, options: ComposePromptOptions = {}): Scene {
  const presetId = options.presetId ?? parsed.presetId;
  const preset = getPreset(presetId);
  const kit = options.useBrandKit ? options.brandKit : undefined;
  const palette = applyBrandPalette(PALETTES[parsed.colorMood], kit);

  const brandContact = buildBrandContact(kit);
  const contactText = parsed.contact ?? brandContact ?? '💬 ທັກແຊັດສອບຖາມ ແລະ ສັ່ງຊື້ໄດ້ທັນທີ';

  let elements: PosterElement[];
  if (preset.id === 'fb-portrait') {
    elements = buildPortraitLayout(parsed, palette, preset, contactText, kit);
  } else if (preset.id === 'fb-landscape') {
    elements = buildLandscapeLayout(parsed, palette, preset, contactText, kit);
  } else {
    elements = buildSquareLayout(parsed, palette, preset, contactText, kit);
  }

  return {
    activeTemplateId: `prompt-${parsed.intent}`,
    presetId: preset.id,
    background: { ...palette.background },
    elements,
  };
}
