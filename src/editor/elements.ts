import type { CanvasPreset, ImageElement, ShapeElement, TextElement } from '../domain/poster';
import { PLACEHOLDER_QR_SVG } from '../utils/defaultImages';

export type TextVariant = 'headline' | 'body' | 'price';

export function makeText(preset: CanvasPreset, variant: TextVariant): TextElement {
  const price = variant === 'price';
  const headline = variant === 'headline';
  const width = price ? 480 : headline ? 720 : 640;
  const name = price ? 'ປ້າຍລາຄາ' : headline ? 'ຫົວຂໍ້ໃໝ່' : 'ຂໍ້ຄວາມ';
  return {
    id: crypto.randomUUID(), type: 'text', name,
    text: price ? 'ພິເສດ 99,000 ₭' : headline ? 'ຫົວຂໍ້ໂປຣໂມຊັນໃໝ່' : 'ລາຍລະອຽດສິນຄ້າ ຫຼື ຊ່ອງທາງຕິດຕໍ່',
    x: (preset.width - width) / 2, y: headline ? preset.height * 0.14 : preset.height * 0.45,
    width, height: headline ? 124 : 104, fontFamily: headline || price ? 'Noto Sans Lao' : 'Noto Sans Lao Looped',
    fontWeight: price ? 900 : headline ? 800 : 500, fontSize: price ? 48 : headline ? 60 : 32,
    lineHeight: headline || price ? 1.42 : 1.55, letterSpacing: 0, color: price ? '#FFFFFF' : '#111827',
    textAlign: 'center', autoWrapLao: !price, safeLaoBox: true,
    ...(price ? { backgroundColor: '#DC2626', paddingX: 24, paddingY: 8, borderRadius: 24 } : {}),
  };
}

export function makeImage(preset: CanvasPreset, src: string, name: string): ImageElement {
  const qr = src === PLACEHOLDER_QR_SVG;
  const size = qr ? Math.round(preset.height * 0.23) : 440;
  return { id: crypto.randomUUID(), type: 'image', src, name,
    x: (preset.width - size) / 2, y: (preset.height - size) / 2,
    width: size, height: size, objectFit: qr ? 'contain' : 'cover', borderRadius: qr ? 8 : 28,
    borderWidth: qr ? 10 : 6, borderColor: '#FFFFFF', shadow: !qr, isPlaceholder: qr };
}

export function makeShape(preset: CanvasPreset): ShapeElement {
  return { id: crypto.randomUUID(), type: 'shape', name: 'ກອບສີ', shapeKind: 'rect',
    x: (preset.width - 440) / 2, y: (preset.height - 240) / 2,
    width: 440, height: 240, fill: '#FEF3C7', borderRadius: 28, shadow: true };
}
