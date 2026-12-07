import type { TextElement } from '../types/poster';
import { LAO_FONTS } from './typographyHealth';
import { emergencyRuns, graphemes, hasLao, lineRuns, stripLaoBreaks } from './segmenter';

export type TextMeasure = Pick<TextMetrics, 'width'> &
  Partial<Pick<TextMetrics, 'fontBoundingBoxAscent' | 'fontBoundingBoxDescent'>>;
type MeasureText = (value: string) => TextMeasure;

export function getTextStyle(element: TextElement) {
  const meta = LAO_FONTS.find((font) => font.id === element.fontFamily) ?? LAO_FONTS[0];
  const fontFamily = '"' + meta.id + '", sans-serif';
  const lineHeight = hasLao(element.text) ? Math.max(1.28, element.lineHeight) : element.lineHeight;
  return {
    font: element.fontWeight + ' ' + element.fontSize + 'px ' + fontFamily,
    fontFamily,
    lineHeight: element.fontSize * lineHeight,
    letterSpacing: hasLao(element.text) ? 0 : element.letterSpacing,
    paddingX: Math.min(element.paddingX ?? 0, Math.max(0, (element.width - 1) / 2)),
    paddingY: (element.paddingY ?? 0) + (element.safeLaoBox ? element.fontSize * meta.safePaddingEm : 0),
  };
}

export function configureTextContext(context: CanvasRenderingContext2D, style: ReturnType<typeof getTextStyle>) {
  context.font = style.font;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.direction = 'ltr';
  if ('lang' in context) context.lang = 'lo';
  if ('letterSpacing' in context) context.letterSpacing = style.letterSpacing + 'px';
}

let measuringContext: CanvasRenderingContext2D | null = null;

export function browserMeasure(element: TextElement): MeasureText {
  const context = measuringContext ??= document.createElement('canvas').getContext('2d');
  if (!context) return (value) => ({ width: graphemes(value).length * element.fontSize * 0.6 });
  const style = getTextStyle(element);
  configureTextContext(context, style);
  return (value) => {
    const metrics = context.measureText(value);
    if (Reflect.has(context, 'letterSpacing') || style.letterSpacing === 0) return metrics;
    return {
      width: metrics.width + graphemes(value).length * style.letterSpacing,
      fontBoundingBoxAscent: metrics.fontBoundingBoxAscent,
      fontBoundingBoxDescent: metrics.fontBoundingBoxDescent,
    };
  };
}

function wrapParagraph(text: string, width: number, enabled: boolean, measure: MeasureText): string[] {
  if (!text || measure(text).width <= width) return [text];
  const lines: string[] = [];
  let line = '';
  const flush = () => {
    lines.push(line.replace(/[ \t]+$/u, ''));
    line = '';
  };

  for (const run of lineRuns(text, enabled)) {
    const candidate = line + run;
    if (measure(candidate.replace(/[ \t]+$/u, '')).width <= width) {
      line = candidate;
      continue;
    }
    if (line.trim()) flush();
    line = line + (lines.length ? run.replace(/^[ \t]+/u, '') : run);
    if (measure(line.replace(/[ \t]+$/u, '')).width <= width) continue;

    const parts = emergencyRuns(line);
    line = '';
    for (const part of parts) {
      if (line && measure((line + part).replace(/[ \t]+$/u, '')).width > width) flush();
      line += part;
    }
  }
  lines.push(line);
  return lines;
}

export function layoutText(element: TextElement, measure: MeasureText = browserMeasure(element)) {
  const style = getTextStyle(element);
  const width = Math.max(1, element.width - style.paddingX * 2);
  const text = stripLaoBreaks(element.text).replace(/\r\n?/gu, '\n').replace(/\t/gu, '    ');
  const content = text.split('\n').flatMap((paragraph) => wrapParagraph(paragraph, width, element.autoWrapLao, measure));
  const contentHeight = content.length * style.lineHeight;
  const height = Math.max(element.height, contentHeight + style.paddingY * 2);
  const top = (height - contentHeight) / 2;
  const metrics = measure('ກAg');
  const ascent = metrics.fontBoundingBoxAscent ?? element.fontSize * 0.8;
  const descent = metrics.fontBoundingBoxDescent ?? element.fontSize * 0.2;
  const baseline = (style.lineHeight - ascent - descent) / 2 + ascent;
  const lines = content.map((text, index) => {
    const { width: lineWidth } = measure(text);
    const available = width - lineWidth;
    const alignment = element.textAlign === 'center' ? available / 2 : element.textAlign === 'right' ? available : 0;
    return {
      text,
      width: lineWidth,
      x: style.paddingX + alignment,
      y: top + index * style.lineHeight + baseline,
    };
  });
  return { style, height, top, lines };
}
