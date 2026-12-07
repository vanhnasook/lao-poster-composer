import { useEffect, useState } from 'react';
import { EMPTY_BRAND, type BrandKit } from '../domain/brand';
import type { PosterTemplate } from '../domain/poster';
import { POSTER_TEMPLATES } from '../data/templates';
import { useEditor } from './store';
import { applyBrand } from './brand';
import { getExportEngine, importImage, listCustomTemplates, loadBrandKit,
  memoryFallbackWarning, saveBrandKit, saveCustomTemplate, setExportEngine } from '../storage';

export function useLibrary(notify: (message: string) => void) {
  const [brand, setBrand] = useState(EMPTY_BRAND);
  const [custom, setCustom] = useState<PosterTemplate[]>([]);
  const [engine, setEngine] = useState<'canvas' | 'html'>('canvas');
  useEffect(() => {
    let alive = true;
    const warn = () => { if (alive) notify('ອ່ານຄ່າທີ່ບັນທຶກໄວ້ບໍ່ໄດ້'); };
    loadBrandKit().then(value => { if (alive && value) setBrand(value); }).catch(warn);
    listCustomTemplates().then(value => { if (alive) setCustom(value); }).catch(warn);
    getExportEngine().then(value => { if (alive) setEngine(value ?? 'canvas'); }).catch(warn);
    return () => { alive = false; };
  }, [notify]);

  async function changeEngine(value: 'canvas' | 'html') {
    try { await setExportEngine(value); setEngine(value); }
    catch { notify('ບັນທຶກການຕັ້ງຄ່າບໍ່ໄດ້'); }
  }
  async function saveBrand(value: BrandKit) {
    await saveBrandKit(value);
    setBrand(value);
  }
  async function saveTemplate(name: string) {
    const scene = useEditor.getState().scene;
    const source = [...POSTER_TEMPLATES, ...custom].find(t => t.id === scene.activeTemplateId);
    const template: PosterTemplate = { id: crypto.randomUUID(), name: name.trim(), presetId: scene.presetId,
      background: scene.background, elements: scene.elements, category: source?.category ?? 'promo',
      badgeText: 'ຂອງຂ້ອຍ', accentColor: source?.accentColor ?? brand.accent };
    if (!template.name) throw new Error('ກະລຸນາໃສ່ຊື່ Template');
    await saveCustomTemplate(template);
    setCustom(previous => [...previous, template]);
  }
  const uploadLogo = (file: File) => importImage(file, {
    origin: 'logo',
    onFallback: () => notify(memoryFallbackWarning),
  });
  return { custom, brand, saveBrand, uploadLogo, engine, changeEngine,
    applyBrand: (value: BrandKit) => useEditor.getState().execute(scene => applyBrand(scene, value)),
    templates: [...POSTER_TEMPLATES, ...custom], saveTemplate };
}
