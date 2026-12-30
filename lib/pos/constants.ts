export const DEFAULT_CURRENCY = 'USD';
export const LOW_STOCK_THRESHOLD = 10;
export const DATE_LOCALE = 'fr-FR';

export const POS_PERMISSIONS = {
  access: 'retailer:pos:access',
  shopRead: 'retailer:pos:shop:read',
  shopUpdate: 'retailer:pos:shop:update',
  stockRead: 'retailer:pos:stock:read',
  customersManage: 'retailer:pos:customers:manage',
  paymentsCreate: 'retailer:pos:payments:create',
  salesCreate: 'retailer:pos:sales:create',
  salesRead: 'retailer:pos:sales:read',
  requestsRead: 'retailer:pos:requests:read',
  requestsCreate: 'retailer:pos:requests:create',
  receiptsConfirm: 'retailer:pos:receipts:confirm',
  sessionsManage: 'retailer:pos:sessions:manage',
} as const;

export const ALL_POS_PERMISSIONS = Object.values(POS_PERMISSIONS);
