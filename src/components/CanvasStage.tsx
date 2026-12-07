import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { CanvasPreset, PosterBackground, PosterElement } from '../types/poster';
import { layoutText } from '../text/layoutText';
import { PLACEHOLDER_QR_SVG } from '../utils/defaultImages';
import { elementBounds, resizeElement } from '../canvas/geometry';
import { PosterBackgroundView, PosterContent } from '../canvas/PosterContent';
import { SelectionOverlay, StageGuides } from '../canvas/StageOverlays';
import { InlineTextEditor, MobileTextSheet } from '../canvas/TextEditors';
import { useStageGestures } from '../canvas/useStageGestures';
import '../canvas/stage.css';

export interface CanvasStageProps {
  preset: CanvasPreset;
  background: PosterBackground;
  elements: readonly PosterElement[];
  selectedId: string | null;
  zoom: number;
  exportRef: RefObject<HTMLDivElement | null>;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<PosterElement>, commitHistory?: boolean) => void;
  onQuickReplaceImage: (id: string) => void;
  onCommitGesture: () => void;
  onCancelGesture: () => void;
  showSafeZone: boolean;
  closeEditToken: number;
  onZoomChange?: (zoom: number) => void;
  editTextRequest?: { id: string; nonce: number };
}

function useTextLayout() {
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const invalidate = () => { if (active) setFontRevision((value) => value + 1); };
    document.fonts.addEventListener('loadingdone', invalidate);
    document.fonts.addEventListener('loadingerror', invalidate);
    void document.fonts.ready.then(invalidate);
    return () => {
      active = false;
      document.fonts.removeEventListener('loadingdone', invalidate);
      document.fonts.removeEventListener('loadingerror', invalidate);
    };
  }, []);
  const cachedLayout = useMemo(() => ({ fontRevision, elements: new WeakMap<PosterElement, ReturnType<typeof layoutText>>() }), [fontRevision]);
  return (element: PosterElement) => {
    if (element.type !== 'text') return undefined;
    let layout = cachedLayout.elements.get(element);
    if (!layout) {
      layout = layoutText(element);
      cachedLayout.elements.set(element, layout);
    }
    return layout;
  };
}

export function CanvasStage(props: CanvasStageProps) {
  const {
    preset, background, elements, selectedId, zoom, exportRef, onSelect, onUpdateElement,
    onQuickReplaceImage, onCommitGesture, onCancelGesture, showSafeZone, closeEditToken,
    onZoomChange, editTextRequest,
  } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<{ id: string; mobile: boolean } | null>(null);
  const activeEdit = useRef<{ id: string; original: string; value: string; changed: boolean } | null>(null);
  const processedClose = useRef(closeEditToken);
  const processedEdit = useRef<number>(undefined);
  const layoutOf = useTextLayout();
  const heightOf = (element: PosterElement) => layoutOf(element)?.height ?? element.height;
  const selected = elements.find((element) => element.id === selectedId);
  const edited = elements.find((element) => element.id === editing?.id);

  function finishEdit(commit: boolean) {
    const active = activeEdit.current;
    activeEdit.current = null;
    setEditing(null);
    if (!active?.changed) return;
    if (commit && active.value !== active.original) onCommitGesture();
    else onCancelGesture();
  }

  function openEditor(element: PosterElement, touch: boolean) {
    if (element.type !== 'text' || element.locked || activeEdit.current?.id === element.id) return;
    if (activeEdit.current) finishEdit(true);
    const mobile = touch || matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    activeEdit.current = { id: element.id, original: element.text, value: element.text, changed: false };
    onSelect(element.id);
    setEditing({ id: element.id, mobile });
  }

  function updateText(value: string) {
    const active = activeEdit.current;
    if (!active || active.value === value) return;
    active.value = value;
    active.changed = true;
    onUpdateElement(active.id, { text: value }, false);
  }

  const gestures = useStageGestures({
    preset, zoom, elements, viewport, heightOf, onUpdateElement, onCommitGesture, onCancelGesture, onZoomChange,
    onSelect(id) {
      if (activeEdit.current && activeEdit.current.id !== id) finishEdit(true);
      onSelect(id);
    },
    onOpen(element, touch) {
      if (element.type === 'image' && !element.locked) onQuickReplaceImage(element.id);
      else openEditor(element, touch);
    },
  });

  useLayoutEffect(() => {
    if (processedClose.current !== closeEditToken || activeEdit.current && activeEdit.current.id !== selectedId) {
      processedClose.current = closeEditToken;
      if (activeEdit.current) finishEdit(true);
    }
    if (editTextRequest && processedEdit.current !== editTextRequest.nonce) {
      processedEdit.current = editTextRequest.nonce;
      const element = elements.find((item) => item.id === editTextRequest.id);
      if (element) openEditor(element, true);
    }
  });

  const scale = gestures.zoom;
  const warning = selected && (selected.type === 'text' ||
    (selected.type === 'image' && (selected.src === PLACEHOLDER_QR_SVG || selected.name === 'QR · BCEL One')))
    ? elementBounds(selected, heightOf(selected)) : null;
  const editable = edited?.type === 'text' ? edited : null;

  return <>
    <div
      ref={viewport}
      className="canvas-viewport poster-stage-viewport"
      onPointerDown={(event) => {
        if (activeEdit.current && !(event.target instanceof Element && event.target.closest('textarea, [data-stage-control]'))) {
          finishEdit(true);
        }
        gestures.onPointerDown(event);
      }}
      onPointerMove={gestures.onPointerMove}
      onPointerUp={gestures.onPointerUp}
      onPointerCancel={gestures.onPointerCancel}
      onLostPointerCapture={gestures.onPointerCancel}
      onWheel={(event) => {
        if (!event.ctrlKey && !event.metaKey) gestures.panBy(-event.deltaX, -event.deltaY);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.target === viewport.current) gestures.cancel();
      }}
    >
      <div className="canvas-scaled-wrapper" style={{
        width: preset.width * scale, height: preset.height * scale,
        transform: 'translate(calc(-50% + ' + gestures.pan.x + 'px), calc(-50% + ' + gestures.pan.y + 'px))',
      }}>
        <div ref={exportRef} className="poster-artboard" lang="lo" style={{
          width: preset.width, height: preset.height, transform: 'scale(' + scale + ')',
          background: background.type === 'image' ? undefined : background.value,
        }}>
          <PosterBackgroundView background={background} />
          {elements.map((element) => {
            const layout = layoutOf(element);
            const inline = editing?.id === element.id && !editing.mobile;
            return <div
              key={element.id} className="poster-element" data-element-id={element.id}
              style={{
                left: element.x, top: element.y, width: element.width, height: layout?.height ?? element.height,
                opacity: element.opacity ?? 1, transform: element.rotation ? 'rotate(' + element.rotation + 'deg)' : undefined,
                cursor: element.locked ? 'default' : 'move',
              }}
              onDoubleClick={(event) => {
                if (event.target instanceof Element && event.target.closest('[data-stage-control], textarea')) return;
                if (element.type === 'text') openEditor(element, false);
              }}
            >
              <PosterContent element={element} layout={layout} editing={inline}
                onQuickReplace={() => onQuickReplaceImage(element.id)} />
              {inline && layout && editable && <InlineTextEditor element={editable} layout={layout} key={element.id}
                onChange={updateText} onClose={() => finishEdit(true)} onCancel={() => finishEdit(false)} />}
            </div>;
          })}
          {selected && editing?.id !== selected.id && <SelectionOverlay
            element={selected} height={heightOf(selected)} zoom={scale}
            onNudgeSize={(mode, x, y) => onUpdateElement(selected.id, resizeElement(selected, mode, { x, y }), true)}
          />}
          <StageGuides preset={preset} zoom={scale} visible={showSafeZone || gestures.dragging}
            guides={gestures.guides} warning={warning} />
        </div>
      </div>
    </div>
    {editing?.mobile && editable && <MobileTextSheet element={editable} key={editing.id}
      onChange={updateText} onClose={() => finishEdit(true)} onCancel={() => finishEdit(false)} />}
  </>;
}
