import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportPoster, type PosterScene } from '../../src/export';
import { encodePoster } from '../../src/export/encode';
import { ensureFonts } from '../../src/text/fonts';
import { loadSceneImages, renderScene } from '../../src/export/renderScene';
import type { TextElement } from '../../src/types/poster';

vi.mock('../../src/export/renderScene', () => ({ loadSceneImages: vi.fn(), renderScene: vi.fn() }));

const text: TextElement = {
  id: 'headline', type: 'text', name: 'Fixture', width: 200, height: 100, x: 0, y: 0,
  text: 'ກຳລັງ', fontFamily: 'Noto Sans Lao', fontWeight: 400, fontSize: 20,
  lineHeight: 1.4, letterSpacing: 0, textAlign: 'left', color: '#000',
  autoWrapLao: true, safeLaoBox: true,
};
const scene: PosterScene = {
  presetId: 'fb-landscape', background: { type: 'solid', value: 'transparent' }, elements: [text],
};
const blob = new Blob(['test'], { type: 'image/png' });

class ElementStub {
  blur = vi.fn();
  closest = vi.fn();
  contains = vi.fn(() => false);
}
class TextAreaStub extends ElementStub {
  dataset = { posterTextEditor: 'headline' };
  value = 'ກຳລັງ';
}
const node = new ElementStub() as unknown as HTMLElement;
const face = (family: string) => ({ family, status: 'loaded' }) as FontFace;
const matchingFaces = [face('Noto Sans Lao'), face('Noto Sans Lao'), face('Noto Sans Lao')];

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('HTMLElement', ElementStub);
  vi.stubGlobal('HTMLTextAreaElement', TextAreaStub);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => queueMicrotask(() => callback(0)));
  vi.mocked(loadSceneImages).mockResolvedValue(new Map());
  vi.mocked(renderScene).mockReturnValue({
    width: 2400, height: 1260, toBlob: (callback: BlobCallback) => callback(blob),
  } as HTMLCanvasElement);
});
afterEach(() => vi.unstubAllGlobals());

function documentStub(activeElement = new ElementStub()) {
  const load = vi.fn().mockResolvedValue(matchingFaces);
  vi.stubGlobal('document', { activeElement, fonts: { load, ready: Promise.resolve() } });
  return { activeElement, load };
}

describe('font and Canvas export preparation', () => {
  it('loads each used weight and all three Unicode subsets, including Latin Extended', async () => {
    const { load } = documentStub();
    load.mockResolvedValueOnce(matchingFaces).mockResolvedValueOnce([face('Phetsarath')]);
    await expect(ensureFonts([text, { ...text, fontFamily: 'Phetsarath' }, { ...text, text: 'Éຫຼື' }]))
      .resolves.toHaveLength(4);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith('400 32px "Noto Sans Lao"', expect.stringMatching(/Ā.*É/u));
    expect(load).toHaveBeenCalledWith('400 32px "Phetsarath"', expect.stringContaining('ກ'));
  });

  it('rejects an incomplete font load before returning an image', async () => {
    const { load } = documentStub();
    load.mockResolvedValueOnce(matchingFaces.slice(0, 2));
    await expect(exportPoster(scene, { node, engine: 'canvas', format: 'png', closeEditing: vi.fn() }))
      .rejects.toThrow('Noto Sans Lao');
    expect(renderScene).not.toHaveBeenCalled();
  });

  it('blurs an inspector field, closes editing, then waits for two frames before rendering', async () => {
    const { activeElement } = documentStub();
    const order: string[] = [];
    activeElement.blur.mockImplementation(() => { order.push('blur'); });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      order.push('frame');
      return queueMicrotask(() => callback(0));
    });
    const result = await exportPoster(scene, { node, engine: 'canvas', format: 'png', closeEditing: () => { order.push('close'); } });
    expect(order).toEqual(['close', 'blur', 'frame', 'frame']);
    expect(result).toEqual(blob);
    expect(renderScene).toHaveBeenCalledWith(expect.objectContaining({
      preset: expect.objectContaining({ width: 1200, height: 630 }),
    }), expect.any(Map), false);
  });

  it('exports the final inline composition value captured on blur', async () => {
    const active = new TextAreaStub();
    documentStub(active);
    vi.mocked(node.contains).mockReturnValueOnce(true);
    active.blur.mockImplementation(() => { active.value = 'ກຳລັງແກ້ໄຂ'; });
    await exportPoster(scene, { node, engine: 'canvas', format: 'png', closeEditing: vi.fn() });
    expect(renderScene).toHaveBeenCalledWith(expect.objectContaining({
      elements: [expect.objectContaining({ text: 'ກຳລັງແກ້ໄຂ' })],
    }), expect.any(Map), false);
    expect(scene.elements[0]).toEqual(text);
  });

  it('rejects dimensions outside the supported presets via their ID', async () => {
    documentStub();
    await expect(exportPoster({ ...scene, presetId: '9:16' } as unknown as PosterScene,
      { node, engine: 'canvas', format: 'png', closeEditing: vi.fn() })).rejects.toThrow();
    expect(renderScene).not.toHaveBeenCalled();
  });

  it('requests JPEG quality 0.92 and rejects unavailable or mismatched encoders', async () => {
    const toBlob = vi.fn((callback: BlobCallback) => callback(blob));
    await expect(encodePoster({ toBlob } as unknown as HTMLCanvasElement, 'jpg')).rejects.toThrow('JPG');
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92);
    toBlob.mockImplementationOnce((callback) => callback(null));
    await expect(encodePoster({ toBlob } as unknown as HTMLCanvasElement, 'png')).rejects.toThrow('PNG');
  });
});
