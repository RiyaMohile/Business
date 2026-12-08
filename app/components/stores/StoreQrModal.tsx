"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, Printer } from "lucide-react";
import { downloadDataUrl, printOnly, qrFileName, svgToPng } from "./qrExport";

/** Customer website store page; scanning the QR opens this. */
export const storePageUrl = (storeId: string) =>
  `https://thover.in/store?storeId=${encodeURIComponent(storeId)}`;

interface StoreQrModalProps {
  open: boolean;
  onClose: () => void;
  storeId: string;
  storeName: string;
  /** Show a "Copy Link" button under Print / Save (business dashboard). */
  showCopyLink?: boolean;
}

const FONT = 'Roboto, "Segoe UI", "Helvetica Neue", Arial, sans-serif';

/**
 * Store QR card, same design as the Thover Business app: logo over the top
 * edge, store name, ID, QR to the customer store page and the purple
 * "We're now on Thover" footer, with Print and Save buttons below. Print
 * and Save output only the QR code itself, not the card around it. Clicking
 * outside the card (or Escape) closes it.
 */
export default function StoreQrModal({
  open,
  onClose,
  storeId,
  storeName,
  showCopyLink = false,
}: StoreQrModalProps) {
  const qrRef = useRef<HTMLDivElement>(null);
  const [printing, setPrinting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const link = storePageUrl(storeId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("[store-qr] copy error", e);
    }
  };

  const getQrSvg = () =>
    qrRef.current?.querySelector("svg") as SVGSVGElement | null;

  // Prints only the QR (inline SVG, so it stays sharp).
  const handlePrint = () => {
    const svg = getQrSvg();
    if (!svg || printing) return;
    setPrinting(true);
    try {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("width", "320");
      clone.setAttribute("height", "320");
      printOnly(clone.outerHTML, `Store QR - ${storeId}`);
    } catch (e) {
      console.error("[store-qr] print error", e);
    } finally {
      setPrinting(false);
    }
  };

  // Saves only the QR as a high-resolution PNG.
  const handleSave = async () => {
    const svg = getQrSvg();
    if (!svg || saving) return;
    setSaving(true);
    try {
      downloadDataUrl(await svgToPng(svg), qrFileName(storeId));
    } catch (e) {
      console.error("[store-qr] save error", e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      style={{ fontFamily: FONT }}
    >
      <div
        className="flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top padding leaves room for the logo */}
        <div style={{ paddingTop: 28, fontFamily: FONT }}>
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

            <div
              ref={qrRef}
              style={{ marginTop: 20, display: "flex", justifyContent: "center" }}
            >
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

        <div className="mt-4 flex w-[320px] gap-3">
          <button
            type="button"
            onClick={handlePrint}
            disabled={printing}
            style={{ fontFamily: FONT }}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1C3B71] text-base font-semibold text-white shadow-md transition hover:bg-[#244a8c] disabled:opacity-60"
          >
            <Printer size={20} />
            {printing ? "Preparing..." : "Print"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{ fontFamily: FONT }}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#1C3B71] bg-white text-base font-semibold text-[#1C3B71] shadow-md transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Download size={20} />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>

        {showCopyLink && (
          <button
            type="button"
            onClick={handleCopy}
            style={{ fontFamily: FONT }}
            className="mt-3 flex h-12 w-[320px] items-center justify-center gap-2 rounded-xl bg-violet-600 text-base font-semibold text-white shadow-md transition hover:bg-violet-700"
          >
            {copied ? <Check size={20} /> : <Copy size={20} />}
            {copied ? "Link Copied!" : "Copy Link"}
          </button>
        )}
      </div>
    </div>
  );
}
