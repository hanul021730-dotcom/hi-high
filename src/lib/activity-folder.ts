// FN-A12 활동 사진 폴더가 드라이브에서 어느 부서 폴더 아래에 있어야 하는지 정한다 (BL-84).
// 인스타그램에서 가져온 사진("000_instagram.jpg" …)이 들어 있는 활동 폴더는 활동의 부서와 상관없이 홍보부 폴더 아래에 둔다.
import type { Dept } from "@/lib/schemas/common";

/** 인스타그램 사진을 가져온 활동 폴더가 모이는 부서 폴더. */
export const INSTAGRAM_FOLDER_DEPT: Dept = "홍보부";

/** 인스타에서 가져온 사진인가(다시 가져오면 스크립트가 지우고 새로 받는다). */
export const isInstagramPhotoName = (name: string) => /^\d{3}_instagram\.jpg$/.test(name);

/** 활동 폴더가 놓일 부서 폴더: 인스타 사진이 하나라도 있으면 홍보부, 없으면 활동의 부서. */
export function activityFolderDept(dept: Dept, photoNames: readonly string[]): Dept {
  return photoNames.some(isInstagramPhotoName) ? INSTAGRAM_FOLDER_DEPT : dept;
}
