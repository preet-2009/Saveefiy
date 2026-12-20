import type { CustomCategoryRule, ReceiptScanData } from '../types/finance';
import { categorizeExpense, detectRecurringFrequency } from './categories';
import { toLocalDateStr } from './dateUtils';

const NOISE_WORDS =
  /^(tax\s*invoice|invoice|receipt|bill|gstin|fssai|phone|tel|mob|date|time|total|sub\s*total|subtotal|grand\s*total|cash|change|balance|thank\s*you|thanks|visit\s*again|paid|upi|transaction|txn|utr|ref|debited|credited|from|to|bank|account|payment|successful|completed|google\s*pay|gpay|phonepe|paytm|bhim|inr|rs\.?|order\s*id|qty|rate|item|price|amount|cgst|sgst|round\s*off|discount)/i;

function normalizeExtractedDate(text: string): string {
  const iso = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso?.[1] && iso[2] && iso[3]) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (dmy?.[1] && dmy[2] && dmy[3]) {
    const d = Number.parseInt(dmy[1], 10);
    const m = Number.parseInt(dmy[2], 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      return `${dmy[3]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const named = text.match(
    /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[,\s]+(20\d{2})\b/i,
  );
  if (named?.[1] && named[2] && named[3]) {
    const dt = new Date(`${named[2]} ${named[1]}, ${named[3]} 12:00:00`);
    if (!Number.isNaN(dt.getTime())) return toLocalDateStr(dt);
  }
  return toLocalDateStr();
}

function parseReceiptAmount(text: string): number {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const priorityPatterns = [
    /(?:grand\s*total|net\s*total|amount\s*paid|total\s*amount|paid\s*to|you\s*paid|total|amount|debited)\D{0,12}[₹$€£]?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/i,
    /[₹$€£]\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/,
    /\b(?:rs\.?|inr)\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/i,
  ];

  for (const pat of priorityPatterns) {
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i] ?? '';
      if (/cgst|sgst|gst|tax\b|discount|saving|cashback|round|qty|phone|utr|ref|txn|order/i.test(line)) {
        continue;
      }
      const m = line.match(pat);
      if (m?.[1]) {
        const val = Number.parseFloat(m[1].replace(/,/g, ''));
        if (Number.isFinite(val) && val > 0 && val < 500_000) {
          return Math.round(val * 100) / 100;
        }
      }
    }
  }

  const candidates: number[] = [];
  for (const line of lines) {
    if (/utr|ref|txn|order|invoice|gst|phone|\b20\d{2}\b|\d{10,}/i.test(line)) continue;
    const matches = line.matchAll(/\b(\d{1,5}(?:\.\d{2})?)\b/g);
    for (const m of matches) {
      const val = Number.parseFloat(m[1] ?? '');
      if (Number.isFinite(val) && val >= 5 && val <= 100_000) candidates.push(val);
    }
  }
  return candidates.length > 0 ? Math.max(...candidates) : 0;
}

function parseReceiptMerchant(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/[^a-zA-Z0-9\s&'.-]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3);

  for (const line of lines) {
    const paidTo = line.match(/^(?:paid\s+to|to|merchant)\s+(.+)$/i);
    if (paidTo?.[1]) return paidTo[1].trim().slice(0, 40);
  }

  for (const line of lines.slice(0, 8)) {
    if (NOISE_WORDS.test(line)) continue;
    if (/^\d[\d\s./-]*$/.test(line)) continue;
    if (line.replace(/[^a-zA-Z]/g, '').length < 3) continue;
    return line.slice(0, 40);
  }

  return 'Scanned Receipt';
}

export function extractReceiptFieldsFromText(
  rawText: string,
  customRules: CustomCategoryRule[] = [],
): Pick<ReceiptScanData, 'merchant' | 'amount' | 'date' | 'category' | 'recurring'> {
  const merchant = parseReceiptMerchant(rawText);
  const amount = parseReceiptAmount(rawText);
  const date = normalizeExtractedDate(rawText);
  const auto = categorizeExpense(`${merchant} ${rawText.slice(0, 120)}`, customRules);
  const recurring = detectRecurringFrequency(rawText) !== null;
  return { merchant, amount, date, category: auto.category, recurring };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function scanReceiptImage(
  file: File,
  customRules: CustomCategoryRule[],
  onProgress?: (label: string) => void,
): Promise<ReceiptScanData> {
  const dataUrl = await fileToDataUrl(file);
  onProgress?.('Loading offline OCR engine…');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.(`Reading receipt… ${Math.round((m.progress ?? 0) * 100)}%`);
      }
    },
  });
  try {
    const result = await worker.recognize(file);
    const rawText = result.data.text ?? '';
    const extracted = extractReceiptFieldsFromText(rawText, customRules);
    return {
      id: `rcpt-${Date.now()}`,
      ...extracted,
      rawText,
      thumbnailDataUrl: dataUrl,
      engine: 'tesseract_ocr',
      status: 'pending',
    };
  } finally {
    await worker.terminate();
  }
}
