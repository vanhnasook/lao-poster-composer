import { LayoutTemplate, Maximize, Minus, Plus, Redo2, Settings2, Sparkles, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { FACEBOOK_PRESETS } from '../domain/presets';
import type { CanvasPreset, CanvasPresetId } from '../domain/poster';
import { PRESET_LABELS } from './studioPresets';

export function StudioToolbar({
  preset, onChangePreset, exportControls, saveStatus, undo, redo, drawerOpen, drawerId, onOpenDrawer, onAdd, onOpenPrompt, onSettings,
}: {
  preset: CanvasPreset;
  onChangePreset: (id: CanvasPresetId) => void;
  exportControls: ReactNode;
  saveStatus?: ReactNode;
  undo?: () => void;
  redo?: () => void;
  drawerOpen: boolean;
  drawerId: string;
  onOpenDrawer: (trigger: HTMLElement) => void;
  onAdd: (trigger: HTMLElement) => void;
  onOpenPrompt?: (trigger: HTMLElement) => void;
  onSettings?: (trigger: HTMLElement) => void;
}) {
  return (
    <header className="studio-top">
      <div className="studio-wordmark">
        <span className="studio-mark" aria-hidden="true">ລ</span>
        <h1>Lao Poster &amp; Ad Composer</h1>
      </div>
      <div className="studio-top-tools">
        <button type="button" className="studio-icon studio-open-drawer" aria-label="ແມ່ແບບ / Brand Kit"
          aria-controls={drawerId} aria-expanded={drawerOpen} onClick={(event) => onOpenDrawer(event.currentTarget)}>
          <LayoutTemplate size={20} aria-hidden="true" />
        </button>
        <button type="button" className="studio-icon" aria-label="ຍ້ອນຄືນ" title="ຍ້ອນຄືນ" disabled={!undo} onClick={undo}>
          <Undo2 size={19} aria-hidden="true" />
        </button>
        <button type="button" className="studio-icon" aria-label="ເຮັດຊ້ຳ" title="ເຮັດຊ້ຳ" disabled={!redo} onClick={redo}>
          <Redo2 size={19} aria-hidden="true" />
        </button>
        <button type="button" className="studio-button studio-top-add" onClick={(event) => onAdd(event.currentTarget)}>
          <Plus size={19} aria-hidden="true" /> ເພີ່ມ
        </button>
        {onOpenPrompt && (
          <button type="button" className="studio-button studio-prompt-trigger" aria-label="ພິມສ້າງໂປສເຕີ"
            title="ພິມສ້າງໂປສເຕີ" onClick={(event) => onOpenPrompt(event.currentTarget)}>
            <Sparkles size={18} aria-hidden="true" /> <span>ພິມສ້າງໂປສເຕີ</span>
          </button>
        )}
      </div>
      <div className="studio-top-end">
        {saveStatus && <div className="studio-saved" role="status">{saveStatus}</div>}
        <select className="studio-select studio-top-preset" aria-label="ຂະໜາດໂພສ Facebook" title={preset.ratioLabel}
          value={preset.id} onChange={(event) => onChangePreset(event.currentTarget.value as CanvasPresetId)}>
          {FACEBOOK_PRESETS.map((item) => (
            <option key={item.id} value={item.id}>{PRESET_LABELS[item.id].ratio}</option>
          ))}
        </select>
        {onSettings && (
          <button type="button" className="studio-icon studio-top-settings" aria-label="ການຕັ້ງຄ່າ" title="ການຕັ້ງຄ່າ"
            onClick={(event) => onSettings(event.currentTarget)}>
            <Settings2 size={19} aria-hidden="true" />
          </button>
        )}
        <div className="studio-export">{exportControls}</div>
      </div>
    </header>
  );
}

export function StageToolbar({ preset, zoom, isFit, onZoom, onFit, children }: {
  preset: CanvasPreset;
  zoom: number;
  isFit: boolean;
  onZoom: (factor: number) => void;
  onFit: () => void;
  children?: ReactNode;
}) {
  return (
    <footer className="studio-stage-bar">
      <span className="studio-stage-dimensions">{preset.ratioLabel}</span>
      <div className="studio-stage-controls" role="group" aria-label="ການສະແດງໂປສເຕີ">
        {children}
        <button type="button" className="studio-icon" aria-label="ຊູມອອກ" title="ຊູມອອກ" onClick={() => onZoom(1 / 1.25)}>
          <Minus size={18} aria-hidden="true" />
        </button>
        <output aria-label="ລະດັບຊູມ">{Math.round(zoom * 100)}%</output>
        <button type="button" className="studio-icon" aria-label="ຊູມເຂົ້າ" title="ຊູມເຂົ້າ" onClick={() => onZoom(1.25)}>
          <Plus size={18} aria-hidden="true" />
        </button>
        <button type="button" className="studio-icon" aria-label="ພໍດີໜ້າຈໍ" title="ພໍດີໜ້າຈໍ" aria-pressed={isFit} onClick={onFit}>
          <Maximize size={16} aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
}

