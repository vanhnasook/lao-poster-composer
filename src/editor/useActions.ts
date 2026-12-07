import { useCallback } from 'react';
import type { CanvasPresetId, PosterElement, PosterTemplate } from '../domain/poster';
import { getPreset } from '../domain/presets';
import { sceneFromTemplate } from '../domain/scene';
import { PLACEHOLDER_QR_SVG } from '../utils/defaultImages';
import { makeImage, makeShape, makeText, type TextVariant } from './elements';
import { changePreset, moveLayer, updateElement } from './commands';
import { useEditor } from './store';

const editor = useEditor.getState;
function add(elements: PosterElement[]) {
  editor().execute(scene => ({ ...scene, elements: [...scene.elements, ...elements] }));
  editor().select(elements[0].id);
}
function preset() { return getPreset(editor().scene.presetId); }

export function useActions() {
  const update = useCallback((id: string, patch: Partial<PosterElement>, commit = true) => {
    editor().execute(updateElement(id, patch), !commit);
  }, []);
  return {
    update,
    addText: (variant: TextVariant) => add([makeText(preset(), variant)]),
    addShape: () => add([makeShape(preset())]),
    addBadge: (label: string) => add([{ ...makeText(preset(), 'price'), text: label, name: label,
      backgroundColor: '#065F46', borderRadius: 56 }]),
    addQr: () => {
      const qr = makeImage(preset(), PLACEHOLDER_QR_SVG, 'QR · BCEL One');
      const width = Math.max(qr.width, 320);
      const label = { ...makeText(preset(), 'body'), name: 'BCEL One', text: 'ສະແກນຈ່າຍ BCEL One',
        width, height: 54, x: qr.x + (qr.width - width) / 2, y: qr.y + qr.height,
        fontSize: 24, color: '#134E4A', backgroundColor: '#FFFFFF' };
      add([qr, label]);
    },
    loadTemplate: (template: PosterTemplate) => {
      editor().execute(() => sceneFromTemplate(template));
      editor().select(null);
    },
    changePreset: (id: CanvasPresetId) => editor().execute(changePreset(id)),
    moveLayer: (id: string, direction: 'up' | 'down') => editor().execute(moveLayer(id, direction)),
    remove: (id: string) => editor().execute(scene => ({ ...scene, elements: scene.elements.filter(el => el.id !== id) })),
    center: (id: string) => {
      const element = editor().scene.elements.find(el => el.id === id);
      if (element) update(id, { x: (preset().width - element.width) / 2 });
    },
    duplicate: (id: string) => {
      const item = editor().scene.elements.find(el => el.id === id);
      if (item) add([{ ...item, id: crypto.randomUUID(), name: item.name + ' (ສຳເນົາ)',
        x: Math.max(0, Math.min(item.x + 28, preset().width - item.width)),
        y: Math.max(0, Math.min(item.y + 28, preset().height - item.height)) }]);
    },
  };
}
