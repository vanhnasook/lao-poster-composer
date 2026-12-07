import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { POSTER_TEMPLATES } from '../../src/data/templates';
import { sceneFromTemplate } from '../../src/domain/scene';
import { MAX_BACKUP_BYTES, MAX_ELEMENTS, projectDocumentSchema, SCHEMA_VERSION } from '../../src/domain/schemas';
import { assetBlob, importImage, putAsset, releaseSource, resolveSource, usableAsset } from '../../src/storage/assets';
import { backupProject, restoreProject } from '../../src/storage/projectFile';
import { openStorage, writeStorage } from '../../src/storage/db';
import type { AssetRecord } from '../../src/storage/db';
import { saveRestoredProject } from '../../src/storage/projects';
import { prepareScene, toEditorScene } from '../../src/storage/sceneCodec';
import { PLACEHOLDER_QR_SVG } from '../../src/utils/defaultImages';
import { compressImage } from '../../src/workers/imageCompressClient';

vi.mock('../../src/storage/db', { spy: true });
vi.mock('../../src/storage/projects', { spy: true });
vi.mock('../../src/workers/imageCompressClient', { spy: true });

const scene = { activeTemplateId: 'sample', presetId: 'fb-square', background: { type: 'solid', value: '#fff' }, elements: [] } as const;
const fixturePng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBykAAAAASUVORK5CYII=';

async function backup() {
  return JSON.parse(await (await backupProject({ ...scene, elements: [] })).text());
}

function file(data: unknown) {
  return new File([JSON.stringify(data)], 'test.laoposter.json', { type: 'application/json' });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('storage document boundary', () => {
  it.each(POSTER_TEMPLATES)('round-trips the built-in template $id', async (template) => {
    const editorScene = sceneFromTemplate(template);
    const { document, assets } = await prepareScene(editorScene);
    expect(assets).toEqual([]);
    expect(toEditorScene(document)).toEqual(editorScene);
  });

  it('maps the exact QR builtin to a structured key and rejects an altered value', async () => {
    const qrScene = { ...scene, elements: [], background: { type: 'image', value: PLACEHOLDER_QR_SVG } };
    const { document } = await prepareScene(qrScene);
    expect(document.background).toEqual({ type: 'image', fit: 'cover', source: { kind: 'builtin', key: 'qr' } });
    qrScene.background.value += ' ';
    await expect(prepareScene(qrScene)).rejects.toThrow();
  });

  it('validates legacy raster bytes and converts repeated inline sources once', async () => {
    const template = POSTER_TEMPLATES.find(({ elements }) => elements.some(({ type }) => type === 'image'))!;
    const img = template.elements.find(({ type }) => type === 'image')!;
    const raster = `data:image/png;base64,${fixturePng}`;
    const encoding = { blob: new Blob([fixturePng], { type: 'image/png' }), mime: 'image/png', hash: 'sample', width: 1, height: 1 } as const;
    vi.mocked(compressImage).mockResolvedValueOnce(encoding);
    const { document, assets } = await prepareScene({
      ...sceneFromTemplate(template),
      background: { type: 'image', value: raster },
      elements: [{ ...img, src: raster }],
    });
    const [asset] = assets;
    expect(assets).toHaveLength(1);
    expect(compressImage).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: 'image/png' }), 'image/png');
    expect(new Uint8Array(await vi.mocked(compressImage).mock.calls[0][0].arrayBuffer()).slice(0, 4)).toEqual(Uint8Array.of(137, 80, 78, 71));
    const restored = toEditorScene(document);
    expect(restored.background.value).toBe(`asset:${asset.id}`);
    expect(restored.elements[0]).toMatchObject({ src: `asset:${asset.id}`, isPlaceholder: false });
  });

  it('clamps numeric properties and strips unrecognized keys from persisted elements', async () => {
    const { document } = await prepareScene(sceneFromTemplate(POSTER_TEMPLATES[0]));
    const shape = { id: 'shape', type: 'shape', name: '', shapeKind: 'rect', fill: '#fff', x: -1e9, y: 1e9,
      width: -50, height: 75, opacity: 3, ignored: true };
    const clean = projectDocumentSchema.parse({ ...document, elements: [{ ...shape, ...JSON.parse('{"__proto__":{"injected":true}}') }] });
    expect(clean.elements[0]).toMatchObject({ x: -16_384, y: 16_384, width: 1, height: 75, opacity: 1 });
    expect(Object.hasOwn(clean.elements[0], '__proto__')).toBe(false);
    expect(Object.hasOwn(clean.elements[0], 'ignored')).toBe(false);
  });
});

describe('portable backup validation', () => {
  it('backs up an asset-free draft even when IndexedDB is unavailable', async () => {
    const data = await backup();
    expect(data).toMatchObject({ format: 'lao-poster', version: 1, project: { presetId: 'fb-square', background: { type: 'solid', color: '#fff' } }, assets: [] });
    expect(openStorage).not.toHaveBeenCalled();
  });

  it('checks the 30 MiB cap before reading the JSON file', async () => {
    const oversized = new File([], 'oversized.laoposter.json');
    Object.defineProperty(oversized, 'size', { value: MAX_BACKUP_BYTES + 1 });
    const read = vi.spyOn(oversized, 'text');
    await expect(restoreProject(oversized)).rejects.toThrow(/30/);
    expect(read).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown version', (data) => { data.version = 2; }],
    ['unsupported preset', (data) => { data.project.presetId = 'fb-story'; }],
    ['external background source', (data) => { data.project.background = { type: 'image', fit: 'cover', source: { kind: 'builtin', key: 'https://example.invalid/image.png' } }; }],
    ['CSS containing a remote image', (data) => { data.project.background = { type: 'solid', color: 'url(https://example.invalid/image.png)' }; }],
    ['too many elements', (data) => { data.project.elements = Array.from({ length: MAX_ELEMENTS + 1 }, (_, i) => ({ id: `element-${i}`, type: 'shape', shapeKind: 'rect', name: '', x: 0, y: 0, width: 100, height: 100, fill: '#fff', borderRadius: 0 })); }],
    ['missing asset', (data) => { data.project.background = assetBackground; }],
    ['unreferenced asset', (data) => { data.assets = [embeddedPng]; }],
    ['duplicate asset', (data) => { data.project.background = assetBackground; data.assets = [embeddedPng, embeddedPng]; }],
    ['invalid base64', (data) => { data.project.background = assetBackground; data.assets = [{ ...embeddedPng, dataBase64: '!!!!!===' }]; }],
    ['raster MIME mismatch', (data) => { data.project.background = assetBackground; data.assets = [{ ...embeddedPng, mime: 'image/jpeg' }]; }],
  ] satisfies [string, (data: Awaited<ReturnType<typeof backup>>) => void][])('rejects %s without writing to IndexedDB', async (_label, change) => {
    const data = await backup();
    change(data);
    await expect(restoreProject(file(data))).rejects.toThrow();
    expect(openStorage).not.toHaveBeenCalled();
    expect(saveRestoredProject).not.toHaveBeenCalled();
  });
});

describe('Zod CSP config and WebKit-safe asset storage', () => {
  it('enables Zod 4 jitless mode before schema evaluation so strict CSP never sees eval', () => {
    expect(z.config().jitless).toBe(true);
  });

  it('stores assets as ArrayBuffer + mime (without Blob) and supports backward-compatible Blob reads', async () => {
    const raw = Uint8Array.from(atob(fixturePng), (char) => char.charCodeAt(0));
    const stored: AssetRecord[] = [];
    const store = {
      get: vi.fn(async (id: string) => stored.find((record) => record.id === id)),
      put: vi.fn(async (record: AssetRecord) => {
        stored.push(record);
        return record.id;
      }),
      index: vi.fn(() => ({ get: vi.fn(async () => undefined) })),
    };

    const id = await putAsset(store, {
      hash: 'a'.repeat(64),
      buffer: raw.buffer.slice(0),
      mime: 'image/png',
      width: 1,
      height: 1,
    });

    expect(stored).toHaveLength(1);
    const [record] = stored;
    expect(record.id).toBe(id);
    expect(record.buffer).toBeInstanceOf(ArrayBuffer);
    expect(record.mime).toBe('image/png');
    expect(record.bytes).toBe(raw.byteLength);
    expect('blob' in record).toBe(false);
    expect(usableAsset(record)).toBe(true);
    const reconstructed = assetBlob(record);
    expect(reconstructed).toBeInstanceOf(Blob);
    expect(reconstructed.type).toBe('image/png');
    expect(new Uint8Array(await reconstructed.arrayBuffer())).toEqual(raw);

    const legacyRecord: AssetRecord = {
      id: 'legacy-asset',
      createdAt: 1,
      updatedAt: 1,
      revision: 1,
      deletedAt: null,
      schemaVersion: SCHEMA_VERSION,
      hash: 'b'.repeat(64),
      blob: new Blob([raw], { type: 'image/png' }),
      mime: 'image/png',
      width: 1,
      height: 1,
      bytes: raw.byteLength,
      origin: 'upload',
    };
    expect(usableAsset(legacyRecord)).toBe(true);
    expect(assetBlob(legacyRecord).type).toBe('image/png');
    expect(new Uint8Array(await assetBlob(legacyRecord).arrayBuffer())).toEqual(raw);
  });

  it('falls back to in-memory asset cache when IndexedDB put fails without blocking upload, resolve, or backup', async () => {
    const raw = Uint8Array.from(atob(fixturePng), (char) => char.charCodeAt(0));
    const compressedBlob = new Blob([raw], { type: 'image/png' });
    vi.mocked(compressImage).mockResolvedValueOnce({
      blob: compressedBlob,
      buffer: raw.buffer.slice(0),
      mime: 'image/png',
      hash: 'c'.repeat(64),
      width: 1,
      height: 1,
    });
    vi.mocked(writeStorage).mockRejectedValueOnce(new DOMException('tx-error', 'UnknownError'));
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:memory-fallback');
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const onFallback = vi.fn();

    const ref = await importImage(new File([raw], 'photo.png', { type: 'image/png' }), { onFallback });
    expect(ref).toMatch(/^asset:/);
    expect(onFallback).toHaveBeenCalledOnce();

    await expect(resolveSource(ref)).resolves.toBe('blob:memory-fallback');
    expect(openStorage).not.toHaveBeenCalled();

    const backupBlob = await backupProject({ ...scene, elements: [], background: { type: 'image', value: ref } });
    const parsed = JSON.parse(await backupBlob.text());
    expect(parsed.assets).toHaveLength(1);
    expect(parsed.assets[0]).toMatchObject({ mime: 'image/png', dataBase64: fixturePng });

    releaseSource(ref);
    createUrl.mockRestore();
    revokeUrl.mockRestore();
  });

  it('does not trigger memory fallback when image validation or compression fails', async () => {
    vi.mocked(compressImage).mockRejectedValueOnce(new Error('ບໍ່ຮອງຮັບໄຟລ໌ SVG'));
    const onFallback = vi.fn();
    await expect(
      importImage(new File(['<svg/>'], 'evil.svg', { type: 'image/svg+xml' }), { onFallback }),
    ).rejects.toThrow('SVG');
    expect(onFallback).not.toHaveBeenCalled();
  });
});

const assetBackground = { type: 'image', fit: 'cover', source: { kind: 'asset', assetId: 'photo' } };
const embeddedPng = { id: 'photo', mime: 'image/png', dataBase64: fixturePng };
