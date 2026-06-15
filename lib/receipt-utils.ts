import type { Sale } from './types';
import type { OrgInfo, InstanceInfo } from '@/services/org.service';
import type { User } from './types';

export function formatDate(dateStr: string) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString('fr-CD', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}


export function buildReceiptHTML(sale: any, org: OrgInfo | null, instance: InstanceInfo | null, operator: { fullName?: string } | null): string {
  const itemsRows = (sale.items ?? [])
    .map(
      (item: any) => `
      <tr>
        <td style="padding: 4px 0;">
          <div style="font-weight: bold;">${item.product?.name ?? item.productId}</div>
          <div style="font-size: 9px; color: #444;">${item.quantity} ${item.product?.unit ?? ''} x $${parseFloat(item.unitPrice || '0').toFixed(2)}</div>
        </td>
        <td style="text-align:right; vertical-align: top; padding-top: 4px;"><strong>$${parseFloat(item.total || '0').toFixed(2)}</strong></td>
      </tr>`,
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    @page { margin: 0; }
    body { 
      font-family: 'Courier New', Courier, monospace; 
      font-size: 11px; 
      line-height: 1.4; 
      color: #000; 
      padding: 10px; 
      max-width: 300px; 
      margin: 0 auto;
      background-color: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .header { margin-bottom: 20px; border-bottom: 1px dashed #000; padding-bottom: 15px; }
    .brand { font-size: 16px; font-weight: 900; margin-bottom: 4px; text-transform: uppercase; }
    .legal { font-size: 9px; margin-top: 4px; }
    
    .title-section { margin: 15px 0; }
    .title { font-size: 14px; font-weight: bold; text-decoration: underline; margin-bottom: 10px; }
    
    .info-table { width: 100%; margin-bottom: 15px; font-size: 10px; }
    .info-table td { padding: 1px 0; }
    
    .items-table { width: 100%; border-collapse: collapse; margin: 15px 0; border-top: 1px dashed #000; border-bottom: 1px dashed #000; }
    .items-table th { text-align: left; padding: 8px 0; border-bottom: 1px solid #000; font-size: 10px; }
    
    .totals { width: 100%; margin-top: 10px; }
    .total-row { font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 10px; margin-top: 10px; }
    
    .footer { margin-top: 30px; border-top: 1px dashed #000; padding-top: 15px; font-size: 10px; }
  </style>
</head>
<body>
  <div class="header center">
    <div class="brand">${sale.retailer?.name || org?.name || 'APCC SARLU'}</div>
    <div class="legal">
      RCCM: ${org?.legalInfo?.rccm || 'CD/BKV/RCCM/23-B-00275'}<br/>
      ID.NAT: ${org?.legalInfo?.nationalId || '22-F4200-N37543S'}<br/>
      N° IMPOT: ${org?.legalInfo?.taxNumber || 'A2428850L'}
    </div>
    <div style="margin-top: 8px; font-weight: bold;">
      ${sale.retailer?.address || instance?.address || ''}
    </div>
  </div>

  <div class="title-section center">
    <div class="title">REÇU DE VENTE</div>
    <div class="bold">#${sale.referenceNumber || sale.id?.substring(0,8).toUpperCase()}</div>
  </div>

  <table class="info-table">
    <tr>
      <td>DATE:</td>
      <td style="text-align:right">${formatDate(sale.createdAt)}</td>
    </tr>
    <tr>
      <td>CLIENT:</td>
      <td style="text-align:right"><strong>${sale.customerName || 'Client anonyme'}</strong></td>
    </tr>
    <tr>
      <td>CAISSIER:</td>
      <td style="text-align:right">${operator?.fullName || 'Vendeur APCC'}</td>
    </tr>
    <tr>
      <td>PAIEMENT:</td>
      <td style="text-align:right">${sale.paymentMethod || 'CASH'}</td>
    </tr>
  </table>

  <table class="items-table">
    <thead>
      <tr>
        <th>DESCRIPTION</th>
        <th style="text-align:right">TOTAL</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows}
    </tbody>
  </table>

  <table class="totals">
    <tr class="total-row">
      <td>TOTAL À PAYER</td>
      <td style="text-align:right">$${parseFloat(sale.total || '0').toFixed(2)}</td>
    </tr>
  </table>

  <div class="footer center">
    <div class="bold">MERCI DE VOTRE CONFIANCE!</div>
    <div style="margin-top: 8px;">
      Contact: ${org?.legalInfo?.phone || '+243991556439'}
    </div>
  </div>
</body>
</html>`;
}
