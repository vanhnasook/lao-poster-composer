import type { CanvasPresetId, PosterBackground, PosterElement, PosterTemplate } from './poster';

export interface Scene {
  activeTemplateId: string;
  presetId: CanvasPresetId;
  background: PosterBackground;
  elements: PosterElement[];
}

export function sceneFromTemplate(template: PosterTemplate): Scene {
  return {
    activeTemplateId: template.id,
    presetId: template.presetId,
    background: { ...template.background },
    elements: template.elements.map(element => ({ ...element })),
  };
}
