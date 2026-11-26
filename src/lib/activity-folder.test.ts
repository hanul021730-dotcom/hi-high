import { describe, expect, it } from "vitest";
import { activityFolderDept, INSTAGRAM_FOLDER_DEPT, isInstagramPhotoName } from "./activity-folder";

describe("activityFolderDept (BL-84)", () => {
  it("인스타 사진이 없으면 활동의 부서 폴더", () => {
    expect(activityFolderDept("봉사부", [])).toBe("봉사부");
    expect(activityFolderDept("문화부", ["001_단체사진.jpg", "IMG_0001.jpg"])).toBe("문화부");
  });

  it("인스타에서 가져온 사진이 하나라도 있으면 홍보부 폴더", () => {
    expect(INSTAGRAM_FOLDER_DEPT).toBe("홍보부");
    expect(activityFolderDept("봉사부", ["000_instagram.jpg"])).toBe("홍보부");
    expect(activityFolderDept("공통", ["a.jpg", "003_instagram.jpg"])).toBe("홍보부");
  });

  it("인스타 사진 이름만 알아본다", () => {
    expect(isInstagramPhotoName("000_instagram.jpg")).toBe(true);
    expect(isInstagramPhotoName("12_instagram.jpg")).toBe(false);
    expect(isInstagramPhotoName("000_instagram.png")).toBe(false);
    expect(isInstagramPhotoName("my_000_instagram.jpg")).toBe(false);
  });
});
