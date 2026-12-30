import * as SunmiPrinterLibrary from '@mitsuharu/react-native-sunmi-printer-library';
import { Platform } from 'react-native';
import { COMPANY_IDENTITY } from '@/lib/pos/company';
import { formatDateTime, formatMoney, formatQty } from '@/lib/pos/format';
import { SALE_METHOD_LABEL } from '@/lib/pos/labels';
import { buildReceiptQrPayload, type ReceiptMeta } from '@/lib/pos/receipt';
import type { PosSale } from '@/lib/pos/types';

const BODY_FONT = 24;
const LARGE_FONT = 32;
const FALLBACK_PIXEL_WIDTH = 384;
const CHAR_PIXEL_WIDTH = 12;

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxChars) {
        const chunk = word.slice(i, i + maxChars);
        if (chunk.length === maxChars) lines.push(chunk);
        else current = chunk;
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function setBold(on: boolean): Promise<void> {
  try {
    await SunmiPrinterLibrary.setTextStyle('bold', on);
  } catch {
    // Text style toggles are best-effort; keep printing the receipt.
  }
}

async function setFontSize(size: number): Promise<void> {
  try {
    await SunmiPrinterLibrary.setFontSize(size);
  } catch {
    // Keep current font size when the model rejects a size.
  }
}

/**
 * Prints a professional POS invoice on the Sunmi internal thermal printer.
 * Uses the default 24 px body font and 32 px emphasis so text stays dark and legible.
 * Returns false when not on Android or when printing fails, so callers can fall back.
 */
export async function printSunmiReceipt(sale: PosSale, meta: ReceiptMeta): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const method = SALE_METHOD_LABEL[sale.paymentMethod];
  const clientName = sale.customer?.name ?? 'Anonyme';
  const remainingCents = Math.round(Number(sale.remainingBalance) * 100);

  try {
    await SunmiPrinterLibrary.prepare();

    let pixelWidth = FALLBACK_PIXEL_WIDTH;
    try {
      const info = await SunmiPrinterLibrary.getPrinterInfo();
      if (info.pixelWidth > 0) pixelWidth = info.pixelWidth;
    } catch {
      // Fall back to the 58 mm printhead width.
    }
    const maxChars = Math.max(24, Math.floor((pixelWidth - 12) / CHAR_PIXEL_WIDTH));

    const printWrapped = async (text: string) => {
      for (const line of wrapText(text, maxChars)) {
        await SunmiPrinterLibrary.printText(line);
      }
    };

    await SunmiPrinterLibrary.setAlignment('center');
    await setFontSize(BODY_FONT);

    // Company legal header
    await setBold(true);
    await setFontSize(LARGE_FONT);
    await SunmiPrinterLibrary.printText(COMPANY_IDENTITY.name);
    await setFontSize(BODY_FONT);
    await setBold(false);
    await printWrapped(`RCCM : ${COMPANY_IDENTITY.rccm}`);
    await printWrapped(`ID.NAT : ${COMPANY_IDENTITY.idNat}`);
    await printWrapped(`N° Impôt : ${COMPANY_IDENTITY.taxNumber}`);

    await SunmiPrinterLibrary.printHR('line');

    // Shop details
    await setBold(true);
    await printWrapped(meta.shop.name);
    await setBold(false);
    if (meta.shop.address) await printWrapped(meta.shop.address);
    if (meta.shop.phone) await printWrapped(`Tél. ${meta.shop.phone}`);

    await SunmiPrinterLibrary.printHR('line');

    // Document title
    await setBold(true);
    await setFontSize(LARGE_FONT);
    await SunmiPrinterLibrary.printText('FACTURE');
    await setFontSize(BODY_FONT);
    await SunmiPrinterLibrary.printText(`N° ${sale.reference}`);
    await setBold(false);

    await SunmiPrinterLibrary.printHR('line');

    // Sale metadata
    await SunmiPrinterLibrary.setAlignment('left');
    await setBold(true);
    await printWrapped(`Date : ${formatDateTime(sale.createdAt)}`);
    await printWrapped(`Vendeur : ${meta.vendeurName}`);
    await setBold(false);
    await printWrapped(`Client : ${clientName}`);
    await printWrapped(`Paiement : ${method}`);

    await SunmiPrinterLibrary.printHR('line');

    // Items table
    await setBold(true);
    await SunmiPrinterLibrary.printColumnsString(['ARTICLE', 'MONTANT'], [20, 12], ['left', 'right']);
    await setBold(false);
    await SunmiPrinterLibrary.printHR('line');

    for (const item of sale.items) {
      await setBold(true);
      await printWrapped(item.name.toUpperCase());
      await setBold(false);
      await SunmiPrinterLibrary.printColumnsString(
        [
          `${formatQty(item.quantity)} x ${formatMoney(item.unitPrice, sale.currency)}`,
          formatMoney(item.total, sale.currency),
        ],
        [20, 12],
        ['left', 'right'],
      );
    }

    await SunmiPrinterLibrary.printHR('double');

    // Totals
    await SunmiPrinterLibrary.setAlignment('right');
    const totalLine = `TOTAL ${formatMoney(sale.total, sale.currency)}`;
    const totalFont =
      totalLine.length * Math.round(LARGE_FONT * 0.5) <= pixelWidth - 16 ? LARGE_FONT : BODY_FONT;
    await setBold(true);
    await setFontSize(totalFont);
    await SunmiPrinterLibrary.printText(totalLine);
    await setFontSize(BODY_FONT);
    await SunmiPrinterLibrary.printText(
      `PAYÉ (${method}) : ${formatMoney(sale.paidAmount, sale.currency)}`,
    );
    if (remainingCents > 0) {
      await SunmiPrinterLibrary.printText(
        `RESTE À CRÉDIT : ${formatMoney(sale.remainingBalance, sale.currency)}`,
      );
    }
    await setBold(false);

    if (sale.notes) {
      await SunmiPrinterLibrary.setAlignment('left');
      await setBold(true);
      await SunmiPrinterLibrary.printText('NOTE');
      await setBold(false);
      await printWrapped(sale.notes);
    }

    await SunmiPrinterLibrary.printHR('line');

    // Footer
    await SunmiPrinterLibrary.setAlignment('center');
    try {
      await SunmiPrinterLibrary.printQRCode(buildReceiptQrPayload(sale), 6, 'middle');
    } catch {
      // Some printer models do not support QR codes — keep printing the rest.
    }
    await setBold(true);
    await SunmiPrinterLibrary.printText('MERCI DE VOTRE CONFIANCE');
    await printWrapped(sale.reference);
    await printWrapped(COMPANY_IDENTITY.website);
    await setBold(false);
    await SunmiPrinterLibrary.lineWrap(3);

    try {
      await SunmiPrinterLibrary.cutPaper();
    } catch {
      // Some Sunmi models have a manual tear bar instead of a cutter.
    }

    return true;
  } catch (error) {
    console.error('[SunmiPrinter] Error printing:', error);
    return false;
  } finally {
    try {
      await SunmiPrinterLibrary.resetPrinterStyle();
    } catch {
      // Printer may be disconnected; nothing left to reset.
    }
  }
}
