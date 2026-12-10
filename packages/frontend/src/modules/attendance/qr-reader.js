import jsQR from 'jsqr';

/**
 * Returns an async function that reads a QR code from the current video frame (or null).
 * Uses the browser's BarcodeDetector where it exists, otherwise jsQR (e.g. Safari on iPhone).
 */
export function createQrReader() {
  if ('BarcodeDetector' in window) {
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    const { videoWidth: width, videoHeight: height } = video;
    if (!width || !height) return null; // no frame yet
    canvas.width = width;
    canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    return jsQR(context.getImageData(0, 0, width, height).data, width, height)?.data || null;
  };
}
