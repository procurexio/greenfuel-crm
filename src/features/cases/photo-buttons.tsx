"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { maxPhoto, maxPhotos, photoKinds, type PhotoKind } from "./schemas";
const maxPicked = 15_000_000;
const edge = 1600;
class Problem extends Error {}
// Phones take photos of many megabytes. Send a clear, smaller copy and leave the location behind.
async function shrink(file: File) {
  if (file.size > maxPicked)
    throw new Problem(file.name + " is larger than 15 MB.");
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Problem(file.name + " is not a photo this browser can open.");
  }
  const canvas = document.createElement("canvas");
  for (let size = edge; size >= 600; size *= 0.8) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/jpeg", 0.82),
    );
    if (blob && blob.size <= maxPhoto) return blob;
  }
  throw new Problem(file.name + " could not be made small enough.");
}
async function send(id: string, kind: PhotoKind, blob: Blob) {
  const query = new URLSearchParams({ complaint: id, kind });
  for (let attempt = 1; ; attempt++) {
    const answer = await fetch("/photos?" + query, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: blob,
    });
    if (answer.ok) return;
    // The web server limits how fast one place may send.
    if (answer.status === 429 && attempt < 4) {
      await new Promise((done) => setTimeout(done, attempt * 4000));
      continue;
    }
    const { error } = await answer.json().catch(() => ({ error: "" }));
    throw new Problem(
      error || "The photo was not saved. Check your connection and try again.",
    );
  }
}
export function PhotoButtons({
  id,
  kinds,
}: {
  id: string;
  kinds: PhotoKind[];
}) {
  const router = useRouter();
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  async function add(kind: PhotoKind, files: File[]) {
    setError("");
    let added = false;
    try {
      for (const [i, file] of files.entries()) {
        setState(
          files.length > 1
            ? `Adding ${i + 1} of ${files.length}…`
            : "Adding the photo…",
        );
        await send(id, kind, await shrink(file));
        added = true;
      }
    } catch (e) {
      setError(
        e instanceof Problem
          ? e.message
          : "The photo was not saved. Check your connection and try again.",
      );
    } finally {
      setState("");
      if (added) router.refresh();
    }
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm font-semibold">Add a photo of</p>
      <div className="flex flex-wrap gap-2">
        {kinds.map((kind) => (
          <label
            key={kind}
            className={
              "secondary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#38915c] " +
              (state ? "pointer-events-none opacity-60" : "")
            }
          >
            <svg
              aria-hidden
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            >
              <path d="M4 7h4l2-3h4l2 3h4v12H4zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
            </svg>
            {photoKinds[kind]}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={!!state}
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void add(kind, files);
              }}
            />
          </label>
        ))}
      </div>
      <p className="hint">
        Up to 15 MB each and {maxPhotos} per case. Photos are made smaller, and
        cannot be removed later.
      </p>
      <p role="status" className="text-sm font-semibold empty:hidden">
        {state}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
