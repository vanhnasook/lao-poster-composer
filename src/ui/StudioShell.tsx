import { LayoutTemplate, Plus, Scan, Settings2, SlidersHorizontal, SwatchBook } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { CanvasPreset, CanvasPresetId, PosterElement } from '../domain/poster';
import { FACEBOOK_PRESETS } from '../domain/presets';
import { BrandKitPanel, type BrandKitActions } from './BrandKitPanel';
import { StudioPanelHeading } from './StudioPanelHeading';
import { StageToolbar, StudioToolbar } from './StudioToolbar';
import { AddPanel, QuickPill, type SelectionActions } from './StudioTools';
import { TemplatesPanel, type TemplateActions } from './TemplatesPanel';
import { useStageFit } from './useStageFit';
import '../App.css';

export interface StudioShellProps extends BrandKitActions, TemplateActions, SelectionActions {
  preset: CanvasPreset;
  onChangePreset: (id: CanvasPresetId) => void;
  renderStage: (zoom: number, setZoom: (zoom: number) => void) => ReactNode;
  inspector: ReactNode;
  canvasInspector?: ReactNode;
  settings?: ReactNode;
  exportControls: ReactNode;
  undo?: () => void;
  redo?: () => void;
  saveStatus?: ReactNode;
  stageTools?: ReactNode;
  addTools?: ReactNode;
  onAddBadge: (label: string) => void;
  onAddQr: () => void;
  onOpenPrompt?: () => void;
  selectedElement?: PosterElement | null;
}

const MOBILE_TOOLS = [
  { id: 'templates', label: 'ແມ່ແບບ', icon: LayoutTemplate },
  { id: 'add', label: 'ເພີ່ມ', icon: Plus },
  { id: 'edit', label: 'ແກ້ໄຂ', icon: SlidersHorizontal },
  { id: 'brand', label: 'ຮ້ານ', icon: SwatchBook },
  { id: 'canvas', label: 'ຂະໜາດ', icon: Scan },
] as const;

type Panel = typeof MOBILE_TOOLS[number]['id'] | 'settings';
const PANEL_TITLES: Record<Panel, string> = {
  templates: 'ແມ່ແບບ', brand: 'Brand Kit', add: 'ເພີ່ມອົງປະກອບ',
  settings: 'ການຕັ້ງຄ່າ', edit: 'ແກ້ໄຂ', canvas: 'ຂະໜາດໂພສ Facebook',
};
const MOBILE = '(max-width: 767px)';
const COMPACT = '(max-width: 1199px)';

function subscribeToMobile(listener: () => void) {
  const media = window.matchMedia(MOBILE);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function StudioShell(props: StudioShellProps) {
  const {
    preset, renderStage, inspector, canvasInspector, settings, exportControls, saveStatus, stageTools, addTools,
    onChangePreset, undo, redo, onAddBadge, onAddQr, onOpenPrompt, selectedElement, onEditText, onReplaceImage,
    onMoveLayer, onDuplicateElement, onDeleteElement, onLoadTemplate, onLoadCustomTemplate,
  } = props;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [library, setLibrary] = useState<'templates' | 'brand'>('templates');
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pendingFocus = useRef(false);
  const id = useId();
  const mobile = useSyncExternalStore(subscribeToMobile, () => window.matchMedia(MOBILE).matches, () => false);
  const { fitArea, zoom, setZoom, isFit, fit, changeZoom } = useStageFit(preset);

  const libraryOpen = panel === 'templates' || panel === 'brand';
  const auxOpen = panel === 'add' || panel === 'settings';
  const inspectOpen = panel === 'edit' || panel === 'canvas';
  const canvasOpen = mobile && panel === 'canvas';
  const inspectorType = canvasOpen ? 'canvas' : 'edit';
  const inspectorContent = canvasOpen || !selectedElement ? canvasInspector ?? (!selectedElement ? inspector : null) : inspector;

  function closePanel() {
    setPanel(null);
    const target = opener.current;
    requestAnimationFrame(() => { if (target?.isConnected) target.focus(); });
  }

  function openPanel(next: Panel, trigger: HTMLElement) {
    if (next === panel) {
      closePanel();
      return;
    }
    opener.current = trigger;
    pendingFocus.current = true;
    setExpanded(next === 'templates' || next === 'brand' || next === 'add');
    if (next === 'templates' || next === 'brand') setLibrary(next);
    setPanel(next);
  }

  useEffect(() => {
    if (!panel || !pendingFocus.current) return;
    root.current?.querySelector<HTMLElement>('[data-studio-panel="' + panel + '"] h2')?.focus();
    pendingFocus.current = false;
  }, [panel]);

  function selectPreset(next: CanvasPresetId) {
    if (next === preset.id) return;
    fit();
    onChangePreset(next);
  }

  function loadTemplate(load: (id: string) => void, templateId: string) {
    fit();
    load(templateId);
    if (window.matchMedia(COMPACT).matches) closePanel();
  }

  function editSelection(trigger: HTMLElement) {
    if (!selectedElement) return;
    if (selectedElement.type === 'text' && onEditText) onEditText(selectedElement.id);
    else if (selectedElement.type === 'image' && onReplaceImage) onReplaceImage(selectedElement.id);
    else if (mobile) openPanel('edit', trigger);
    else root.current?.querySelector<HTMLElement>('.studio-inspector h2')?.focus();
  }

  return (
    <div className="adaptive-studio" ref={root} onKeyDown={(event) => {
      if (event.key === 'Escape' && panel && !event.defaultPrevented) closePanel();
    }}>
      <StudioToolbar preset={preset} onChangePreset={selectPreset} exportControls={exportControls}
        saveStatus={saveStatus} undo={undo} redo={redo} drawerOpen={libraryOpen} drawerId={id + '-library'}
        onOpenDrawer={(trigger) => openPanel(library, trigger)} onAdd={(trigger) => openPanel('add', trigger)}
        onOpenPrompt={onOpenPrompt ? () => { setPanel(null); onOpenPrompt(); } : undefined}
        onSettings={settings ? (trigger) => openPanel('settings', trigger) : undefined} />
      <div className="studio-workspace">
        <aside className="studio-panel studio-library" id={id + '-library'} aria-labelledby={id + '-library-title'}
          data-studio-panel={library} data-open={libraryOpen} data-expanded={libraryOpen && expanded}>
          <StudioPanelHeading id={id + '-library-title'} title={PANEL_TITLES[library]} expanded={expanded}
            onClose={closePanel} onToggleDetent={() => setExpanded(!expanded)} />
          <div className="studio-library-tabs" role="group" aria-label="ແມ່ແບບ ແລະ Brand Kit">
            <button type="button" className="studio-button" aria-pressed={library === 'templates'} onClick={() => {
              setLibrary('templates');
              if (libraryOpen) setPanel('templates');
            }}>ແມ່ແບບ</button>
            <button type="button" className="studio-button" aria-pressed={library === 'brand'} onClick={() => {
              setLibrary('brand');
              if (libraryOpen) setPanel('brand');
            }}>Brand Kit</button>
          </div>
          <div className="studio-panel-body" hidden={library !== 'templates'}>
            <TemplatesPanel {...props}
              onLoadTemplate={(templateId) => loadTemplate(onLoadTemplate, templateId)}
              onLoadCustomTemplate={onLoadCustomTemplate && ((templateId) => loadTemplate(onLoadCustomTemplate, templateId))} />
          </div>
          <div className="studio-panel-body" hidden={library !== 'brand'}>
            <BrandKitPanel {...props} />
          </div>
        </aside>

        <main className="studio-stage" aria-label="ພື້ນທີ່ແຕ່ງໂປສເຕີ">
          <div className="studio-stage-backdrop">
            <div className="studio-stage-fit" ref={fitArea}>
              <div className="studio-stage-scroll">
                {renderStage(zoom, setZoom)}
              </div>
            </div>
            {selectedElement && !auxOpen && !(mobile && (libraryOpen || inspectOpen)) && (
              <QuickPill element={selectedElement} onEdit={editSelection}
                onMoveLayer={onMoveLayer} onDuplicateElement={onDuplicateElement} onDeleteElement={onDeleteElement} />
            )}
          </div>
          <StageToolbar preset={preset} zoom={zoom} isFit={isFit} onZoom={changeZoom} onFit={fit}>
            {stageTools}
            {settings && <button type="button" className="studio-icon studio-mobile-settings" aria-label={PANEL_TITLES.settings}
              onClick={(event) => openPanel('settings', event.currentTarget)}>
              <Settings2 size={18} aria-hidden="true" />
            </button>}
          </StageToolbar>
        </main>

        <section className="studio-panel studio-inspector" id={id + '-inspect'} aria-labelledby={id + '-inspector-title'}
          data-studio-panel={inspectorType} data-open={inspectOpen} data-expanded={inspectOpen && expanded}>
          <StudioPanelHeading id={id + '-inspector-title'} title={canvasOpen || !selectedElement ? PANEL_TITLES.canvas : selectedElement.name}
            expanded={expanded} onClose={closePanel} onToggleDetent={() => setExpanded(!expanded)} />
          <div className="studio-panel-body" key={inspectorType}>
            {canvasOpen && selectedElement && !canvasInspector && (
              <div className="studio-panel-stack">
                {FACEBOOK_PRESETS.map((item) => (
                  <button type="button" className="studio-button studio-preset-choice" key={item.id}
                    aria-pressed={preset.id === item.id} onClick={() => selectPreset(item.id)}>
                    <span>{item.name}</span><small>{item.ratioLabel}</small>
                  </button>
                ))}
              </div>
            )}
            {inspectorContent}
          </div>
        </section>

        {auxOpen && (
          <section className="studio-panel studio-aux" id={id + '-aux'} aria-labelledby={id + '-aux-title'}
            data-studio-panel={panel} data-open="true" data-expanded={expanded}>
            <StudioPanelHeading id={id + '-aux-title'} title={PANEL_TITLES[panel]} expanded={expanded}
              onClose={closePanel} onToggleDetent={() => setExpanded(!expanded)} />
            <div className="studio-panel-body">
              {panel === 'settings' ? settings : (
                <AddPanel tools={addTools} onUseTool={closePanel}
                  onAddBadge={(label) => { onAddBadge(label); closePanel(); }}
                  onAddQr={() => { onAddQr(); closePanel(); }}
                  onOpenPrompt={onOpenPrompt ? () => { setPanel(null); onOpenPrompt(); } : undefined} />
              )}
            </div>
          </section>
        )}
      </div>
      <nav className="studio-mobile-nav" aria-label="ເຄື່ອງມືແຕ່ງໂປສເຕີ">
        {MOBILE_TOOLS.map(({ id: tool, label, icon: Icon }) => (
          <button type="button" key={tool} aria-expanded={panel === tool}
            aria-controls={id + (tool === 'add' ? '-aux' : tool === 'edit' || tool === 'canvas' ? '-inspect' : '-library')}
            onClick={(event) => openPanel(tool, event.currentTarget)}>
            <Icon size={20} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

