import { layoutText } from '../text/layoutText';
import { getPreset } from '../domain/presets';
import type { CanvasPresetId, PosterElement } from '../domain/poster';
import type { Scene } from '../domain/scene';
import { reflowElement } from './reflow';

export type Edit = (scene: Scene) => Scene;

export function updateElement(id: string, patch: Partial<PosterElement>): Edit {
  return scene => {
    const index = scene.elements.findIndex(element => element.id === id);
    if (index < 0) return scene;
    const original = scene.elements[index];
    const next = { ...original, ...patch, type: original.type, id } as PosterElement;
    if (next.type === 'text') {
      next.lineHeight = Math.max(1.28, next.lineHeight);
      if (/[\u0e80-\u0eff]/u.test(next.text)) next.letterSpacing = 0;
    }
    if (Object.entries(next).every(([key, value]) => original[key as keyof PosterElement] === value)) return scene;
    const elements = scene.elements.slice();
    elements[index] = next;
    return { ...scene, elements };
  };
}

export function moveLayer(id: string, direction: 'up' | 'down'): Edit {
  return scene => {
    const from = scene.elements.findIndex(element => element.id === id);
    const to = from + (direction === 'up' ? 1 : -1);
    if (from < 0 || to < 0 || to >= scene.elements.length) return scene;
    const elements = scene.elements.slice();
    [elements[from], elements[to]] = [elements[to], elements[from]];
    return { ...scene, elements };
  };
}

export const changePreset = (presetId: CanvasPresetId): Edit => scene => {
  if (scene.presetId === presetId) return scene;
  const from = getPreset(scene.presetId);
  const to = getPreset(presetId);
  const elements = scene.elements.map(item => {
    // A wrapped Lao label may occupy more space than its minimum box height.
    if (item.type !== 'text' || typeof document === 'undefined') return reflowElement(item, from, to);
    return reflowElement({ ...item, height: layoutText(item).height }, from, to);
  });
  return { ...scene, presetId, elements };
};
