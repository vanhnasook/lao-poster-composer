import { toCanvas } from 'html-to-image';
import { EXPORT_SCALE, type RenderScene } from './renderScene';

const fontData = new Map<string, Promise<string>>();

function readFont(url: string): Promise<string> {
  const existing = fontData.get(url);
  if (existing) return existing;
  const task = (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('ໂຫຼດໄຟລ໌ຟອນບໍ່ໄດ້');
    const buffer = await response.arrayBuffer();
    const signature = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
    if (String.fromCharCode(...signature) !== 'wOF2') throw new Error('ໄຟລ໌ຟອນບໍ່ຖືກຕ້ອງ');
    const blob = new Blob([buffer], { type: 'font/woff2' });
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.onabort = () => reject(new Error('ການອ່ານໄຟລ໌ຟອນຖືກຍົກເລີກ'));
      reader.readAsDataURL(blob);
    });
  })();
  fontData.set(url, task);
  void task.catch(() => fontData.delete(url));
  return task;
}

function findFontRules(sheets: readonly CSSStyleSheet[]): { rule: CSSFontFaceRule; base: string }[] {
  const result: { rule: CSSFontFaceRule; base: string }[] = [];
  for (const sheet of sheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSFontFaceRule) {
        result.push({ rule, base: sheet.href ?? document.baseURI });
      } else if (rule instanceof CSSImportRule && rule.styleSheet) {
        result.push(...findFontRules([rule.styleSheet]));
      }
    }
  }
  return result;
}

const normalize = (value: string) => value.toLowerCase().replace(/[\s"']/g, '');

async function embedFonts(faces: readonly FontFace[]): Promise<string> {
  if (faces.length === 0) return '';
  const rules = findFontRules(Array.from(document.styleSheets));
  const embedded = await Promise.all(faces.map(async (face) => {
    const entry = rules.find(({ rule: { style } }) =>
      normalize(style.getPropertyValue('font-family')) === normalize(face.family) &&
      normalize(style.getPropertyValue('font-weight')) === normalize(face.weight) &&
      normalize(style.getPropertyValue('unicode-range')) === normalize(face.unicodeRange));
    if (!entry) throw new Error('ບໍ່ພົບຂໍ້ມູນຟອນ ' + face.family);
    const source = entry.rule.style.getPropertyValue('src');
    const woff2 = source.match(/url\(["']?([^"')]+)["']?\)\s*format\(["']?woff2["']?\)/i);
    if (!woff2) throw new Error('ບໍ່ພົບ WOFF2 ສຳລັບ ' + face.family);
    const data = await readFont(new URL(woff2[1], entry.base).href);
    return entry.rule.cssText.replace(source, 'url("' + data + '") format("woff2")');
  }));
  return embedded.join('\n');
}

export async function renderLegacyHtml(
  scene: RenderScene, node: HTMLElement, faces: readonly FontFace[], whiteBackground: boolean,
) {
  const fontEmbedCSS = await embedFonts(faces);
  const { width, height } = scene.preset;
  const options = {
    width,
    height,
    pixelRatio: EXPORT_SCALE,
    cacheBust: false,
    preferredFontFormat: 'woff2',
    skipAutoScale: true,
    backgroundColor: whiteBackground ? '#FFFFFF' : undefined,
    fontEmbedCSS,
    filter: (child: HTMLElement) => child.dataset?.editorOnly !== 'true',
    style: { transform: 'none', transformOrigin: 'top left', boxShadow: 'none' },
  };
  // Warm up the foreignObject renderer on Safari and iOS webviews.
  const userAgent = navigator.userAgent;
  if (/AppleWebKit/i.test(userAgent) && !/Chrome\/|Chromium\/|Edg\/|Android/i.test(userAgent)) {
    const warmup = await toCanvas(node, options);
    warmup.width = warmup.height = 0;
  }
  return toCanvas(node, options);
}
