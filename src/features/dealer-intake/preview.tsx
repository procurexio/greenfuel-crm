"use client";
import { QRCodeSVG } from "qrcode.react";
import { useRef, useState } from "react";
import { preview } from "@/app/administration/portal-actions";
export function Preview({
  id,
  plantId,
  current,
}: {
  id: string;
  plantId: string;
  current: string;
}) {
  const [link, setLink] = useState(""),
    [message, setMessage] = useState("");
  const ref = useRef<SVGSVGElement>(null);
  return (
    <div className="grid justify-items-start gap-3">
      {link ? (
        <>
          <QRCodeSVG
            ref={ref}
            value={link}
            size={220}
            marginSize={4}
            title="Dealer registration QR"
          />
          <button
            className="secondary"
            onClick={() => {
              const a = document.createElement("a");
              a.download = "dealer-qr.svg";
              a.href =
                "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(
                  new XMLSerializer().serializeToString(ref.current!),
                );
              a.click();
            }}
          >
            Download QR
          </button>
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setMessage("Link copied");
              } catch {
                setMessage("Clipboard unavailable");
              }
            }}
          >
            Copy registration link
          </button>
          <button onClick={() => setLink("")}>Hide QR</button>
        </>
      ) : (
        <button
          className="secondary"
          onClick={async () => {
            const value = await preview(id, plantId, current);
            setMessage(value ? "" : "Refresh and check QR configuration.");
            setLink(value ?? "");
          }}
        >
          View dealer QR
        </button>
      )}
      <span role="status">{message}</span>
    </div>
  );
}
