import * as SunmiPrinterLibrary from '@mitsuharu/react-native-sunmi-printer-library';
import { Platform } from 'react-native';

/**
 * Utility to print a sale receipt on Sunmi internal thermal printer.
 */
export async function printSunmiReceipt(sale: any, org: any, instance: any, operator: any) {
  if (Platform.OS !== 'android') return false;

  try {
    // 1. Initialize
    // The library uses `prepare` to connect and initialize
    await SunmiPrinterLibrary.prepare();

    // 2. Set alignment Center for Header
    await SunmiPrinterLibrary.setAlignment('center');
    await SunmiPrinterLibrary.setFontSize(24);
    await SunmiPrinterLibrary.printText(`${sale.retailer?.name || org?.name || 'APCC SARLU'}\n`);
    
    await SunmiPrinterLibrary.setFontSize(18);
    await SunmiPrinterLibrary.printText(`RCCM: ${org?.legalInfo?.rccm || 'CD/BKV/RCCM/23-B-00275'}\n`);
    await SunmiPrinterLibrary.printText(`ID.NAT: ${org?.legalInfo?.nationalId || '22-F4200-N37543S'}\n`);
    await SunmiPrinterLibrary.printText(`N° IMPOT: ${org?.legalInfo?.taxNumber || 'A2428850L'}\n`);
    
    if (sale.retailer?.address || instance?.address) {
      await SunmiPrinterLibrary.printText(`${sale.retailer?.address || instance?.address}\n`);
    }

    await SunmiPrinterLibrary.printHR('line');
    await SunmiPrinterLibrary.setFontSize(24);
    await SunmiPrinterLibrary.printText('RECU DE VENTE\n');
    await SunmiPrinterLibrary.printText(`#${sale.referenceNumber || sale.id?.substring(0,8).toUpperCase()}\n`);
    await SunmiPrinterLibrary.printHR('line');

    // 3. Info Section (Left align)
    await SunmiPrinterLibrary.setAlignment('left');
    await SunmiPrinterLibrary.setFontSize(18);
    await SunmiPrinterLibrary.printText(`DATE: ${new Date(sale.createdAt).toLocaleString('fr-CD')}\n`);
    await SunmiPrinterLibrary.printText(`CLIENT: ${sale.customerName || 'Client anonyme'}\n`);
    await SunmiPrinterLibrary.printText(`CAISSIER: ${operator?.fullName || 'Vendeur APCC'}\n`);
    await SunmiPrinterLibrary.printText(`PAIEMENT: ${sale.paymentMethod || 'CASH'}\n`);
    await SunmiPrinterLibrary.printHR('line');

    // 4. Items Table
    // printColumnsString(texts, widths, alignments)
    await SunmiPrinterLibrary.printColumnsString(['ARTICLE', 'TOTAL'], [20, 10], ['left', 'right']);
    await SunmiPrinterLibrary.printHR('line');

    for (const item of (sale.items || [])) {
      const name = item.product?.name || item.productId;
      const detail = `${item.quantity} x $${parseFloat(item.unitPrice || '0').toFixed(2)}`;
      const total = `$${parseFloat(item.total || '0').toFixed(2)}`;

      await SunmiPrinterLibrary.printText(`${name}\n`);
      await SunmiPrinterLibrary.printColumnsString([detail, total], [18, 12], ['left', 'right']);
    }

    await SunmiPrinterLibrary.printHR('double');

    // 5. Total
    await SunmiPrinterLibrary.setAlignment('right');
    await SunmiPrinterLibrary.setFontSize(24);
    await SunmiPrinterLibrary.printText(`TOTAL (USD): $${parseFloat(sale.total || '0').toFixed(2)}\n`);

    // 6. Footer
    await SunmiPrinterLibrary.setAlignment('center');
    await SunmiPrinterLibrary.setFontSize(18);
    await SunmiPrinterLibrary.printText('\nMERCI DE VOTRE CONFIANCE!\n');
    await SunmiPrinterLibrary.printText(`Contact: ${org?.legalInfo?.phone || '+243991556439'}\n`);
    
    // Feed and Cut
    await SunmiPrinterLibrary.lineWrap(3);
    
    // Note: V2s usually cuts automatically or has a manual tear bar, but we can try cutPaper
    try {
      await SunmiPrinterLibrary.cutPaper();
    } catch (e) {
      // Ignore if cut not supported
    }

    return true;
  } catch (error) {
    console.error('[SunmiPrinter] Error printing:', error);
    return false;
  }
}
