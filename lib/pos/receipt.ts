import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import QRCode from 'qrcode';
import { COMPANY_IDENTITY } from '@/lib/pos/company';
import { formatDateTime, formatMoney, formatQty } from '@/lib/pos/format';
import { SALE_METHOD_LABEL } from '@/lib/pos/labels';
import type { PosSale, PosShop } from '@/lib/pos/types';

export interface ReceiptMeta {
  shop: PosShop;
  vendeurName: string;
}

// 80 mm thermal roll, expressed in PDF points (72 pt/in).
const RECEIPT_WIDTH_PT = 227;
const HEIGHT_BASE_PT = 510;
const HEIGHT_PER_ITEM_PT = 40;
const HEIGHT_ITEM_EXTRA_LINE_PT = 14;
const HEIGHT_CREDIT_PT = 32;
const HEIGHT_NOTE_PT = 24;
const HEIGHT_NOTE_EXTRA_LINE_PT = 12;
const HEIGHT_WEBSITE_PT = 14;
const ITEM_NAME_CHARS_PER_LINE = 38;
const NOTE_CHARS_PER_LINE = 44;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReceiptQrPayload(sale: PosSale): string {
  return `APCC|${sale.reference}|${formatMoney(sale.total, sale.currency)}`;
}

function ensureTextEncoder(): void {
  if (typeof globalThis.TextEncoder !== 'undefined') return;
  // Hermes may not expose TextEncoder; qrcode needs it to encode byte segments.
  class MinimalTextEncoder {
    encode(input = ''): Uint8Array {
      const bytes: number[] = [];
      for (const char of input) {
        const code = char.codePointAt(0) ?? 0;
        if (code < 0x80) {
          bytes.push(code);
        } else if (code < 0x800) {
          bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code < 0x10000) {
          bytes.push(
            0xe0 | (code >> 12),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f),
          );
        } else {
          bytes.push(
            0xf0 | (code >> 18),
            0x80 | ((code >> 12) & 0x3f),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f),
          );
        }
      }
      return new Uint8Array(bytes);
    }
  }
  (globalThis as { TextEncoder?: unknown }).TextEncoder = MinimalTextEncoder;
}

function buildQrSvg(payload: string): string {
  ensureTextEncoder();
  const { modules } = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const size = modules.size;
  const cells: string[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (modules.get(row, col)) {
        cells.push(`M${col},${row}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path d="${cells.join('')}" fill="#000000"/></svg>`;
}

function estimatedLines(text: string, charsPerLine: number): number {
  return Math.max(1, Math.ceil(text.length / charsPerLine));
}

function estimateReceiptHeight(sale: PosSale, meta: ReceiptMeta): number {
  const remainingCents = Math.round(Number(sale.remainingBalance) * 100);
  const shopLines = (meta.shop.address ? 12 : 0) + (meta.shop.phone ? 12 : 0);
  const itemsHeight = sale.items.reduce(
    (sum, item) =>
      sum +
      HEIGHT_PER_ITEM_PT +
      (estimatedLines(item.name, ITEM_NAME_CHARS_PER_LINE) - 1) * HEIGHT_ITEM_EXTRA_LINE_PT,
    0,
  );
  const notesHeight = sale.notes
    ? HEIGHT_NOTE_PT +
      (estimatedLines(sale.notes, NOTE_CHARS_PER_LINE) - 1) * HEIGHT_NOTE_EXTRA_LINE_PT
    : 0;
  return (
    HEIGHT_BASE_PT +
    shopLines +
    itemsHeight +
    (remainingCents > 0 ? HEIGHT_CREDIT_PT : 0) +
    notesHeight +
    HEIGHT_WEBSITE_PT
  );
}

export function buildReceiptHtml(sale: PosSale, meta: ReceiptMeta): string {
  const { shop, vendeurName } = meta;
  const method = SALE_METHOD_LABEL[sale.paymentMethod];
  const clientName = sale.customer?.name ?? 'Anonyme';
  const remainingCents = Math.round(Number(sale.remainingBalance) * 100);
  const qrSvg = buildQrSvg(buildReceiptQrPayload(sale));

  const shopDetails = [
    shop.address ? `<div class="small">${escapeHtml(shop.address)}</div>` : '',
    shop.phone ? `<div class="small">Tél. ${escapeHtml(shop.phone)}</div>` : '',
  ].join('');

  const itemBlocks = sale.items
    .map(
      (item) => `
        <div class="item">
          <div class="item-name">${escapeHtml(item.name)}</div>
          <div class="item-detail">
            <span>${formatQty(item.quantity)} × ${formatMoney(item.unitPrice, sale.currency)}</span>
            <span class="bold">${formatMoney(item.total, sale.currency)}</span>
          </div>
        </div>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Facture ${escapeHtml(sale.reference)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      width: 80mm;
      padding: 5mm 4mm 6mm;
      background: #ffffff;
      color: #000000;
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .small { font-size: 10.5px; line-height: 1.4; }
    .company { font-size: 22px; font-weight: 800; letter-spacing: 1.5px; line-height: 1.15; }
    .legal { font-size: 10.5px; line-height: 1.4; }
    .legal .label { font-weight: 700; }
    .shop { margin-top: 9px; padding-top: 8px; border-top: 1.5px solid #000000; }
    .shop-name { font-size: 14px; font-weight: 700; }
    .rule { border: 0; border-top: 1px dashed #000000; margin: 8px 0; }
    .rule-strong { border: 0; border-top: 2px solid #000000; margin: 10px 0; }
    .doc-title { font-size: 19px; font-weight: 800; letter-spacing: 3px; }
    .doc-ref {
      display: inline-block;
      margin-top: 4px;
      border: 1.5px solid #000000;
      padding: 3px 10px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .row { display: flex; justify-content: space-between; gap: 10px; padding: 1.5px 0; }
    .row .label { flex-shrink: 0; font-weight: 600; }
    .row .value { text-align: right; font-weight: 600; word-break: break-word; }
    .table-head {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      padding-bottom: 4px;
      border-bottom: 1.5px solid #000000;
    }
    .item { padding: 6px 0; border-bottom: 1px dotted #000000; }
    .item:last-child { border-bottom: 0; }
    .item-name { font-weight: 700; text-transform: uppercase; }
    .item-detail { display: flex; justify-content: space-between; gap: 10px; margin-top: 2px; font-size: 11.5px; }
    .total-block {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border: 2px solid #000000;
      padding: 7px 9px;
      margin: 6px 0 8px;
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.5px;
    }
    .credit {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      border: 1.5px dashed #000000;
      padding: 6px 9px;
      margin-top: 6px;
      font-size: 12px;
      font-weight: 800;
    }
    .note {
      margin-top: 8px;
      padding-left: 6px;
      border-left: 3px solid #000000;
      font-size: 11px;
      word-break: break-word;
    }
    .footer { margin-top: 10px; padding-top: 8px; border-top: 1.5px solid #000000; }
    .thanks { font-size: 13px; font-weight: 800; letter-spacing: 1px; }
    .qr { width: 104px; height: 104px; margin: 8px auto 6px; }
    .qr svg { width: 100%; height: 100%; display: block; }
    .legal-footer { font-size: 9px; line-height: 1.35; margin-top: 4px; }
    .website { font-size: 11px; font-weight: 700; letter-spacing: 0.6px; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="center">
    <div class="company">${escapeHtml(COMPANY_IDENTITY.name)}</div>
    <div class="legal"><span class="label">RCCM :</span> ${escapeHtml(COMPANY_IDENTITY.rccm)}</div>
    <div class="legal"><span class="label">ID.NAT :</span> ${escapeHtml(COMPANY_IDENTITY.idNat)}</div>
    <div class="legal"><span class="label">N° Impôt :</span> ${escapeHtml(COMPANY_IDENTITY.taxNumber)}</div>
  </div>

  <div class="center shop">
    <div class="shop-name">${escapeHtml(shop.name)}</div>
    ${shopDetails}
  </div>

  <hr class="rule-strong" />

  <div class="center">
    <div class="doc-title">FACTURE</div>
    <div class="doc-ref">N° ${escapeHtml(sale.reference)}</div>
  </div>

  <hr class="rule" />

  <div class="row"><span class="label">DATE</span><span class="value">${formatDateTime(sale.createdAt)}</span></div>
  <div class="row"><span class="label">VENDEUR</span><span class="value">${escapeHtml(vendeurName)}</span></div>
  <div class="row"><span class="label">CLIENT</span><span class="value">${escapeHtml(clientName)}</span></div>
  <div class="row"><span class="label">PAIEMENT</span><span class="value">${escapeHtml(method)}</span></div>

  <hr class="rule" />

  <div class="table-head"><span>Article</span><span>Montant</span></div>
  ${itemBlocks}

  <hr class="rule-strong" />

  <div class="total-block">
    <span>TOTAL</span>
    <span>${formatMoney(sale.total, sale.currency)}</span>
  </div>

  <div class="row"><span class="label">PAYÉ (${escapeHtml(method)})</span><span class="value">${formatMoney(sale.paidAmount, sale.currency)}</span></div>
  ${
    remainingCents > 0
      ? `<div class="credit"><span>RESTE À CRÉDIT</span><span>${formatMoney(sale.remainingBalance, sale.currency)}</span></div>`
      : ''
  }
  ${sale.notes ? `<div class="note"><span class="bold">Note :</span> ${escapeHtml(sale.notes)}</div>` : ''}

  <div class="center footer">
    <div class="thanks">MERCI DE VOTRE CONFIANCE</div>
    <div class="qr">${qrSvg}</div>
    <div class="small">Facture N° ${escapeHtml(sale.reference)}</div>
    <div class="small">${formatDateTime(sale.createdAt)}</div>
    <div class="legal-footer">
      ${escapeHtml(COMPANY_IDENTITY.name)} · RCCM ${escapeHtml(COMPANY_IDENTITY.rccm)}<br />
      ID.NAT ${escapeHtml(COMPANY_IDENTITY.idNat)} · N° Impôt ${escapeHtml(COMPANY_IDENTITY.taxNumber)}
    </div>
    <div class="website">${escapeHtml(COMPANY_IDENTITY.website)}</div>
  </div>
</body>
</html>`;
}

function printOptions(sale: PosSale, meta: ReceiptMeta) {
  return {
    html: buildReceiptHtml(sale, meta),
    width: RECEIPT_WIDTH_PT,
    height: estimateReceiptHeight(sale, meta),
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  };
}

export async function shareSaleReceiptPdf(sale: PosSale, meta: ReceiptMeta): Promise<void> {
  const { uri } = await Print.printToFileAsync(printOptions(sale, meta));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `Facture ${sale.reference}`,
    });
  }
}

export async function printSaleReceiptPdf(sale: PosSale, meta: ReceiptMeta): Promise<void> {
  await Print.printAsync(printOptions(sale, meta));
}
