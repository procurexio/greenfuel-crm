import { it, expect } from "vitest";
import { cleanJpeg } from "@/features/cases/jpeg";
import { phonePhoto } from "../photo";
it("removes device details from a photo and keeps the picture", () => {
  expect(phonePhoto.includes("SECRETPHONE")).toBe(true);
  const clean = Buffer.from(cleanJpeg(phonePhoto)!);
  expect(clean.includes("SECRET")).toBe(false);
  expect(clean.length).toBeLessThan(phonePhoto.length);
  // Cleaning twice changes nothing more.
  expect(Buffer.from(cleanJpeg(clean)!).equals(clean)).toBe(true);
});
it("refuses anything that is not a complete JPEG", () => {
  const start = Buffer.from([0xff, 0xd8, 0xff]);
  for (const bytes of [
    Buffer.alloc(0),
    Buffer.from("<script>alert(1)</script>"),
    Buffer.concat([start, Buffer.from("<html>"), Buffer.from([0xff, 0xd9])]),
    phonePhoto.subarray(0, 200),
  ])
    expect(cleanJpeg(bytes)).toBeNull();
});
