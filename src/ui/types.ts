import type { CanvasPresetId, PosterBackground, PosterElement } from '../domain/poster';

export type { BrandKit } from '../domain/brand';

export interface StudioTemplate {
  id: string;
  name: string;
  presetId: CanvasPresetId;
  background: PosterBackground;
  elements: readonly PosterElement[];
  category?: string;
}

