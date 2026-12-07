import { useEffect, useId, useRef, type KeyboardEvent } from 'react';

const RANGE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

export function InspectorRange({ label, min, max, step, value, recommendation, onUpdate, onCommitGesture }: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  recommendation?: number;
  onUpdate: (value: number, commitHistory?: boolean) => void;
  onCommitGesture?: () => void;
}) {
  const listId = useId();
  const commit = useRef(onCommitGesture);
  const changed = useRef(false);
  const pointer = useRef<number | null>(null);
  const keys = useRef(new Set<string>());

  useEffect(() => { commit.current = onCommitGesture; }, [onCommitGesture]);

  function finish() {
    pointer.current = null;
    keys.current.clear();
    if (!changed.current) return;
    changed.current = false;
    commit.current?.();
  }

  useEffect(() => {
    function release(event: PointerEvent) {
      if (event.pointerId === pointer.current) finish();
    }

    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', finish);
      finish();
    };
  }, []);

  function releaseKey(event: KeyboardEvent<HTMLInputElement>) {
    if (keys.current.delete(event.key) && keys.current.size === 0 && pointer.current === null) finish();
  }

  return (
    <label className="inspector-range">
      <span className="field-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        list={recommendation !== undefined ? listId : undefined}
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0) pointer.current = event.pointerId;
        }}
        onKeyDown={(event) => { if (RANGE_KEYS.has(event.key)) keys.current.add(event.key); }}
        onKeyUp={releaseKey}
        onBlur={finish}
        onChange={(event) => {
          const nextValue = event.currentTarget.valueAsNumber;
          if (!onCommitGesture) {
            onUpdate(nextValue);
            return;
          }
          changed.current = true;
          onUpdate(nextValue, false);
          if (pointer.current === null && keys.current.size === 0) finish();
        }}
      />
      {recommendation !== undefined && <datalist id={listId}><option value={recommendation} /></datalist>}
    </label>
  );
}

