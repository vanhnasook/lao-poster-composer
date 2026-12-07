import type { CanvasPreset, PosterElement } from '../types/poster';
import { safeBounds } from './geometry';
import type { Bounds, Guides, ResizeMode } from './geometry';

const sides = ['left', 'right', 'top', 'bottom'] as const;
const resizeModes: { mode: ResizeMode; name: string }[] = [
  { mode: 'resize-e', name: 'ປັບຄວາມກວ້າງ' },
  { mode: 'resize-se', name: 'ປັບຂະໜາດ' },
];

export function SelectionOverlay({ element, height, zoom, onNudgeSize }: {
  element: PosterElement; height: number; zoom: number;
  onNudgeSize: (mode: ResizeMode, x: number, y: number) => void;
}) {
  return <div className="poster-selection-overlay" data-editor-only="true" data-element-id={element.id} style={{
    left: element.x, top: element.y, width: element.width, height, borderWidth: 2 / zoom,
    transform: 'rotate(' + (element.rotation ?? 0) + 'deg)',
  }}>
    {!element.locked && resizeModes.map(({ mode, name }) => {
      const size = 44 / zoom;
      return <button
        type="button" aria-label={name} title={name} key={mode}
        className={'poster-resize-target ' + mode} data-resize-mode={mode}
        onKeyDown={(event) => {
          const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
          const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
          if (!dx && !dy) return;
          event.preventDefault();
          event.stopPropagation();
          onNudgeSize(mode, dx * (event.shiftKey ? 10 : 1), dy * (event.shiftKey ? 10 : 1));
        }}
        style={{
          width: size, height: size, right: -size / 2,
          ...(mode === 'resize-se' ? { bottom: -size / 2 } : { top: '50%', marginTop: -size / 2 }),
        }}
      ><span style={{ width: 14 / zoom, height: 14 / zoom, borderWidth: 2 / zoom }} /></button>;
    })}
  </div>;
}

export function StageGuides({ preset, zoom, visible, guides, warning }: {
  preset: CanvasPreset; zoom: number; visible: boolean; guides: Guides; warning: Bounds | null;
}) {
  const safe = safeBounds(preset);
  return <div data-editor-only="true" aria-hidden="true" className="poster-stage-guides">
    {visible && sides.map((side) => {
      const outside = warning && (side === 'left' || side === 'top' ? warning[side] < safe[side] : warning[side] > safe[side]);
      return <div key={side} className={'poster-safe-side poster-safe-' + side} style={{
        left: safe.left, right: preset.width - safe.right, top: safe.top, bottom: preset.height - safe.bottom,
        borderColor: outside ? '#f59e0b' : '#60a5fa', borderWidth: 1.5 / zoom,
      }} />;
    })}
    {guides.x !== undefined && <div className="poster-snap-x" style={{ left: guides.x, width: 1.5 / zoom }} />}
    {guides.y !== undefined && <div className="poster-snap-y" style={{ top: guides.y, height: 1.5 / zoom }} />}
  </div>;
}
