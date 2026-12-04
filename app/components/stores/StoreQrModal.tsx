"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer } from "lucide-react";

/** Customer website store page; scanning the QR opens this. */
export const storePageUrl = (storeId: string) =>
  `https://thover.in/store?storeId=${encodeURIComponent(storeId)}`;

interface StoreQrModalProps {
  open: boolean;
  onClose: () => void;
  storeId: string;
  storeName: string;
}

const FONT = 'Roboto, "Segoe UI", "Helvetica Neue", Arial, sans-serif';

/**
 * Store QR card, same design as the Thover Business app: logo over the top
 * edge, store name, ID, QR to the customer store page and the purple
 * "We're now on Thover" footer, with a Print button below. Clicking
 * outside the card (or Escape) closes it.
 */
export default function StoreQrModal({
  open,
  onClose,
  storeId,
  storeName,
}: StoreQrModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const link = storePageUrl(storeId);

  // Prints the card's own HTML (inline styles, QR is an inline SVG), so it
  // stays sharp. <base> makes the logo path resolve on the print page, and
  // zero page margins stop the browser adding its date/URL header and footer.
  const handlePrint = () => {
    const el = cardRef.current;
    if (!el || printing) return;
    setPrinting(true);
    try {
      const win = window.open("", "_blank");
      if (!win) return;
      win.document.write(`<!DOCTYPE html><html><head>
<base href="${window.location.origin}/">
<title>Store QR - ${storeId}</title>
<style>
  @page { size: A4; margin: 0; }
  html, body { margin: 0; background: #ffffff; }
  body {
    display: flex; justify-content: center; padding-top: 20mm;
    font-family: ${FONT};
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .qr-card > div { border: 1px solid #E5E7EB; }
</style>
</head><body><div class="qr-card">${el.innerHTML}</div>
<script>
  var imgs = Array.prototype.slice.call(document.images);
  Promise.all(imgs.map(function (i) {
    return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; });
  })).then(function () {
    setTimeout(function () { window.print(); window.close(); }, 100);
  });
</script>
</body></html>`);
      win.document.close();
    } catch (e) {
      console.error("[store-qr] print error", e);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      style={{ fontFamily: FONT }}
    >
      <div
        className="flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Captured for printing; top padding leaves room for the logo */}
        <div ref={cardRef} style={{ paddingTop: 28, fontFamily: FONT }}>
          <div
            style={{
              width: 320,
              background: "#ffffff",
              borderRadius: 24,
              textAlign: "center",
            }}
          >
            {/* Logo on a white tile, half above the card's top edge */}
            <div style={{ display: "flex", justifyContent: "center" }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  marginTop: -28,
                  padding: 3,
                  background: "#ffffff",
                  borderRadius: 14,
                  boxSizing: "border-box",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/thover-logo.png"
                  alt="Thover"
                  style={{
                    display: "block",
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: 11,
                  }}
                />
              </div>
            </div>

            <div style={{ padding: "12px 24px 0" }}>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#000000",
                  lineHeight: 1.25,
                  wordBreak: "break-word",
                }}
              >
                {storeName || "Store Name"}
              </div>
              <div style={{ marginTop: 6, fontSize: 15, color: "#9CA3AF" }}>
                ID : {storeId}
              </div>
            </div>

            <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
              <QRCodeSVG
                value={link}
                size={210}
                level="M"
                fgColor="#000000"
                bgColor="#ffffff"
              />
            </div>

            {/* Purple footer with a gently curved top: the SVG draws the
                purple hump, the block below overlaps it by 1px (no seam). */}
            <div
              style={{
                marginTop: 28,
                borderRadius: "0 0 24px 24px",
                overflow: "hidden",
              }}
            >
              <svg
                viewBox="0 0 320 30"
                preserveAspectRatio="none"
                style={{ display: "block", width: "100%", height: 30 }}
              >
                <path d="M0,30 Q160,-6 320,30 L320,31 L0,31 Z" fill="#9333EA" />
              </svg>
              <div
                style={{
                  marginTop: -1,
                  padding: "19px 20px 28px",
                  color: "#ffffff",
                  background: "#9333EA",
                }}
              >
                <div style={{ fontSize: 24, fontWeight: 800, fontStyle: "italic" }}>
                  We&apos;re now on Thover
                </div>
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 15,
                    fontStyle: "italic",
                    lineHeight: 1.5,
                    opacity: 0.95,
                  }}
                >
                  Order online &amp; get it delivered
                  <br />
                  to your Doorstep
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={printing}
          style={{ fontFamily: FONT }}
          className="mt-4 flex h-12 w-[320px] items-center justify-center gap-2 rounded-xl bg-[#1C3B71] text-base font-semibold text-white shadow-md transition hover:bg-[#244a8c] disabled:opacity-60"
        >
          <Printer size={20} />
          {printing ? "Preparing..." : "Print"}
        </button>
      </div>
    </div>
  );
}
