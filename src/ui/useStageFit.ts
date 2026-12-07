import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CanvasPreset } from '../domain/poster';

const MIN_RELATIVE_ZOOM = 0.25;
const MAX_RELATIVE_ZOOM = 4;

function clampZoom(relativeZoom: number) {
  return Math.min(MAX_RELATIVE_ZOOM, Math.max(MIN_RELATIVE_ZOOM, relativeZoom));
}

export function useStageFit(preset: CanvasPreset) {
  const fitArea = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [relativeZoom, setRelativeZoom] = useState(1);

  useLayoutEffect(() => {
    const area = fitArea.current;
    if (!area) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = area;
      setSize((previous) => previous.width === width && previous.height === height ? previous : { width, height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    measure();
    return () => observer.disconnect();
  }, []);

  const fitScale = size.width && size.height
    ? Math.min(size.width / preset.width, size.height / preset.height, 1)
    : 0.25;

  const setZoom = useCallback((zoom: number) => {
    if (Number.isFinite(zoom) && zoom > 0) setRelativeZoom(clampZoom(zoom / fitScale));
  }, [fitScale]);

  return {
    fitArea,
    zoom: fitScale * relativeZoom,
    setZoom,
    isFit: relativeZoom === 1,
    fit: () => setRelativeZoom(1),
    changeZoom: (factor: number) => setRelativeZoom((current) => clampZoom(current * factor)),
  };
}

