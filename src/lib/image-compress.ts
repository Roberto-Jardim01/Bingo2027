const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Compresses an image file in the browser using Canvas:
 * - Rejects non-image files and files larger than 10 MB
 * - Center-crops to a square (best for avatars)
 * - Resizes down to maxSize x maxSize (default 512px)
 * - Encodes as WebP (or JPEG fallback) at high visual quality (0.85)
 */
export async function compressAvatar(
  file: File,
  maxSize = 512,
  quality = 0.85,
): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("O ficheiro selecionado não é uma imagem válida.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("A imagem é demasiado grande (máximo 25 MB).");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const minSide = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - minSide) / 2;
    const sy = (bitmap.height - minSide) / 2;
    const target = Math.min(minSide, maxSize);

    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível processar a imagem.");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, target, target);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality),
    );
    if (blob) return blob;

    const fallback = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!fallback) throw new Error("Não foi possível comprimir a imagem.");
    return fallback;
  } finally {
    bitmap.close();
  }
}
