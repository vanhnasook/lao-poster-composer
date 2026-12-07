import { FACEBOOK_PRESETS } from '../domain/presets';
import type { CanvasPresetId, PosterBackground, PosterElement } from '../types/poster';
import { ensureFonts } from '../text/fonts';
import { encodePoster, type ExportFormat } from './encode';
import { loadSceneImages, renderScene, type RenderScene } from './renderScene';

export { deliverPoster, type DeliveryResult } from './deliver';
export type { ExportFormat } from './encode';

type SceneContent = { background: PosterBackground; elements: readonly PosterElement[] };
export type PosterScene = SceneContent & (Pick<RenderScene, 'preset'> | { presetId: CanvasPresetId });
export type ExportOptions = {
  format: ExportFormat;
  engine: 'canvas' | 'html';
  node: HTMLElement;
  closeEditing: () => void;
};

function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export async function exportPoster(scene: PosterScene, options: ExportOptions): Promise<Blob> {
  const presetId = 'preset' in scene ? scene.preset.id : scene.presetId;
  const preset = FACEBOOK_PRESETS.find(({ id }) => id === presetId);
  if (!preset) throw new Error('ບໍ່ຮອງຮັບຂະໜາດໂປສເຕີນີ້');

  const active = document.activeElement;
  const stageEditor = active instanceof HTMLTextAreaElement &&
    (options.node.contains(active) || active.closest('.poster-text-sheet'))
    ? active : null;
  options.closeEditing();
  if (active instanceof HTMLElement) active.blur();
  // If blur finalizes an IME composition, include the live editor value in this export.
  const editorId = stageEditor?.dataset.posterTextEditor;
  const elements = editorId && stageEditor
    ? scene.elements.map((element) => element.type === 'text' && element.id === editorId
      ? { ...element, text: stageEditor.value } : element)
    : scene.elements;
  await nextPaint();
  await nextPaint();

  const renderInput = { preset, background: scene.background, elements };
  const [faces, images] = await Promise.all([ensureFonts(renderInput.elements), loadSceneImages(renderInput)]);
  const whiteBackground = options.format === 'jpg';
  let canvas: HTMLCanvasElement;
  if (options.engine === 'html') {
    // Wait for the stage to apply newly loaded text metrics before cloning it.
    await nextPaint();
    await nextPaint();
    const { renderLegacyHtml } = await import('./legacyHtmlToImage');
    canvas = await renderLegacyHtml(renderInput, options.node, faces, whiteBackground);
  } else {
    canvas = renderScene(renderInput, images, whiteBackground);
  }

  try {
    return await encodePoster(canvas, options.format);
  } finally {
    canvas.width = canvas.height = 0;
  }
}
