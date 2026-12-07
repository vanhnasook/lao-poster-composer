import { Save } from 'lucide-react';
import { useState } from 'react';
import { FACEBOOK_PRESETS } from '../domain/presets';
import type { CanvasPresetId } from '../domain/poster';
import { PosterThumbnail } from './PosterThumbnail';
import { PRESET_LABELS } from './studioPresets';
import type { StudioTemplate } from './types';

const CATEGORIES = [
  { id: 'all', label: 'ທັງໝົດ' },
  { id: 'price', label: 'ຂາຍເຄື່ອງ / ລາຄາ' },
  { id: 'promo', label: 'ໂປຣໂມຊັນ' },
  { id: 'food', label: 'ອາຫານ / ຄາເຟ່' },
  { id: 'hiring', label: 'ຮັບສະໝັກງານ' },
  { id: 'custom', label: 'ຂອງຂ້ອຍ' },
] as const;

export interface TemplateActions {
  templates: readonly StudioTemplate[];
  customTemplates?: readonly StudioTemplate[];
  activeTemplateId?: string | null;
  onLoadTemplate: (id: string) => void;
  onLoadCustomTemplate?: (id: string) => void;
  onSaveTemplate?: () => void | Promise<void>;
}

export function TemplatesPanel({
  templates, customTemplates = [], activeTemplateId, onLoadTemplate, onLoadCustomTemplate, onSaveTemplate,
}: TemplateActions) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const [presetId, setPresetId] = useState<CanvasPresetId | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const entries = [
    ...templates.map((template) => ({ template, category: template.category, load: onLoadTemplate, origin: 'built-in' })),
    ...customTemplates.map((template) => ({ template, category: 'custom', load: onLoadCustomTemplate, origin: 'custom' })),
  ].filter((entry) =>
    (category === 'all' || entry.category === category ||
      (category === 'food' && entry.template.id === 'price-drink-1x1' && entry.origin === 'built-in')) &&
    (presetId === 'all' || entry.template.presetId === presetId));

  async function saveTemplate() {
    setSaving(true);
    setSaveError(false);
    try {
      await onSaveTemplate?.();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="studio-panel-stack">
      <div className="studio-filters">
        <div className="studio-chip-list studio-chip-scroll" role="group" aria-label="ໝວດແມ່ແບບ">
          {CATEGORIES.map(({ id, label }) => (
            <button type="button" className="studio-chip" key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>
              {label}
            </button>
          ))}
        </div>
        <select className="studio-select" aria-label="ຂະໜາດແມ່ແບບ" value={presetId} onChange={(event) => {
          setPresetId(event.currentTarget.value as CanvasPresetId | 'all');
        }}>
          <option value="all">ທຸກຂະໜາດ Facebook</option>
          {FACEBOOK_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>{PRESET_LABELS[preset.id].ratio} · {preset.ratioLabel}</option>
          ))}
        </select>
      </div>

      {onSaveTemplate && (
        <button type="button" className="studio-button" onClick={() => { void saveTemplate(); }} disabled={saving}>
          <Save size={17} aria-hidden="true" />
          {saving ? 'ກຳລັງບັນທຶກ…' : 'ບັນທຶກໂພສນີ້ເປັນແມ່ແບບ'}
        </button>
      )}
      {saveError && <p className="studio-feedback is-error" role="alert">ບັນທຶກແມ່ແບບບໍ່ສຳເລັດ</p>}

      {entries.length === 0 && <p className="studio-empty" role="status">ບໍ່ມີແມ່ແບບໃນຕົວກອງນີ້</p>}
      <div className="studio-template-list">
        {entries.map(({ template, load, origin }) => (
          <button
            type="button"
            className="studio-template-card"
            key={origin + ':' + template.id}
            disabled={!load}
            aria-pressed={template.id === activeTemplateId}
            onClick={() => load?.(template.id)}
          >
            <PosterThumbnail template={template} />
            <span className="studio-template-caption">
              <strong>{template.name}</strong>
              <small>{PRESET_LABELS[template.presetId].ratio}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

