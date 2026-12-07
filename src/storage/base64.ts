const binaryChunkSize = 24_576;

export function decodeAsset(dataBase64: string, mime: string) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  for (let start = 0; start < dataBase64.length; start += 32_768) {
    const binary = atob(dataBase64.slice(start, start + 32_768));
    chunks.push(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
  }
  return new Blob(chunks, { type: mime });
}

export async function encodeAsset(blob: Blob) {
  const chunks: string[] = [];
  for (let start = 0; start < blob.size; start += binaryChunkSize) {
    const bytes = new Uint8Array(await blob.slice(start, start + binaryChunkSize).arrayBuffer());
    chunks.push(btoa(String.fromCharCode(...bytes)));
  }
  return chunks.join('');
}
