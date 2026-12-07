import type { CanvasPreset, CanvasPresetId } from './poster';
export const FACEBOOK_PRESETS: CanvasPreset[] = [
  {
    id: 'fb-square',
    name: 'ໂພສ Facebook 1:1',
    ratioLabel: '1080 × 1080',
    width: 1080,
    height: 1080,
  },
  {
    id: 'fb-portrait',
    name: 'ໂພສ Facebook 4:5 (ແນວຕັ້ງ)',
    ratioLabel: '1080 × 1350',
    width: 1080,
    height: 1350,
  },
  {
    id: 'fb-landscape',
    name: 'ໂພສ Facebook 16:9 (ແນວນອນ)',
    ratioLabel: '1200 × 630',
    width: 1200,
    height: 630,
  },
];

export function getPreset(id: CanvasPresetId): CanvasPreset { return FACEBOOK_PRESETS.find(preset => preset.id === id)!; }
