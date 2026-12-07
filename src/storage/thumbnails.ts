import type { ProjectRecord } from '../domain/schemas';
import { fitWithin } from '../utils/imageValidation';
import { compressImage } from '../workers/imageCompressClient';
import { putAsset, toStorableImage } from './assets';
import { writeStorage } from './db';
import { toEditorScene } from './sceneCodec';

const thumbnailEdge = 320;
const thumbnailDelay = 15_000;
let timer: ReturnType<typeof setTimeout> | undefined;

async function renderThumbnail(project: ProjectRecord) {
  // Reuse the export renderer so font shaping, cropping and layer order match the poster.
  const [{ getPreset }, { ensureFonts }, { loadSceneImages, renderScene }] = await Promise.all([
    import('../domain/presets'), import('../text/fonts'), import('../export/renderScene'),
  ]);
  const { presetId, background, elements } = toEditorScene(project);
  const input = { preset: getPreset(presetId), background, elements };
  const [images] = await Promise.all([loadSceneImages(input), ensureFonts(elements)]);
  const rendered = renderScene(input, images, false);
  const thumb = document.createElement('canvas');
  try {
    const { width, height } = fitWithin(rendered.width, rendered.height, thumbnailEdge);
    thumb.width = width;
    thumb.height = height;
    const context = thumb.getContext('2d');
    if (!context) return;
    context.imageSmoothingQuality = 'high';
    context.drawImage(rendered, 0, 0, width, height);
    return await new Promise<Blob | null>((resolve) => thumb.toBlob(resolve, 'image/png'));
  } finally {
    rendered.width = rendered.height = 0;
    thumb.width = thumb.height = 0;
  }
}

async function updateThumbnail(project: ProjectRecord) {
  const blob = await renderThumbnail(project);
  if (!blob) return;
  const image = await compressImage(blob);
  const storable = await toStorableImage(image);
  await writeStorage(['projects', 'assets', 'settings'], async (transaction) => {
    const selected = await transaction.objectStore('settings').get('lastOpenedProjectId');
    if (selected?.value !== project.id) return;
    const projects = transaction.objectStore('projects');
    const current = await projects.get(project.id);
    if (!current || current.deletedAt !== null || current.revision !== project.revision) return;
    const thumbnailAssetId = await putAsset(transaction.objectStore('assets'), storable, 'thumbnail');
    await projects.put({ ...current, thumbnailAssetId });
  });
}

export function scheduleThumbnail(project: ProjectRecord) {
  if (typeof window === 'undefined') return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const generate = () => { void updateThumbnail(project).catch(() => {}); };
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(generate);
    else generate();
  }, thumbnailDelay);
}
