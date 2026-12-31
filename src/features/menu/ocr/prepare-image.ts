// Bound memory on mobile; improve exposure/contrast without destructive thresholding.
export async function prepareImage(
  input: File | HTMLCanvasElement,
  enhance = true
): Promise<HTMLCanvasElement> {
  let source: HTMLCanvasElement | ImageBitmap | HTMLImageElement;
  let release = () => {};
  if (input instanceof HTMLCanvasElement) source = input;
  else {
    try {
      const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' });
      source = bitmap;
      release = () => bitmap.close();
    } catch {
      const url = URL.createObjectURL(input);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        source = image;
        release = () => URL.revokeObjectURL(url);
      } catch (e) {
        URL.revokeObjectURL(url);
        throw e;
      }
    }
  }
  try {
    const w = source.width,
      h = source.height;
    if (!w || !h) throw Error('Imagen vacía');
    const scale = Math.min(
      2400 / Math.max(w, h),
      Math.sqrt(4_000_000 / (w * h)),
      Math.max(1, 1500 / Math.max(w, h))
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw Error('No se pudo preparar la imagen.');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (!enhance) return canvas;
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height),
      data = image.data,
      hist = new Uint32Array(256);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = data[i + 1] = data[i + 2] = gray;
      hist[gray]++;
    }
    const n = data.length / 4;
    let low = 0,
      high = 255;
    for (; low < 255; low++) {
      sum += hist[low];
      if (sum >= n * 0.02) break;
    }
    sum = 0;
    for (; high > 0; high--) {
      sum += hist[high];
      if (sum >= n * 0.02) break;
    }
    const range = Math.max(64, high - low),
      center = (high + low) / 2;
    const gain = Math.min(2.4, 255 / range);
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.max(0, Math.min(255, (data[i] - center) * gain + 127.5));
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  } finally {
    release();
  }
}
