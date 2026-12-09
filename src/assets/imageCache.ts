interface CachedImage {
  image: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
}

const cache = new Map<string, CachedImage>();

/**
 * Возвращает загруженную картинку или null, пока она грузится/не найдена.
 * Благодаря этому игра работает на процедурной графике, пока ассеты не загружены.
 */
export function getImage(src?: string | null): HTMLImageElement | null {
  if (!src) {
    return null;
  }
  let cached = cache.get(src);
  if (!cached) {
    const image = new Image();
    cached = { image, status: 'loading' };
    cache.set(src, cached);
    image.onload = () => {
      cached!.status = 'ready';
    };
    image.onerror = () => {
      cached!.status = 'error';
    };
    image.src = src;
  }
  return cached.status === 'ready' ? cached.image : null;
}

export function preloadImage(src?: string | null) {
  getImage(src);
}

export function preloadImages(sources: Array<string | null | undefined>) {
  for (const src of sources) {
    preloadImage(src);
  }
}

/** Рисует картинку как background-size: cover. */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const imageWidth = image.naturalWidth || image.width;
  const imageHeight = image.naturalHeight || image.height;
  if (!imageWidth || !imageHeight) {
    return;
  }
  const scale = Math.max(width / imageWidth, height / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}
