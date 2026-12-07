import type { BrandKit } from '../domain/brand';
import type { PosterElement } from '../domain/poster';
import { getPreset } from '../domain/presets';
import type { Scene } from '../domain/scene';
import { makeImage, makeText } from './elements';

export function applyBrand(scene: Scene, kit: BrandKit): Scene {
  const preset = getPreset(scene.presetId);
  const contacts = [kit.phone && 'ໂທ ' + kit.phone, kit.whatsapp && 'WhatsApp ' + kit.whatsapp,
    kit.facebook && 'Facebook ' + kit.facebook].filter(Boolean).join(' · ');
  const elements: PosterElement[] = scene.elements.filter(el => !['brand-logo', 'brand-name', 'brand-contact'].includes(el.id))
    .map(el => {
      if (el.type === 'text' && (el.id === 'el-contact' || el.id === 'el-footer') && contacts) {
        return { ...el, text: contacts, letterSpacing: 0, color: '#FFFFFF', backgroundColor: kit.primary };
      }
      if (el.type === 'text' && el.backgroundColor) return { ...el, backgroundColor: kit.accent, color: '#111827' };
      if (el.type === 'shape' && el.id === 'el-price-box') return { ...el, fill: kit.primary };
      return el;
    });
  const margin = Math.ceil(preset.width * 0.05);
  const size = Math.round(Math.min(preset.width, preset.height) * 0.11);
  if (kit.logo) elements.push({ ...makeImage(preset, kit.logo, 'ໂລໂກ້ຮ້ານ'), id: 'brand-logo',
    x: margin, y: margin, width: size, height: size, objectFit: 'contain', shadow: false, borderWidth: 0 });
  if (kit.shopName) {
    const left = margin + (kit.logo ? size + 12 : 0);
    elements.push({ ...makeText(preset, 'body'), id: 'brand-name', name: 'ຊື່ຮ້ານ', text: kit.shopName,
      x: left, y: margin, width: preset.width - left - margin, height: size,
      color: kit.primary, fontSize: 36, fontWeight: 700, textAlign: 'left' });
  }
  if (contacts && !elements.some(el => el.id === 'el-contact' || el.id === 'el-footer')) {
    elements.push({ ...makeText(preset, 'body'), id: 'brand-contact', name: 'ຕິດຕໍ່', text: contacts,
      x: margin, y: preset.height - margin - 96, width: preset.width - 2 * margin, height: 96,
      fontSize: 28, backgroundColor: kit.primary, color: '#FFFFFF', borderRadius: 12 });
  }
  return { ...scene, background: { type: 'solid', value: kit.primary }, elements };
}
