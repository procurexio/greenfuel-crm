"use client";
import { QRCodeSVG } from "qrcode.react";
import { useSyncExternalStore } from "react";
// On a computer: the phone reads this page's own address, so nobody has to type or forward it.
export function PhoneCode() {
  const link = useSyncExternalStore(
    () => () => undefined,
    () => window.location.origin + window.location.pathname + search(),
    () => "",
  );
  return (
    <div className="grid min-h-44 place-items-center rounded-2xl border bg-white p-3">
      {link && (
        <QRCodeSVG
          value={link}
          size={152}
          marginSize={1}
          title="This page as a QR code for your phone"
        />
      )}
    </div>
  );
}
const search = () =>
  "?" +
  new URLSearchParams({
    token: new URLSearchParams(window.location.search).get("token") ?? "",
  });
