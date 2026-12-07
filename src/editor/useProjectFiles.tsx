import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { getPreset } from '../domain/presets';
import { makeImage } from './elements';
import { updateElement } from './commands';
import { useEditor } from './store';
import { backupProject, importImage, memoryFallbackWarning, restoreProject } from '../storage';

type ImageTarget = { kind: 'image'; id?: string } | { kind: 'background' };
type Notify = (message: string) => void;

function selectedFile(event: ChangeEvent<HTMLInputElement>) {
  const file = event.currentTarget.files?.[0];
  event.currentTarget.value = '';
  return file;
}

export function useProjectFiles(notify: Notify) {
  const imageInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const target = useRef<ImageTarget>({ kind: 'image' });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  async function processFile(action: () => Promise<void>, fallback: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try { await action(); }
    catch (error) {
      if (alive.current) notify(error instanceof Error && /[\u0e80-\u0eff]/u.test(error.message) ? error.message : fallback);
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function chooseImage(destination: ImageTarget) {
    target.current = destination;
    imageInput.current?.click();
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = selectedFile(event);
    if (!file) return;
    const destination = target.current;
    await processFile(async () => {
      const src = await importImage(file, {
        onFallback: () => { if (alive.current) notify(memoryFallbackWarning); },
      });
      if (!alive.current) return;
      const editor = useEditor.getState();
      if (destination.kind === 'background') {
        editor.execute(scene => ({ ...scene, background: { type: 'image', value: src } }));
      } else if (destination.id) {
        editor.execute(updateElement(destination.id, { src, isPlaceholder: false }));
      } else {
        const element = makeImage(getPreset(editor.scene.presetId), src, file.name);
        editor.execute(scene => ({ ...scene, elements: [...scene.elements, element] }));
        editor.select(element.id);
      }
    }, 'ອັບໂຫຼດຮູບບໍ່ສຳເລັດ');
  }

  async function backup() {
    await processFile(async () => {
      const data = await backupProject(useEditor.getState().scene);
      const url = URL.createObjectURL(data);
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'poster.laoposter.json';
        link.click();
      } finally { window.setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    }, 'ສ້າງໄຟລ໌ສຳຮອງບໍ່ສຳເລັດ');
  }

  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = selectedFile(event);
    if (!file) return;
    await processFile(async () => {
      const restored = await restoreProject(file);
      if (!alive.current) return;
      useEditor.getState().execute(() => restored);
      useEditor.getState().select(null);
      notify('ເປີດໄຟລ໌ສຳຮອງແລ້ວ');
    }, 'ເປີດໄຟລ໌ບໍ່ໄດ້ · ກວດເບິ່ງໄຟລ໌ .laoposter.json');
  }

  return { chooseImage, backup, restore: () => backupInput.current?.click(), busy, inputs: <>
    <input hidden type="file" aria-label="ອັບໂຫຼດຮູບ" ref={imageInput} accept="image/png,image/jpeg,image/webp" onChange={upload}/>
    <input hidden type="file" aria-label="ເປີດໄຟລ໌ສຳຮອງ" ref={backupInput} accept=".laoposter.json,application/json" onChange={restore}/>
  </> };
}
