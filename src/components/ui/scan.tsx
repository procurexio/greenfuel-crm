"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
type Detector = {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
};
type Reader = new () => Detector;
const reader = () =>
  (window as unknown as { BarcodeDetector?: Reader }).BarcodeDetector;
const never = () => () => {};
// Reads the barcode or QR code on a label into the field next to it. The picture stays on the phone.
// Browsers without a barcode reader show no button, and typing always works.
export function Scan({ compact = false }: { compact?: boolean }) {
  const ready = useSyncExternalStore(
    never,
    () => !!reader() && !!navigator.mediaDevices?.getUserMedia,
    () => false,
  );
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (!ready) return null;
  function fill(value: string) {
    setOpen(false);
    const input = button.current
      ?.closest("label,[data-scan]")
      ?.querySelector("input");
    if (!input || input.readOnly) return;
    // React listens for a real input event and ignores a value set directly.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }
  return (
    <>
      <button
        ref={button}
        type="button"
        className="secondary shrink-0 justify-self-start"
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
      >
        <svg
          aria-hidden
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        >
          <path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M12 9v6M16 9v6" />
        </svg>
        <span className={compact ? "sr-only sm:not-sr-only" : ""}>Scan</span>
      </button>
      {open &&
        createPortal(
          <Camera onRead={fill} onClose={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}
function Camera({
  onRead,
  onClose,
}: {
  onRead: (value: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const read = useRef(onRead);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    read.current = onRead;
  });
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    dialog.current?.showModal();
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });
        const screen = video.current;
        if (stopped || !screen)
          return stream.getTracks().forEach((t) => t.stop());
        screen.srcObject = stream;
        await screen.play();
        const detector = new (reader()!)();
        const look = async () => {
          const found = await detector.detect(screen).catch(() => []);
          if (stopped) return;
          const value = found.at(0)?.rawValue.trim();
          if (value) {
            navigator.vibrate?.(80);
            read.current(value.slice(0, 256));
          } else timer = setTimeout(look, 200);
        };
        await look();
      } catch (error) {
        if (!stopped)
          setProblem(
            (error as Error)?.name === "NotAllowedError"
              ? "The camera is blocked. Allow it for this site in the browser settings, or type the number."
              : "The camera could not start. Type the number instead.",
          );
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Scan the serial number"
      onClose={onClose}
      className="m-auto w-[calc(100vw-2rem)] max-w-lg rounded-2xl bg-white p-0 text-foreground backdrop:bg-brand/60"
    >
      <div className="grid gap-4 p-4">
        <p className="font-semibold">
          Hold the barcode or QR code in the frame
        </p>
        {problem ? (
          <p role="alert" className="text-sm text-red-800">
            {problem}
          </p>
        ) : (
          <video
            ref={video}
            muted
            playsInline
            className="aspect-[4/3] w-full rounded-xl bg-brand object-cover"
          />
        )}
        <button type="button" className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
