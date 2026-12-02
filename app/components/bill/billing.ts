// ==========================================
// BILLING HELPERS (client side)
// The server is the source of truth for every amount on a
// bill. calculatePreview mirrors its maths only so the
// cashier sees the right total before generating.
// ==========================================

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28] as const;

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "credit", label: "Credit (pay later)" },
] as const;

export type PaymentMode = (typeof PAYMENT_MODES)[number]["value"];

export const GST_STATES: { code: string; name: string }[] = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
  { code: "97", name: "Other Territory" },
];

export const stateName = (code?: string | null) =>
  GST_STATES.find((state) => state.code === code)?.name ?? "";

// ------------------------------------------
// FORMATTING
// ------------------------------------------

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const istParts = (value: string | Date) => {
  const date = new Date(value);
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);

  return {
    day: ist.getUTCDate(),
    month: MONTHS[ist.getUTCMonth()],
    year: ist.getUTCFullYear(),
    hours: ist.getUTCHours(),
    minutes: ist.getUTCMinutes(),
  };
};

/** "12 Sep 2026" (always 3-letter months, IST). */
export const formatDate = (value?: string | Date | null) => {
  if (!value) return "—";
  const p = istParts(value);
  return `${p.day} ${p.month} ${p.year}`;
};

/** "12 Sep 2026, 7:50 pm" (IST). */
export const formatDateTime = (value?: string | Date | null) => {
  if (!value) return "—";
  const p = istParts(value);
  const hour12 = p.hours % 12 || 12;
  const suffix = p.hours < 12 ? "am" : "pm";
  return `${p.day} ${p.month} ${p.year}, ${hour12}:${String(p.minutes).padStart(2, "0")} ${suffix}`;
};

export const formatMoney = (amount?: number | null) =>
  `₹${Number(amount ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// ------------------------------------------
// PRODUCT DISCOUNT (set on the product itself)
// ------------------------------------------

export interface ProductDiscount {
  title?: string;
  expiry?: string;
  type?: "percentage" | "flat";
  value?: number;
}

/** True when the product discount has a usable type/value and has not expired. */
export const isProductDiscountActive = (discount?: ProductDiscount | null, now = new Date()) => {
  if (!discount?.type || !discount.value || discount.value <= 0) return false;
  if (discount.expiry && new Date(discount.expiry).getTime() < now.getTime()) return false;
  return true;
};

/** Rupee amount taken off one unit of a product (never more than the price). */
export const productDiscountPerUnit = (price: number, discount?: ProductDiscount | null) => {
  if (!isProductDiscountActive(discount)) return 0;
  const raw =
    discount!.type === "percentage"
      ? (price * Math.min(discount!.value!, 100)) / 100
      : discount!.value!;
  return Math.min(Math.round(raw * 100) / 100, price);
};

/** "+91 78983 56009" for display. */
export const formatPhone = (phone?: string | null) => {
  if (!phone) return "";
  if (phone.startsWith("+")) return phone;
  if (phone.length === 10) return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
  return phone;
};

// ------------------------------------------
// VALIDATION
// ------------------------------------------

/** Same rules as the server: returns 10 digits, +<digits>, null (empty) or false (invalid). */
export const normalizePhone = (raw: string): string | null | false => {
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, "");

  if (!digits) return null;

  const international = trimmed.startsWith("+") || trimmed.startsWith("00");
  if (trimmed.startsWith("00")) digits = digits.slice(2);

  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);

  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (international && digits.length >= 8 && digits.length <= 15) return `+${digits}`;

  return false;
};

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const isValidGstin = (raw: string) => {
  const gstin = raw.trim().toUpperCase();

  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return false;
  if (!stateName(gstin.slice(0, 2))) return false;

  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = GSTIN_CHARS.indexOf(gstin.charAt(i)) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }

  return GSTIN_CHARS.charAt((36 - (sum % 36)) % 36) === gstin.charAt(14);
};

export const isValidHsn = (hsn: string) => /^[0-9]{4}([0-9]{2}){0,2}$/.test(hsn);

// ------------------------------------------
// PREVIEW CALCULATION (mirrors the server)
// ------------------------------------------

export interface PreviewLine {
  unitPrice: number;
  quantity: number;
  gstRate: number;
}

export const calculatePreview = (
  lines: PreviewLine[],
  discountType: "percentage" | "flat",
  discountValue: number
) => {
  const gross = lines.map((line) => Math.round(line.unitPrice * 100) * line.quantity);
  const subtotal = gross.reduce((sum, value) => sum + value, 0);

  const rawDiscount =
    discountType === "percentage"
      ? Math.round((subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100)
      : Math.round(Math.max(discountValue, 0) * 100);
  const discount = Math.min(rawDiscount, subtotal);

  let left = discount;
  let taxable = 0;
  let tax = 0;
  let net = 0;

  gross.forEach((value, index) => {
    const share =
      index === gross.length - 1
        ? left
        : subtotal === 0
          ? 0
          : Math.round((discount * value) / subtotal);
    left -= share;

    const lineTotal = value - share;
    const lineTaxable = Math.round((lineTotal * 100) / (100 + lines[index]!.gstRate));

    taxable += lineTaxable;
    tax += lineTotal - lineTaxable;
    net += lineTotal;
  });

  const rounded = Math.round(net / 100) * 100;

  return {
    subtotal: subtotal / 100,
    discount: discount / 100,
    discountExceeds: rawDiscount > subtotal,
    taxable: taxable / 100,
    tax: tax / 100,
    roundOff: (rounded - net) / 100,
    grandTotal: rounded / 100,
  };
};

// ------------------------------------------
// AMOUNT IN WORDS (Indian system)
// ------------------------------------------

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const twoDigits = (n: number) =>
  n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;

const threeDigits = (n: number) => {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  return [hundred ? `${ONES[hundred]} Hundred` : "", rest ? twoDigits(rest) : ""]
    .filter(Boolean)
    .join(" ");
};

export const amountInWords = (amount: number) => {
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);

  if (rupees === 0 && paise === 0) return "Rupees Zero Only";

  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;

  if (crore) parts.push(`${crore >= 100 ? threeDigits(crore) : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  let words = `Rupees ${parts.join(" ") || "Zero"}`;
  if (paise) words += ` and ${twoDigits(paise)} Paise`;

  return `${words} Only`;
};

/** Random id used as an idempotency key for one bill. */
export const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
