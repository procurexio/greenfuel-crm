"use client";
import { useRouter } from "next/navigation";
export function PrintBar({ title }: { title: string }) {
  const router = useRouter();
  return (
    <div className="mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 print:hidden">
      <p className="hint">
        For a PDF, choose “Save as PDF” as the printer. The file is named{" "}
        {title}.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="secondary"
          onClick={() => (history.length > 1 ? router.back() : window.close())}
        >
          Back
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => window.print()}
        >
          Print or save as PDF
        </button>
      </div>
    </div>
  );
}
