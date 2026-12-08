/**
 * Save / print helpers for store QR codes. Everything runs in the browser:
 * the QR is an inline SVG, so it is rasterised (save) or copied as-is
 * (print) without any of the surrounding page UI.
 */

/** File-name-safe version of a store id or name. */
export const qrFileName = (base: string) =>
  `store-qr-${(base || "store").replace(/[^a-z0-9_-]+/gi, "-")}.png`;

export const downloadDataUrl = (dataUrl: string, fileName: string) => {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

/**
 * Renders a QR <svg> to a PNG data URL on a white square with a quiet-zone
 * margin, at `size` px (large by default so it stays sharp when printed).
 */
export const svgToPng = (
  svg: SVGSVGElement,
  size = 1024,
  margin = 64
): Promise<string> =>
  new Promise((resolve, reject) => {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const xml = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size + margin * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas unavailable"));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, margin, margin, size, size);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("QR image failed to load"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });

/**
 * Opens a blank window holding only `bodyHtml`, prints it, and closes it.
 * Zero page margins stop the browser adding its date/URL header and footer.
 */
export const printOnly = (bodyHtml: string, title: string, extraCss = "") => {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(`<!DOCTYPE html><html><head>
<base href="${window.location.origin}/">
<title>${title.replace(/</g, "&lt;")}</title>
<style>
  @page { size: A4; margin: 0; }
  html, body { margin: 0; background: #ffffff; }
  body {
    display: flex; justify-content: center; padding-top: 20mm;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  ${extraCss}
</style>
</head><body>${bodyHtml}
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
  return true;
};
