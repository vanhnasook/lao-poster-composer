import type { CSSProperties } from 'react';
import type { TextElement } from '../types/poster';
import type { layoutText } from '../text/layoutText';

export function typographyStyle(element: TextElement, layout: ReturnType<typeof layoutText>): CSSProperties {
  return {
    fontFamily: layout.style.fontFamily,
    fontWeight: element.fontWeight,
    fontSize: element.fontSize,
    lineHeight: layout.style.lineHeight + 'px',
    letterSpacing: layout.style.letterSpacing,
    direction: 'ltr',
  };
}
