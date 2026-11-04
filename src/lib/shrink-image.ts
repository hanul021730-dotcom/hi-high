// 브라우저 전용: 사진을 서버 액션 한도(1MB) 안으로 줄인다 (FN-A11). 긴 변을 줄이고 JPEG로 다시 저장한다.
import { PHOTO_UPLOAD_MAX_BYTES } from "@/lib/schemas/activity";

const TARGET = PHOTO_UPLOAD_MAX_BYTES - 30_000; // multipart 여유분

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** 이미 작은 JPEG · WEBP는 그대로, 아니면 긴 변 2400px부터 줄여 가며 JPEG로. 읽을 수 없는 형식이면 오류. */
export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= TARGET && (file.type === "image/jpeg" || file.type === "image/webp")) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`${file.name}: 이 형식은 올릴 수 없어요. JPG나 PNG로 바꿔 주세요.`);
  }
  let edge = 2400;
  let quality = 0.88;
  try {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff"; // 투명 PNG가 검게 바뀌지 않게
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas, quality);
      if (blob && blob.size <= TARGET) {
        const name = file.name.replace(/\.[A-Za-z0-9]{1,5}$/, "") + ".jpg";
        return new File([blob], name, { type: "image/jpeg" });
      }
      if (quality > 0.7) quality -= 0.08;
      else {
        edge = Math.round(edge * 0.8);
        quality = 0.84;
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error(`${file.name}: 사진을 충분히 줄이지 못했어요.`);
}
