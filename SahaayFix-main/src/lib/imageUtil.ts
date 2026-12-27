const MAX_DATA_URL_LENGTH = 80000;
const MAX_DIMENSION = 420;

/**
 * Compress an uploaded image File into a small base64 JPEG data URL guaranteed
 * to stay under the strict Firestore security rule size limit (85,000 chars).
 */
export function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected image.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        let width = Math.max(1, Math.round(img.width * scale));
        let height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression is not supported in this browser.'));
          return;
        }

        let quality = 0.6;
        for (let attempt = 0; attempt < 5; attempt++) {
          canvas.width = width;
          canvas.height = height;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
            resolve(dataUrl);
            return;
          }
          quality = Math.max(0.32, quality - 0.1);
          width = Math.max(160, Math.round(width * 0.8));
          height = Math.max(160, Math.round(height * 0.8));
        }
        reject(new Error('Photo is too large. Please pick a smaller image.'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Capture a center-cropped square frame from a live camera <video> element
 * and compress it to a JPEG data URL under the Firestore rule limit.
 */
export function captureVideoFrameToDataUrl(video: HTMLVideoElement): string {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error('Camera preview is not ready yet. Please wait a moment and try again.');
  }
  const side = Math.min(vw, vh);
  const sx = Math.floor((vw - side) / 2);
  const sy = Math.floor((vh - side) / 2);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image capture is not supported in this browser.');
  }

  let outSize = Math.min(side, 360);
  let quality = 0.72;
  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = outSize;
    canvas.height = outSize;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outSize, outSize);
    // Mirror horizontally to match front-facing selfie preview
    ctx.save();
    ctx.translate(outSize, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, side, side, 0, 0, outSize, outSize);
    ctx.restore();
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
      return dataUrl;
    }
    quality = Math.max(0.35, quality - 0.1);
    outSize = Math.max(160, Math.round(outSize * 0.8));
  }
  throw new Error('Captured photo is too large. Please try again.');
}

