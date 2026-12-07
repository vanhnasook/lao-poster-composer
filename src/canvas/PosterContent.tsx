import { useEffect, useState } from 'react';
import { typographyStyle } from './typographyStyle';
import type { ImageElement, PosterBackground, PosterElement, ShapeElement, TextElement } from '../types/poster';
import type { layoutText } from '../text/layoutText';
import { borderWidth, IMAGE_MATTE, IMAGE_SHADOW, SHAPE_SHADOW, shadowCss, shapeRadius } from './appearance';
import { resolveImageUrl } from './images';

type Layout = ReturnType<typeof layoutText>;

function ResolvedImage({ source, name, fit }: { source: string; name: string; fit: 'cover' | 'contain' }) {
  const [result, setResult] = useState<{ source: string; url?: string; failed?: boolean }>();
  useEffect(() => {
    let current = true;
    void resolveImageUrl(source).then(
      (url) => { if (current) setResult({ source, url }); },
      () => { if (current) setResult({ source, failed: true }); },
    );
    return () => { current = false; };
  }, [source]);
  if (result?.source !== source) return null;
  if (result.failed) return <div className="poster-image-error" role="status">ບໍ່ສາມາດໂຫຼດຮູບໄດ້</div>;
  return <img
    src={result.url}
    alt={name}
    draggable={false}
    style={{ objectFit: fit }}
    className="poster-resolved-image"
    onError={() => setResult((active) => active?.source === source ? { source, failed: true } : active)}
  />;
}

export function PosterBackgroundView({ background }: { background: PosterBackground }) {
  if (background.type !== 'image') return null;
  return <div className="poster-background-image"><ResolvedImage source={background.value} name="" fit="cover" /></div>;
}

function PosterImageView({ element, onQuickReplace }: { element: ImageElement; onQuickReplace: () => void }) {
  return <div style={{
    width: '100%', height: '100%', boxSizing: 'border-box', borderRadius: element.borderRadius,
    border: borderWidth(element) + 'px solid ' + element.borderColor,
    boxShadow: element.shadow ? shadowCss(IMAGE_SHADOW) : undefined,
    overflow: 'hidden', position: 'relative', backgroundColor: IMAGE_MATTE,
  }}>
    <ResolvedImage source={element.src} name={element.name} fit={element.objectFit} />
    {element.isPlaceholder && <button
      type="button" data-editor-only="true" data-stage-control
      onClick={onQuickReplace} className="placeholder-upload-pill"
      aria-label="ປ່ຽນຮູບສິນຄ້າ"
    >ປ່ຽນຮູບສິນຄ້າ</button>}
  </div>;
}

function PosterShapeView({ element }: { element: ShapeElement }) {
  return <div style={{
    width: '100%', height: '100%', boxSizing: 'border-box', backgroundColor: element.fill,
    borderRadius: shapeRadius(element),
    border: element.strokeColor ? borderWidth(element) + 'px solid ' + element.strokeColor : undefined,
    boxShadow: element.shadow ? shadowCss(SHAPE_SHADOW) : undefined,
  }} />;
}

function PosterTextView({ element, layout, editing }: {
  element: TextElement; layout: Layout; editing: boolean;
}) {
  return <div className="poster-text-view" lang="lo" aria-hidden={editing || undefined} style={{
    ...typographyStyle(element, layout), color: element.color,
    textShadow: element.textShadow, backgroundColor: element.backgroundColor,
    borderRadius: element.borderRadius,
  }}>
    <span style={{ display: 'block', height: '100%' }}>
      <svg width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }}>
        {layout.lines.map((line, index) => <text key={index}
          x={line.x} y={line.y} fill="currentColor" style={{ whiteSpace: 'pre' }}>{line.text}</text>)}
      </svg>
    </span>
    {element.textDecoration === 'line-through' && layout.lines.filter((line) => line.width).map((line, index) =>
      <span key={index} aria-hidden="true" className="poster-text-strike" style={{
        left: line.x, width: line.width, top: line.y - element.fontSize * 0.28, height: Math.max(1, element.fontSize / 16),
      }} />)}
  </div>;
}

export function PosterContent({ element, layout, editing, onQuickReplace }: {
  element: PosterElement; layout?: Layout; editing: boolean; onQuickReplace: () => void;
}) {
  if (element.type === 'image') return <PosterImageView element={element} onQuickReplace={onQuickReplace} />;
  if (element.type === 'shape') return <PosterShapeView element={element} />;
  return layout && <PosterTextView element={element} layout={layout} editing={editing} />;
}
