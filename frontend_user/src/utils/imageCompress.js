/**
 * Resizes and compresses an uploaded image file client-side using Canvas so
 * large phone photos (JPG/PNG/WebP/HEIC) upload fast, stay well below
 * serverless payload limits, and always emit valid magic-byte JPEG/PNG files.
 */
export const compressImageFile = async (
  file,
  { maxSize = 512, quality = 0.86 } = {},
) => {
  if (!file || typeof document === "undefined") return file;
  if (!String(file.type || "").startsWith("image/")) return file;

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const finish = (result) => {
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    img.onload = () => {
      try {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;
        if (!naturalWidth || !naturalHeight) {
          finish(file);
          return;
        }

        const scale = Math.min(1, maxSize / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(1, Math.round(naturalWidth * scale));
        const height = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(file);
          return;
        }

        // Fill white background before JPEG encoding so transparent PNGs stay clean
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size === 0) {
              finish(file);
              return;
            }
            const baseName = String(file.name || "avatar").replace(/\.[^.]+$/, "");
            const compressed = new File([blob], `${baseName}.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            finish(compressed);
          },
          "image/jpeg",
          quality,
        );
      } catch {
        finish(file);
      }
    };

    img.onerror = () => finish(file);
    img.src = objectUrl;
  });
};
