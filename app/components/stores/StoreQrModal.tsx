"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import domtoimage from "dom-to-image-more";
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

  const handlePrint = async () => {
    const el = cardRef.current;
    if (!el || printing) return;
    try {
      setPrinting(true);
      const dataUrl = await domtoimage.toPng(el, {
        quality: 1,
        cacheBust: true,
        width: el.scrollWidth * 3,
        height: el.scrollHeight * 3,
        style: { transform: "scale(3)", transformOrigin: "top left" },
      });
      const win = window.open("", "_blank");
      if (!win) return;
      win.document.write(`<!DOCTYPE html><html><head><title>Store QR - ${storeId}</title>
<style>@page{margin:12mm}html,body{margin:0}body{display:flex;justify-content:center}img{width:90mm;margin-top:10mm}</style>
</head><body><img src="${dataUrl}" onload="setTimeout(function(){window.print();window.close();},150)"/></body></html>`);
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

            {/* Purple footer with a gently curved top */}
            <div
              style={{
                marginTop: 28,
                background: "#9333EA",
                borderRadius: "0 0 24px 24px",
                overflow: "hidden",
              }}
            >
              <svg
                viewBox="0 0 320 30"
                preserveAspectRatio="none"
                style={{ display: "block", width: "100%", height: 30 }}
              >
                <path d="M0,0 L320,0 L320,30 Q160,-6 0,30 Z" fill="#ffffff" />
              </svg>
              <div style={{ padding: "18px 20px 28px", color: "#ffffff" }}>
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
