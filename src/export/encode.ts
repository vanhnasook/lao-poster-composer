export type ExportFormat = 'png' | 'jpg';

export function encodePoster(canvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.size && blob.type === mimeType) resolve(blob);
      else reject(new Error('ສ້າງໄຟລ໌ ' + format.toUpperCase() + ' ບໍ່ໄດ້'));
    }, mimeType, format === 'jpg' ? 0.92 : undefined);
  });
}
