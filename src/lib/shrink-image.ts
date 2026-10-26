// 큰 이미지를 올리기 전에 브라우저에서 줄입니다 (#97).
// /api 요청은 Vercel 을 거치는데, Vercel 은 4.5MB 넘는 요청 본문을 서버로 보내지 않고 413 으로 막아요.
// 그래서 4MB 를 넘는 PNG · JPG · WEBP 는 긴 변을 줄이고 WEBP(안 되면 JPG)로 다시 저장합니다.
// PDF 처럼 줄일 수 없는 파일은 그대로 돌려주고, 크기 안내는 uploadFile 이 합니다.

/** 한 번에 올릴 수 있는 크기 — Vercel 한도 4.5MB 에 여유를 둠 */
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;

const SHRINKABLE = ["image/png", "image/jpeg", "image/webp"];

/** 긴 변(px) · 화질 — 앞에서부터 해 보고 4MB 아래가 되면 멈춤 */
const STEPS = [
  { edge: 3840, quality: 0.9 },
  { edge: 2560, quality: 0.85 },
  { edge: 1920, quality: 0.8 },
  { edge: 1280, quality: 0.75 },
];

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** 브라우저가 WEBP 로 못 만들면 toBlob 이 PNG 를 줘요 → 그때는 JPG 로 */
async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  const webp = await toBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  return toBlob(canvas, "image/jpeg", quality);
}

/** 4MB 이하이거나 줄일 수 없는 파일은 그대로. 줄이다 실패해도 원본을 돌려줌 */
export async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= UPLOAD_LIMIT_BYTES || !SHRINKABLE.includes(file.type)) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  try {
    for (const step of STEPS) {
      const scale = Math.min(1, step.edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await encode(canvas, step.quality);
      if (blob && blob.size <= UPLOAD_LIMIT_BYTES) {
        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        return new File([blob], file.name.replace(/\.[^.]*$/, "") + "." + ext, { type: blob.type });
      }
    }
    return file;
  } finally {
    bitmap.close();
  }
}
