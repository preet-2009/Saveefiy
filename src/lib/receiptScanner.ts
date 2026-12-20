import type {
  CustomCategoryRule,
  MultimodalApiKeys,
  ReceiptScanData,
} from '../types/finance';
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

  // 1. Prefer lines with explicit Total / Paid / Amount labels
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

  // 2. Fallback: pick largest reasonable decimal or standalone currency-like number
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

  // UPI screenshots often have "Paid to <Merchant>"
  for (const line of lines) {
    const paidTo = line.match(/^(?:paid\s+to|to|merchant)\s+(.+)$/i);
    if (paidTo?.[1]) return paidTo[1].trim().slice(0, 40);
  }

  // Otherwise pick the first clean non-noise line near the top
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

function parseJsonReceipt(raw: string): { merchant?: string; amount?: number; date?: string; recurring?: boolean } {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Vision model returned non-JSON output.');
  return JSON.parse(match[0]) as { merchant?: string; amount?: number; date?: string; recurring?: boolean };
}

async function scanWithGeminiVision(
  base64: string,
  mimeType: string,
  apiKey: string,
): Promise<{ merchant?: string; amount?: number; date?: string; recurring?: boolean; rawText: string }> {
  const prompt =
    'Extract receipt or UPI payment screenshot details and reply ONLY with strict JSON: {"merchant":"short store/recipient name","amount":number,"date":"YYYY-MM-DD or empty","recurring":boolean}.';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0.1 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini Vision returned HTTP ${res.status}.`);
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return { ...parseJsonReceipt(rawText), rawText };
}

async function scanWithOpenAiVision(
  dataUrl: string,
  apiKey: string,
): Promise<{ merchant?: string; amount?: number; date?: string; recurring?: boolean; rawText: string }> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract receipt or UPI payment screenshot details and reply ONLY with strict JSON: {"merchant":"short store/recipient name","amount":number,"date":"YYYY-MM-DD or empty","recurring":boolean}.',
            },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 180,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI Vision returned HTTP ${res.status}.`);
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = json.choices?.[0]?.message?.content ?? '';
  return { ...parseJsonReceipt(rawText), rawText };
}

export async function scanReceiptImage(
  file: File,
  keys: MultimodalApiKeys,
  customRules: CustomCategoryRule[],
  onProgress?: (label: string) => void,
): Promise<ReceiptScanData> {
  const dataUrl = await fileToDataUrl(file);
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  const mimeType = file.type || 'image/jpeg';

  // 1. Optional Gemini Vision (super accurate on stylized UPI screenshots!)
  if (keys.geminiApiKey.trim()) {
    onProgress?.('Scanning with Gemini Vision…');
    const v = await scanWithGeminiVision(base64, mimeType, keys.geminiApiKey.trim());
    const merchant = (v.merchant ?? 'Scanned Receipt').trim() || 'Scanned Receipt';
    const amount = Number.isFinite(v.amount) && (v.amount ?? 0) > 0 ? Math.round((v.amount ?? 0) * 100) / 100 : 0;
    const date = v.date && /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? v.date : toLocalDateStr();
    return {
      id: `rcpt-${Date.now()}`,
      merchant,
      amount,
      date,
      category: categorizeExpense(merchant, customRules).category,
      recurring: Boolean(v.recurring),
      rawText: v.rawText,
      thumbnailDataUrl: dataUrl,
      engine: 'gemini_vision',
      status: 'pending',
    };
  }

  // 2. Optional OpenAI Vision
  if (keys.openaiApiKey.trim()) {
    onProgress?.('Scanning with OpenAI Vision…');
    const v = await scanWithOpenAiVision(dataUrl, keys.openaiApiKey.trim());
    const merchant = (v.merchant ?? 'Scanned Receipt').trim() || 'Scanned Receipt';
    const amount = Number.isFinite(v.amount) && (v.amount ?? 0) > 0 ? Math.round((v.amount ?? 0) * 100) / 100 : 0;
    const date = v.date && /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? v.date : toLocalDateStr();
    return {
      id: `rcpt-${Date.now()}`,
      merchant,
      amount,
      date,
      category: categorizeExpense(merchant, customRules).category,
      recurring: Boolean(v.recurring),
      rawText: v.rawText,
      thumbnailDataUrl: dataUrl,
      engine: 'openai_vision',
      status: 'pending',
    };
  }

  // 3. Built-in client-side Tesseract.js OCR (zero API key!)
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
