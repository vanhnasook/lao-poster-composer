import type { CSSProperties } from 'react';
import { ImageOff } from 'lucide-react';
import { getPreset } from '../domain/presets';
import type { CanvasPreset, PosterElement } from '../domain/poster';
import type { StudioTemplate } from './types';
import { useResolvedImage } from './useResolvedImage';

function ThumbnailImage({ source, fit }: { source: string; fit: 'cover' | 'contain' }) {
  const url = useResolvedImage(source);
  return (
    <div className="studio-thumb-image">
      <ImageOff size={16} aria-hidden="true" />
      {url && (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ objectFit: fit }}
          onError={(event) => { event.currentTarget.hidden = true; }}
          key={url}
        />
      )}
    </div>
  );
}

function ThumbnailLayer({ element, preset }: { element: PosterElement; preset: CanvasPreset }) {
  const scaled = (pixels: number) => (pixels / preset.width * 100) + 'cqw';
  const style: CSSProperties = {
    left: (element.x / preset.width * 100) + '%',
    top: (element.y / preset.height * 100) + '%',
    width: (element.width / preset.width * 100) + '%',
    height: (element.height / preset.height * 100) + '%',
    opacity: element.opacity,
    transform: element.rotation ? 'rotate(' + element.rotation + 'deg)' : undefined,
    borderRadius: scaled(element.borderRadius ?? 0),
  };

  if (element.type === 'text') {
    return (
      <div className="studio-thumb-layer studio-thumb-text" style={{
        ...style,
        fontFamily: element.fontFamily,
        fontSize: scaled(element.fontSize),
        fontWeight: element.fontWeight,
        lineHeight: element.lineHeight,
        textAlign: element.textAlign,
        textDecoration: element.textDecoration,
        color: element.color,
        backgroundColor: element.backgroundColor,
        padding: scaled(element.paddingY ?? 0) + ' ' + scaled(element.paddingX ?? 0),
      }}>
        {element.text}
      </div>
    );
  }

  if (element.type === 'shape') {
    return (
      <div className="studio-thumb-layer" style={{
        ...style,
        backgroundColor: element.fill,
        borderRadius: element.shapeKind === 'circle' || element.shapeKind === 'pill' ? '999px' : style.borderRadius,
        border: element.strokeWidth ? scaled(element.strokeWidth) + ' solid ' + element.strokeColor : undefined,
      }} />
    );
  }

  return (
    <div className="studio-thumb-layer" style={{
      ...style,
      border: element.borderWidth ? scaled(element.borderWidth) + ' solid ' + element.borderColor : undefined,
    }}>
      <ThumbnailImage source={element.src} fit={element.objectFit} />
    </div>
  );
}

export function PosterThumbnail({ template }: { template: StudioTemplate }) {
  const preset = getPreset(template.presetId);
  const { background } = template;
  return (
    <div className="studio-thumb" aria-hidden="true">
      <div className="studio-thumb-scene" data-preset={preset.id} style={{
        aspectRatio: preset.width + ' / ' + preset.height,
        background: background.type === 'image' ? undefined : background.value,
      }}>
        {background.type === 'image' && <ThumbnailImage source={background.value} fit="cover" />}
        {template.elements.map((element) => <ThumbnailLayer key={element.id} element={element} preset={preset} />)}
      </div>
    </div>
  );
}

