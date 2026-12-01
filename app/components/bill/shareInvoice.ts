import domtoimage from "dom-to-image-more";
import { logBillShare, type Bill } from "@/app/services/billApi";
import { formatMoney } from "./billing";

/**
 * Logs the send on the bill, turns the invoice on screen into a PNG and
 * hands it to WhatsApp: the native share sheet where the browser supports
 * sharing files (phones), otherwise the PNG is downloaded and WhatsApp
 * opens with a ready message so the image can be attached.
 *
 * The log records that the bill was sent from the app; WhatsApp does not
 * report whether the customer received it.
 */
export const shareInvoiceOnWhatsApp = async (bill: Bill, phone?: string | null) => {
  const element = document.getElementById("invoice-sheet");

  if (!element) throw new Error("Open the invoice to share it.");

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({
      files: [new File([""], "bill.png", { type: "image/png" })],
    });

  // Open the tab now, while we still have the click, so pop-up
  // blockers don't stop it after the async work below.
  const whatsappTab = canShareFiles ? null : window.open("", "_blank");

  try {
    const logged = await logBillShare(bill._id, "whatsapp", phone ?? bill.customerPhone);
    const number = logged.whatsappNumber;

    const message =
      bill.documentType === "credit_note"
        ? `Credit note ${bill.billNo} from ${bill.storeName ?? "our store"} for ${formatMoney(bill.grandTotal)}.`
        : `Invoice ${bill.billNo} from ${bill.storeName ?? "our store"} for ${formatMoney(bill.grandTotal)}. Thank you for shopping with us!`;

    const dataUrl = await domtoimage.toPng(element, {
      bgcolor: "#ffffff",
      quality: 1,
      cacheBust: true,
      width: element.scrollWidth,
      height: element.scrollHeight,
    });

    const blob = await (await fetch(dataUrl)).blob();
    const fileName = `${bill.billNo.replace(/[^A-Za-z0-9-]+/g, "-")}.png`;
    const file = new File([blob], fileName, { type: "image/png" });

    if (canShareFiles) {
      await navigator.share({ title: bill.billNo, text: message, files: [file] });
      return { downloaded: false };
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    const waUrl = `https://wa.me/${number ?? ""}?text=${encodeURIComponent(message)}`;

    if (whatsappTab) whatsappTab.location.href = waUrl;
    else window.open(waUrl, "_blank");

    return { downloaded: true };
  } catch (error) {
    whatsappTab?.close();
    throw error;
  }
};
