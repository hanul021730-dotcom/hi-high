import { describe, expect, it } from "vitest";
import { toDownloadUrl } from "./download-url";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("toDownloadUrl", () => {
  it("turns drive file links into direct downloads", () => {
    expect(toDownloadUrl(`https://drive.google.com/file/d/${ID}/view?usp=sharing`)).toBe(`https://drive.google.com/uc?export=download&id=${ID}`);
    expect(toDownloadUrl(`https://drive.google.com/open?id=${ID}`)).toBe(`https://drive.google.com/uc?export=download&id=${ID}`);
  });

  it("exports google docs in office formats", () => {
    expect(toDownloadUrl(`https://docs.google.com/document/d/${ID}/edit`)).toBe(`https://docs.google.com/document/d/${ID}/export?format=docx`);
    expect(toDownloadUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`)).toBe(`https://docs.google.com/spreadsheets/d/${ID}/export?format=xlsx`);
  });

  it("keeps other links as they are", () => {
    expect(toDownloadUrl("https://example.com/form.hwp")).toBe("https://example.com/form.hwp");
    expect(toDownloadUrl(`https://drive.google.com/drive/folders/${ID}`)).toBe(`https://drive.google.com/drive/folders/${ID}`);
    expect(toDownloadUrl("not a url")).toBe("not a url");
  });
});
