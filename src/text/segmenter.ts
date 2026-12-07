const lao = /[\u0e80-\u0eff]/u;
const leadingVowel = /[\u0ec0-\u0ec4]$/u;
const combining = /^(?:\p{Mark}|\u0eb3|\u0ebc)/u;
const closing = /^[\p{Pe}\p{Pf}!?.,:;%…₭]/u;
const opening = /[\p{Ps}\p{Pi}]$/u;
const spaces = /[ \t]/u;

// Known Lao loan words can be split differently by different ICU versions.
const protectedText = /ເມນູ|ບຣາວຊູກ້າ|(?<![0-9໐-໙])(?:\+856[ \t-]+(?:20|21)|0(?:20|21))[ \t-]+[0-9໐-໙]{3,4}[ \t-]+[0-9໐-໙]{3,4}(?![0-9໐-໙])|[0-9໐-໙]+(?:[,.][0-9໐-໙]+)*[ \t]*(?:₭|ກີບ|%)/gu;

export function hasLao(text: string): boolean {
  return lao.test(text);
}

export function stripLaoBreaks(text: string): string {
  return text.replace(/\u200b/g, '');
}

function getSegmenter(granularity: 'word' | 'grapheme'): Intl.Segmenter | undefined {
  try {
    return typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('lo', { granularity })
      : undefined;
  } catch {
    return undefined;
  }
}

export function graphemes(text: string): string[] {
  const segmenter = getSegmenter('grapheme');
  const parts = segmenter
    ? Array.from(segmenter.segment(text), (part) => part.segment)
    : text.match(/\p{Regional_Indicator}{1,2}|[^\p{Mark}]\p{Mark}*(?:\u200d[^\p{Mark}]\p{Mark}*)*|\p{Mark}+/gu) ?? [];
  const clusters: string[] = [];
  for (const part of parts) {
    const previous = clusters.at(-1);
    if (previous && (combining.test(part) || (leadingVowel.test(previous) && hasLao(part)))) {
      clusters[clusters.length - 1] += part;
    } else {
      clusters.push(part);
    }
  }
  return clusters;
}

/** Return breakable runs without inserting any characters into the text. */
export function lineRuns(text: string, wrapLao: boolean): string[] {
  const boundaries = new Set<number>();
  const protectedRanges = Array.from(text.matchAll(protectedText), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  const safeBoundary = (index: number) =>
    index > 0 && index < text.length &&
    !closing.test(text.slice(index)) && !opening.test(text.slice(0, index)) &&
    !protectedRanges.some(({ start, end }) => start < index && index < end);

  for (const match of text.matchAll(/[ \t]+/g)) {
    const index = match.index + match[0].length;
    if (safeBoundary(index) && !opening.test(text.slice(0, match.index))) {
      boundaries.add(index);
    }
  }

  const segmenter = wrapLao && hasLao(text) ? getSegmenter('word') : undefined;
  for (const { index, isWordLike } of segmenter?.segment(text) ?? []) {
    const before = text[index - 1] ?? '';
    const after = text[index] ?? '';
    if (
      isWordLike && hasLao(before) && hasLao(after) && !leadingVowel.test(before) &&
      !combining.test(after) && safeBoundary(index)
    ) {
      boundaries.add(index);
    }
  }

  const runs: string[] = [];
  let start = 0;
  for (const end of [...boundaries].sort((a, b) => a - b)) {
    runs.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) runs.push(text.slice(start));
  return runs;
}

export function emergencyRuns(text: string): string[] {
  const runs: string[] = [];
  for (const cluster of graphemes(text)) {
    const previous = runs.at(-1);
    if (previous && (closing.test(cluster) || opening.test(previous) || spaces.test(cluster) ||
        previous.endsWith('\u00a0') || cluster.startsWith('\u00a0'))) {
      runs[runs.length - 1] += cluster;
    } else {
      runs.push(cluster);
    }
  }
  return runs;
}
