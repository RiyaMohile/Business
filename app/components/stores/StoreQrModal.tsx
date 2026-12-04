"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import domtoimage from "dom-to-image-more";
import { Download, Printer, X } from "lucide-react";

/** Customer website store page; scanning the QR opens this. */
export const storePageUrl = (storeId: string) =>
  `https://thover.in/store?storeId=${encodeURIComponent(storeId)}`;

interface StoreQrModalProps {
  open: boolean;
  onClose: () => void;
  storeId: string;
  storeName: string;
}

/**
 * Store QR card, same design as the Thover Business app: logo, store name,
 * ID, QR to the customer store page and the purple "We're now on Thover"
 * footer. Can be printed or downloaded as a PNG.
 */
export default function StoreQrModal({
  open,
  onClose,
  storeId,
  storeName,
}: StoreQrModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"" | "print" | "download">("");

  if (!open) return null;

  const link = storePageUrl(storeId);
  const fileName = `Store-QR-${storeId}.png`;

  const capture = async () => {
    const el = cardRef.current;
    if (!el) throw new Error("QR card not mounted");
    return domtoimage.toPng(el, {
      quality: 1,
      cacheBust: true,
      width: el.scrollWidth * 3,
      height: el.scrollHeight * 3,
      style: {
        transform: "scale(3)",
        transformOrigin: "top left",
      },
    });
  };

  const handleDownload = async () => {
    try {
      setBusy("download");
      const dataUrl = await capture();
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = fileName;
      a.click();
    } catch (e) {
      console.error("[store-qr] download error", e);
    } finally {
      setBusy("");
    }
  };

  const handlePrint = async () => {
    try {
      setBusy("print");
      const dataUrl = await capture();
      const win = window.open("", "_blank");
      if (!win) return;
      win.document.write(`<!DOCTYPE html><html><head><title>Store QR - ${storeId}</title>
<style>@page{margin:12mm}html,body{margin:0;height:100%}body{display:flex;align-items:flex-start;justify-content:center}img{width:90mm;margin-top:10mm}</style>
</head><body><img src="${dataUrl}" onload="setTimeout(function(){window.print();window.close();},150)"/></body></html>`);
      win.document.close();
    } catch (e) {
      console.error("[store-qr] print error", e);
    } finally {
      setBusy("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -right-3 -top-1 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-gray-600 shadow hover:bg-gray-100"
        >
          <X size={18} />
        </button>

        {/* Captured for print / download; padding leaves room for the logo */}
        <div ref={cardRef} style={{ paddingTop: 28, background: "transparent" }}>
          <div
            style={{
              width: 320,
              background: "#ffffff",
              borderRadius: 24,
              overflow: "hidden",
              fontFamily: "Roboto, Arial, sans-serif",
              textAlign: "center",
            }}
          >
            {/* Logo, overlapping the top edge */}
            <div style={{ marginTop: -24, display: "flex", justifyContent: "center" }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  background: "#ffffff",
                  borderRadius: 14,
                  border: "3px solid #ffffff",
                  overflow: "hidden",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/thover-logo.png"
                  alt="Thover"
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 11 }}
                />
              </div>
            </div>

            <div style={{ padding: "0 24px" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#000000", wordBreak: "break-word" }}>
                {storeName || "Store Name"}
              </div>
              <div style={{ marginTop: 4, fontSize: 14, color: "#9CA3AF" }}>
                ID : {storeId}
              </div>
            </div>

            <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
              <QRCodeSVG value={link} size={200} level="M" fgColor="#000000" bgColor="#ffffff" />
            </div>

            {/* Purple footer with curved top */}
            <div style={{ marginTop: 24, position: "relative", background: "#9333EA" }}>
              <svg
                viewBox="0 0 320 28"
                preserveAspectRatio="none"
                style={{ display: "block", width: "100%", height: 28 }}
              >
                <path d="M0,0 L0,28 L320,28 L320,22 Q160,-10 0,22 Z" fill="#9333EA" />
                <path d="M0,0 L320,0 L320,22 Q160,-10 0,22 Z" fill="#ffffff" />
              </svg>
              <div style={{ padding: "20px 20px 24px", color: "#ffffff" }}>
                <div style={{ fontSize: 22, fontWeight: 700, fontStyle: "italic" }}>
                  We&apos;re now on Thover
                </div>
                <div style={{ marginTop: 8, fontSize: 14, fontStyle: "italic", lineHeight: 1.45 }}>
                  Order online &amp; get it delivered
                  <br />
                  to your Doorstep
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex w-[320px] gap-3">
          <button
            type="button"
            onClick={handlePrint}
            disabled={!!busy}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] font-semibold text-white hover:bg-[#1e40af] disabled:opacity-60"
          >
            <Printer size={18} />
            {busy === "print" ? "Preparing..." : "Print"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!!busy}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-[#1E3A8A] hover:bg-gray-100 disabled:opacity-60"
          >
            <Download size={18} />
            {busy === "download" ? "Saving..." : "Download"}
          </button>
        </div>

        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 max-w-[320px] break-all text-center text-xs text-white/90 underline"
        >
          {link}
        </a>
      </div>
    </div>
  );
}
