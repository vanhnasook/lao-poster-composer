import type { CanvasPresetId } from '../domain/poster';

export const PRESET_LABELS: Record<CanvasPresetId, { ratio: string; use: string }> = {
  'fb-square': { ratio: '1:1', use: 'ໂພສທົ່ວໄປ' },
  'fb-portrait': { ratio: '4:5', use: 'ໂພສແນວຕັ້ງໃນມືຖື' },
  'fb-landscape': { ratio: '16:9', use: 'ໂພສແນວນອນ ແລະ ຕົວຢ່າງລິ້ງ' },
};

