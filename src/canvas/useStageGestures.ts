import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { CanvasPreset, PosterElement } from '../types/poster';
import { moveElement, resizeElement } from './geometry';
import type { Guides, Point, ResizeMode } from './geometry';

type ElementGesture = {
  pointer: number;
  mode: 'move' | ResizeMode;
  element: PosterElement;
  height: number;
  start: Point;
  moved: boolean;
  dirty: boolean;
  lastPatch: Partial<PosterElement>;
};
type Pinch = { distance: number; zoom: number; anchor: Point };
type LastTap = { point: Point; time: number; id: string; touch: boolean };

interface Options {
  preset: CanvasPreset;
  zoom: number;
  viewport: RefObject<HTMLDivElement | null>;
  elements: readonly PosterElement[];
  heightOf: (element: PosterElement) => number;
  onSelect: (id: string | null) => void;
  onOpen: (element: PosterElement, touch: boolean) => void;
  onUpdateElement: (id: string, patch: Partial<PosterElement>, commitHistory?: boolean) => void;
  onCommitGesture: () => void;
  onCancelGesture: () => void;
  onZoomChange?: (zoom: number) => void;
}

const ZERO = { x: 0, y: 0 };
const point = (event: ReactPointerEvent): Point => ({ x: event.clientX, y: event.clientY });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const subtract = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });

function constrainPan(pan: Point, viewport: DOMRect, preset: CanvasPreset, zoom: number): Point {
  const cap = (value: number, size: number, frame: number) => {
    const limit = Math.max(0, (size * zoom - frame) / 2 + 20);
    return Math.max(-limit, Math.min(limit, value));
  };
  return { x: cap(pan.x, preset.width, viewport.width), y: cap(pan.y, preset.height, viewport.height) };
}

export function useStageGestures(options: Options) {
  const {
    preset, zoom, viewport, elements, heightOf, onSelect, onOpen,
    onUpdateElement, onCommitGesture, onCancelGesture, onZoomChange,
  } = options;
  const [guides, setGuides] = useState<Guides>({});
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState({ preset: preset.id, baseZoom: zoom, zoom, pan: ZERO });
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<ElementGesture | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const pinchSequence = useRef(false);
  const tap = useRef<LastTap | null>(null);
  const panGesture = useRef<{ pointer: number; start: Point; pan: Point } | null>(null);
  const lastSnap = useRef<Guides>({});
  const controlled = Boolean(onZoomChange);
  const followsPinch = view.preset === preset.id &&
    (view.baseZoom === zoom || (controlled && Math.abs(view.zoom - zoom) < 0.00001));
  const displayZoom = followsPinch && !controlled ? view.zoom : zoom;
  const pan = followsPinch ? view.pan : ZERO;

  function setPan(next: Point, nextZoom = displayZoom) {
    const rect = viewport.current?.getBoundingClientRect();
    if (!rect) return;
    setView({ preset: preset.id, baseZoom: zoom, zoom: nextZoom, pan: constrainPan(next, rect, preset, nextZoom) });
  }

  function finishElement(commit: boolean) {
    const active = gesture.current;
    gesture.current = null;
    setGuides({});
    setDragging(false);
    lastSnap.current = {};
    if (!active?.dirty) return;
    const original = Object.entries(active.lastPatch).every(([key, value]) =>
      active.element[key as keyof PosterElement] === value);
    if (commit && !original) onCommitGesture?.();
    else onCancelGesture?.();
  }

  function beginPinch() {
    const [a, b] = [...pointers.current.values()];
    const rect = viewport.current?.getBoundingClientRect();
    if (!a || !b || !rect) return;
    const center = midpoint(a, b);
    pinchSequence.current = true;
    tap.current = null;
    panGesture.current = null;
    finishElement(false);
    pinch.current = {
      distance: Math.max(1, distance(a, b)),
      zoom: displayZoom,
      anchor: { x: (center.x - rect.left - rect.width / 2 - pan.x) / displayZoom,
        y: (center.y - rect.top - rect.height / 2 - pan.y) / displayZoom },
    };
  }

  function targetFor(event: ReactPointerEvent) {
    const node = event.target instanceof Element ? event.target : null;
    return elements.find((item) => item.id === node?.closest<HTMLElement>('[data-element-id]')?.dataset.elementId);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target instanceof Element &&
      event.target.closest('textarea, [data-stage-control]'))) return;
    const at = point(event);
    if (event.pointerType === 'touch') {
      pointers.current.set(event.pointerId, at);
      event.currentTarget.setPointerCapture(event.pointerId);
      if (pointers.current.size === 2) beginPinch();
      if (pinchSequence.current) return;
    }
    if (!event.isPrimary && event.pointerType !== 'touch') return;

    const element = targetFor(event);
    if (!element) {
      if (event.pointerType === 'touch') panGesture.current = { pointer: event.pointerId, start: at, pan };
      onSelect(null);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelect(element.id);
    const target = event.target as Element;
    const mode = target.closest<HTMLElement>('[data-resize-mode]')?.dataset.resizeMode as ResizeMode | undefined;
    gesture.current = { pointer: event.pointerId, mode: mode ?? 'move', element,
      height: heightOf(element), start: at, moved: false, dirty: false, lastPatch: {} };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const at = point(event);
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, at);
    const activePinch = pinch.current;
    if (activePinch) {
      const [a, b] = [...pointers.current.values()];
      const rect = viewport.current?.getBoundingClientRect();
      if (!a || !b || !rect) return;
      const fit = Math.min(rect.width / preset.width, rect.height / preset.height, 1);
      const nextZoom = Math.min(fit * 4, Math.max(fit * 0.25, activePinch.zoom * distance(a, b) / activePinch.distance));
      const center = midpoint(a, b);
      setPan({ x: center.x - rect.left - rect.width / 2 - activePinch.anchor.x * nextZoom,
        y: center.y - rect.top - rect.height / 2 - activePinch.anchor.y * nextZoom }, nextZoom);
      if (Math.abs(nextZoom - displayZoom) > 0.00001) onZoomChange?.(nextZoom);
      return;
    }
    if (pinchSequence.current) return;
    const activePan = panGesture.current;
    if (activePan?.pointer === event.pointerId) {
      const delta = subtract(at, activePan.start);
      setPan({ x: activePan.pan.x + delta.x, y: activePan.pan.y + delta.y });
      return;
    }
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return;
    const movement = subtract(at, active.start);
    if (!active.moved && Math.hypot(movement.x, movement.y) < (event.pointerType === 'touch' ? 6 : 3)) return;
    active.moved = true;
    tap.current = null;
    if (active.element.locked) return;

    const delta = { x: movement.x / displayZoom, y: movement.y / displayZoom };
    const { patch, guides: nextGuides } = active.mode === 'move'
      ? moveElement(active.element, active.height, delta, preset, displayZoom)
      : { patch: resizeElement(active.element, active.mode, delta), guides: {} as Guides };
    setDragging(true);
    if (nextGuides.x !== lastSnap.current.x || nextGuides.y !== lastSnap.current.y) {
      if (event.pointerType === 'touch' && (nextGuides.x !== undefined || nextGuides.y !== undefined)) navigator.vibrate?.(8);
      setGuides(nextGuides);
      lastSnap.current = nextGuides;
    }
    const previous = { ...active.element, ...active.lastPatch };
    if (Object.entries(patch).every(([key, value]) => previous[key as keyof PosterElement] === value)) return;
    active.lastPatch = patch;
    active.dirty = true;
    onUpdateElement(active.element.id, patch, false);
  }

  function finishPointer(event: ReactPointerEvent<HTMLDivElement>, commit: boolean) {
    const wasTouch = pointers.current.delete(event.pointerId);
    if (wasTouch && pinchSequence.current) {
      if (pointers.current.size < 2) pinch.current = null;
      else if (pointers.current.size === 2) beginPinch();
      if (!pointers.current.size) pinchSequence.current = false;
      return;
    }
    if (panGesture.current?.pointer === event.pointerId) panGesture.current = null;
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    finishElement(commit);
    if (!commit || active.moved || active.mode !== 'move') return;

    const touch = event.pointerType === 'touch';
    const current = { point: point(event), time: event.timeStamp, id: active.element.id, touch };
    const previous = tap.current;
    if (previous && previous.id === current.id && previous.touch === touch &&
        current.time - previous.time < (touch ? 420 : 500) && distance(current.point, previous.point) < (touch ? 28 : 5)) {
      tap.current = null;
      onOpen(active.element, touch);
    } else {
      tap.current = current;
    }
  }

  function cancel() {
    finishElement(false);
    tap.current = null;
  }

  return {
    zoom: displayZoom, pan, guides, dragging, cancel,
    panBy: (x: number, y: number) => setPan({ x: pan.x + x, y: pan.y + y }),
    onPointerDown, onPointerMove,
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => finishPointer(event, true),
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => finishPointer(event, false),
  };
}
