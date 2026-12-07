import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Scan, Square, Tag, Type } from 'lucide-react';
import { ConnectedStage, LiveInspector } from './editor/ConnectedStage';
import { InspectorPanel } from './components/InspectorPanel';
import { POSTER_TEMPLATES } from './data/templates';
import { getPreset } from './domain/presets';
import type { CanvasPresetId, PosterBackground } from './domain/poster';
import { useEditor } from './editor/store';
import { useActions } from './editor/useActions';
import { useKeyboard } from './editor/useKeyboard';
import { draftLabels, useDraft } from './editor/useDraft';
import { useLibrary } from './editor/useLibrary';
import { useProjectFiles } from './editor/useProjectFiles';
import { useExport } from './editor/useExport';
import { ProjectSettings, SaveImageDialog } from './editor/ProjectControls';
import { INTENT_LABELS, type ParsedPrompt } from './prompt';
import type { Scene } from './domain/scene';
import { PromptComposerDialog, StudioShell } from './ui';
import './editor/feedback.css';

export function App() {
  const editor = useEditor.getState();
  // Stage and inspector subscribe to live coordinates; library and shell observe committed edits.
  const scene = useEditor(state => state.gestureStart ?? state.scene);
  const selectedId = useEditor(state => state.selectedId);
  const revision = useEditor(state => state.revision);
  const preset = getPreset(scene.presetId);
  const selected = scene.elements.find(el => el.id === selectedId) ?? null;
  const [safeZone, setSafeZone] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [editRequest, setEditRequest] = useState<{ id: string; nonce: number }>();
  const [toast, setToast] = useState<{ text: string; undoRevision?: number }>();
  const notify = useCallback((text: string) => setToast({ text }), []);
  const actions = useActions();
  const library = useLibrary(notify);
  const files = useProjectFiles(notify);
  const output = useExport(library.engine, notify);
  const status = useDraft();
  useKeyboard();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const nameDialog = useRef<HTMLDialogElement>(null);

  function changePreset(id: CanvasPresetId) {
    if (id === scene.presetId) return;
    actions.changePreset(id);
    setToast({ text: 'ປັບໂປສເຕີເປັນ ' + getPreset(id).ratioLabel + ' ແລ້ວ', undoRevision: useEditor.getState().revision });
  }
  function loadTemplate(id: string) {
    const template = library.templates.find(item => item.id === id);
    if (template) actions.loadTemplate(template);
  }
  function applyPromptScene(nextScene: Scene, parsed: ParsedPrompt) {
    editor.execute(() => nextScene);
    editor.select(null);
    setPromptOpen(false);
    const ratio = getPreset(nextScene.presetId).ratioLabel;
    const text = parsed.unsupportedSizeNote
      ? 'ສ້າງໂປສເຕີແລ້ວ (' + ratio + ') · ' + parsed.unsupportedSizeNote
      : 'ສ້າງໂປສເຕີ ' + INTENT_LABELS[parsed.intent] + ' (' + ratio + ') ແລ້ວ';
    setToast({ text, undoRevision: useEditor.getState().revision });
  }
  const replaceImage = (id: string) => files.chooseImage({ kind: 'image', id });
  const inspect = {
    preset, background: scene.background, onChangePreset: changePreset,
    onChangeBackground: (background: PosterBackground) => editor.execute(current => ({ ...current, background })),
    onUploadBackground: () => files.chooseImage({ kind: 'background' }),
    onUpdateElement: actions.update, onCommitGesture: editor.commitGesture, onReplaceImage: replaceImage,
    onMoveLayer: actions.moveLayer, onCenterHorizontal: actions.center,
    onDuplicateElement: actions.duplicate, onDeleteElement: actions.remove,
  };

  return <>
    <StudioShell preset={preset} onChangePreset={changePreset} templates={POSTER_TEMPLATES}
      customTemplates={library.custom} activeTemplateId={scene.activeTemplateId}
      onLoadTemplate={loadTemplate} onLoadCustomTemplate={loadTemplate}
      onSaveTemplate={() => nameDialog.current?.showModal()}
      brandKit={library.brand} onSaveBrandKit={library.saveBrand} onApplyBrandKit={library.applyBrand}
      onUploadLogo={library.uploadLogo} undo={editor.past.length ? editor.undo : undefined}
      redo={editor.future.length ? editor.redo : undefined} saveStatus={draftLabels[status]}
      selectedElement={selected} onEditText={id => setEditRequest(old => ({ id, nonce: (old?.nonce ?? 0) + 1 }))}
      onReplaceImage={replaceImage} onAddBadge={actions.addBadge} onAddQr={actions.addQr}
      onOpenPrompt={() => setPromptOpen(true)}
      onMoveLayer={actions.moveLayer} onDuplicateElement={actions.duplicate} onDeleteElement={actions.remove}
      inspector={<LiveInspector {...inspect}/>}
      canvasInspector={<InspectorPanel {...inspect} selectedElement={null}/>}
      settings={<ProjectSettings engine={library.engine} onEngine={library.changeEngine}
        backup={files.backup} restore={files.restore} status={status}/>}
      stageTools={<button className="studio-icon" aria-label="ຂອບປອດໄພ 5%" title="ຂອບປອດໄພ 5%" aria-pressed={safeZone}
        onClick={() => setSafeZone(current => !current)}><Scan size={18}/></button>}
      addTools={<>
        <button onClick={() => actions.addText('headline')}><Type/> ຫົວຂໍ້</button>
        <button onClick={() => actions.addText('body')}><Type/> ຂໍ້ຄວາມ</button>
        <button onClick={() => actions.addText('price')}><Tag/> ປ້າຍລາຄາ</button>
        <button onClick={() => files.chooseImage({ kind: 'image' })}><ImagePlus/> ອັບໂຫຼດຮູບ</button>
        <button onClick={actions.addShape}><Square/> ກອບສີ</button>
      </>}
      exportControls={<>
        <select className="format-select" aria-label="ຮູບແບບໄຟລ໌ຮູບ" value={output.format}
          onChange={e => output.setFormat(e.target.value === 'jpg' ? 'jpg' : 'png')}>
          <option value="png">PNG</option><option value="jpg">JPG</option>
        </select>
        <button className="export-btn" aria-label="ດາວໂຫຼດຮູບ" onClick={output.download} disabled={output.busy}>
          <Download size={16}/><span>{output.busy ? 'ກຳລັງສ້າງຮູບ…' : 'ດາວໂຫຼດຮູບ'}</span>
        </button>
      </>}
      renderStage={(zoom, setZoom) => <ConnectedStage
        zoom={zoom} onZoomChange={setZoom} exportRef={output.node}
        onSelect={editor.select} onUpdateElement={actions.update} onQuickReplaceImage={replaceImage}
        onCommitGesture={editor.commitGesture} onCancelGesture={editor.cancelGesture} showSafeZone={safeZone}
        closeEditToken={output.closeEditToken} editTextRequest={editRequest}/>}
    />
    {files.inputs}
    <dialog ref={nameDialog} className="template-name-dialog" aria-label="ບັນທຶກແມ່ແບບ">
      <form className="studio-panel-stack" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const name = String(new FormData(form).get('name') ?? '');
        nameDialog.current?.close();
        try { await library.saveTemplate(name); form.reset(); notify('ບັນທຶກແມ່ແບບແລ້ວ'); }
        catch { notify('ບັນທຶກແມ່ແບບບໍ່ໄດ້'); }
      }}>
        <label className="studio-field">ຊື່ແມ່ແບບ<input autoFocus required name="name" maxLength={100}/></label>
        <button className="studio-button studio-button-primary">ບັນທຶກ</button>
        <button className="studio-button" type="button" onClick={() => nameDialog.current?.close()}>ຍົກເລີກ</button>
      </form>
    </dialog>
    {(files.busy || status === 'loading' || status === 'unavailable') && <div className="editor-busy" role="status">
      <span>{files.busy ? 'ກຳລັງປະມວນຜົນໄຟລ໌…' : draftLabels[status]}
        {status === 'unavailable' && <button onClick={() => window.dispatchEvent(new Event('retry-draft'))}>ລອງອີກຄັ້ງ</button>}
      </span>
    </div>}
    <PromptComposerDialog
      open={promptOpen}
      initialPresetId={scene.presetId}
      brandKit={library.brand}
      onClose={() => setPromptOpen(false)}
      onGenerate={applyPromptScene}
    />
    {output.modal && <SaveImageDialog url={output.modal} close={output.closeModal}/>}
    {toast && <div className="toast-banner" role="status">{toast.text}
      {toast.undoRevision === revision && <button onClick={() => { editor.undo(); setToast(undefined); }}>ຍ້ອນຄືນ</button>}
    </div>}
  </>;
}

export default App;
