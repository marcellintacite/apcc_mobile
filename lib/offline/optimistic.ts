import type { QueryClient } from '@tanstack/react-query';

import { DEFAULT_CURRENCY } from '@/lib/pos/constants';
import { POS_ERROR_CODES, PosError } from '@/lib/pos/errors';
import { formatMoney, shortRef, toBusinessDate } from '@/lib/pos/format';
import {
  MOVEMENT_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  SALE_METHOD_LABEL,
  movementDirection,
} from '@/lib/pos/labels';
import { localReference, createLocalId } from '@/lib/offline/ids';
import { useOfflineStore } from '@/lib/offline/store';
import { queryKeys } from '@/lib/pos/query-keys';
import {
  addAmounts,
  fromCents,
  multiplyAmount,
  parseQuantity,
  subtractAmounts,
  sumCents,
  toCents,
  toDecimalString,
} from '@/lib/pos/money';
import type {
  AddCashMovementInput,
  CashMovement,
  CashSession,
  CashSessionCurrent,
  CashSessionDetail,
  CloseCashSessionInput,
  ClosedCashSessionSummary,
  CreateCustomerInput,
  CreatePosSaleInput,
  CreatePurchaseRequestInput,
  DepotCustomer,
  DepotCustomerDetail,
  OpenCashSessionInput,
  Paginated,
  PosContext,
  PosSale,
  PosSaleItem,
  PosShop,
  PosStockItem,
  PurchaseRequest,
  RecordPaymentInput,
  RecordPaymentResult,
  SalePaymentStatus,
} from '@/lib/pos/types';
import { useCartStore } from '@/store/cart-store';

function toQtyString(value: number | string): string {
  const parsed = parseQuantity(value) ?? 0;
  return parsed.toFixed(3);
}

function businessDateFor(shop?: PosShop): string {
  const timeZone = shop?.instance?.timeZone;
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const year = parts.find((part) => part.type === 'year')?.value;
      const month = parts.find((part) => part.type === 'month')?.value;
      const day = parts.find((part) => part.type === 'day')?.value;
      if (year && month && day) return `${year}-${month}-${day}`;
    } catch {
      // Fall back to the device date when the shop timezone is unsupported.
    }
  }
  return toBusinessDate();
}

function getContext(qc: QueryClient): PosContext | undefined {
  return qc.getQueryData<PosContext>(queryKeys.context);
}

function getOpenSession(qc: QueryClient): CashSession | null {
  const current = qc.getQueryData<CashSessionCurrent>(queryKeys.cashCurrent);
  if (current) return current.session;
  const ctxSession = getContext(qc)?.currentCashSession;
  if (!ctxSession) return null;
  const detail = qc.getQueryData<CashSessionDetail>(queryKeys.cashSession(ctxSession.id));
  if (detail?.session) return detail.session;
  return {
    id: ctxSession.id,
    retailerId: '',
    businessDate: ctxSession.businessDate,
    status: ctxSession.status,
    openingCash: ctxSession.openingCash,
    cashSalesTotal: '0.00',
    cashRepaymentsTotal: '0.00',
    cashExpensesTotal: '0.00',
    cashRemittancesTotal: '0.00',
    otherInTotal: '0.00',
    otherOutTotal: '0.00',
    expectedCash: ctxSession.expectedCash,
    openedAt: ctxSession.openedAt,
    closedAt: null,
    notes: null,
  };
}

function writeOpenSession(
  qc: QueryClient,
  session: CashSession,
  movement?: CashMovement,
  clearLastClosed = false,
) {
  qc.setQueryData<CashSessionCurrent>(queryKeys.cashCurrent, (prev) => ({
    session,
    lastClosedSession: clearLastClosed ? null : (prev?.lastClosedSession ?? null),
  }));
  qc.setQueryData<CashSessionDetail>(queryKeys.cashSession(session.id), (prev) => ({
    session,
    movements: movement ? [movement, ...(prev?.movements ?? [])] : (prev?.movements ?? []),
  }));
  qc.setQueryData<PosContext>(queryKeys.context, (prev) =>
    prev
      ? {
          ...prev,
          currentCashSession: {
            id: session.id,
            businessDate: session.businessDate,
            status: session.status,
            openingCash: session.openingCash,
            expectedCash: session.expectedCash,
            openedAt: session.openedAt,
          },
        }
      : prev,
  );
}

function collectStockItems(qc: QueryClient): Map<string, PosStockItem> {
  const map = new Map<string, PosStockItem>();
  const entries = qc.getQueriesData<Paginated<PosStockItem>>({ queryKey: queryKeys.allStock });
  for (const [, data] of entries) {
    for (const item of data?.items ?? []) {
      if (!map.has(item.productId)) map.set(item.productId, item);
    }
  }
  return map;
}

function findCustomerInfo(
  qc: QueryClient,
  customerId: string,
): { name: string; currency: string } | null {
  const local = useOfflineStore.getState().localCustomers.find((c) => c.id === customerId);
  if (local) return { name: local.name, currency: local.currency };
  const detail = qc.getQueryData<DepotCustomerDetail>(queryKeys.customer(customerId));
  if (detail) return { name: detail.name, currency: detail.currency };
  const entries = qc.getQueriesData<Paginated<DepotCustomer>>({
    queryKey: queryKeys.allCustomers,
  });
  for (const [, data] of entries) {
    const match = data?.items?.find((customer) => customer.id === customerId);
    if (match) return { name: match.name, currency: match.currency };
  }
  return null;
}

export function openCashSessionLocally(
  qc: QueryClient,
  input: OpenCashSessionInput,
  idempotencyKey?: string,
): CashSession {
  if (getOpenSession(qc)) {
    throw new PosError(
      POS_ERROR_CODES.openSessionExists,
      'Une journée est déjà ouverte pour ce dépôt.',
      409,
    );
  }
  const ctx = getContext(qc);
  const businessDate = businessDateFor(ctx?.shop);
  const current = qc.getQueryData<CashSessionCurrent>(queryKeys.cashCurrent);
  if (current?.lastClosedSession?.businessDate === businessDate) {
    throw new PosError(
      POS_ERROR_CODES.sessionAlreadyClosed,
      'La journée est déjà clôturée.',
      409,
    );
  }

  const now = new Date().toISOString();
  const openingCash = toDecimalString(input.openingCash) ?? '0.00';
  const localSessionId = createLocalId('session');
  const session: CashSession = {
    id: localSessionId,
    retailerId: '',
    businessDate,
    status: 'OPEN',
    openingCash,
    cashSalesTotal: '0.00',
    cashRepaymentsTotal: '0.00',
    cashExpensesTotal: '0.00',
    cashRemittancesTotal: '0.00',
    otherInTotal: '0.00',
    otherOutTotal: '0.00',
    expectedCash: openingCash,
    openedAt: now,
    closedAt: null,
    notes: input.notes?.trim() || null,
    closingCountedCash: null,
    difference: null,
    closedNotes: null,
  };

  writeOpenSession(qc, session, undefined, true);
  qc.setQueryData<CashSessionDetail>(queryKeys.cashSession(localSessionId), {
    session,
    movements: [],
  });

  useOfflineStore.getState().enqueue(
    {
      kind: 'openCashSession',
      input: { openingCash, notes: input.notes?.trim() || undefined },
      localSessionId,
    },
    {
      idempotencyKey,
      summary: `Ouverture de journée · fond ${formatMoney(openingCash)}`,
    },
  );

  return session;
}

export function closeCashSessionLocally(
  qc: QueryClient,
  sessionId: string,
  input: CloseCashSessionInput,
  idempotencyKey?: string,
): ClosedCashSessionSummary {
  const openSession = getOpenSession(qc);
  if (!openSession || openSession.status !== 'OPEN') {
    throw new PosError(
      POS_ERROR_CODES.noOpenSession,
      'Aucune journée ouverte à clôturer.',
      409,
    );
  }
  if (openSession.id !== sessionId) {
    throw new PosError(
      POS_ERROR_CODES.sessionNotFound,
      'Journée introuvable.',
      404,
    );
  }

  const now = new Date().toISOString();
  const counted = toDecimalString(input.closingCountedCash) ?? '0.00';
  const totalIn = fromCents(
    toCents(openSession.cashSalesTotal) +
      toCents(openSession.cashRepaymentsTotal) +
      toCents(openSession.otherInTotal),
  );
  const totalOut = fromCents(
    toCents(openSession.cashExpensesTotal) +
      toCents(openSession.cashRemittancesTotal) +
      toCents(openSession.otherOutTotal),
  );
  const difference = subtractAmounts(counted, openSession.expectedCash);

  const closedSession: CashSession = {
    ...openSession,
    status: 'CLOSED',
    closingCountedCash: counted,
    difference,
    closedNotes: input.notes?.trim() || null,
    closedAt: now,
  };
  const summary: ClosedCashSessionSummary = {
    id: openSession.id,
    businessDate: openSession.businessDate,
    status: 'CLOSED',
    openingCash: openSession.openingCash,
    totalIn,
    totalOut,
    expectedCash: openSession.expectedCash,
    closingCountedCash: counted,
    difference,
    closedAt: now,
  };

  qc.setQueryData<CashSessionCurrent>(queryKeys.cashCurrent, {
    session: null,
    lastClosedSession: summary,
  });
  const existingDetail = qc.getQueryData<CashSessionDetail>(
    queryKeys.cashSession(openSession.id),
  );
  qc.setQueryData<CashSessionDetail>(queryKeys.cashSession(openSession.id), {
    session: closedSession,
    movements: existingDetail?.movements ?? [],
  });
  qc.setQueryData<PosContext>(queryKeys.context, (prev) =>
    prev ? { ...prev, currentCashSession: null } : prev,
  );

  useOfflineStore.getState().enqueue(
    {
      kind: 'closeCashSession',
      sessionId: openSession.id,
      input: { closingCountedCash: counted, notes: input.notes?.trim() || undefined },
    },
    {
      idempotencyKey,
      summary: `Clôture de journée · compté ${formatMoney(counted)} · écart ${formatMoney(difference)}`,
    },
  );

  return summary;
}

export function addCashMovementLocally(
  qc: QueryClient,
  sessionId: string,
  input: AddCashMovementInput,
  idempotencyKey?: string,
): CashMovement {
  const session = getOpenSession(qc);
  if (!session) {
    throw new PosError(
      POS_ERROR_CODES.noOpenSession,
      'Aucune journée ouverte. Ouvrez une journée pour enregistrer ce mouvement.',
      409,
    );
  }
  if (session.id !== sessionId || session.status !== 'OPEN') {
    throw new PosError(
      POS_ERROR_CODES.sessionClosed,
      'Cette journée est clôturée.',
      409,
    );
  }

  const amount = toDecimalString(input.amount) ?? '0.00';
  if (toCents(amount) <= 0) {
    throw new PosError(POS_ERROR_CODES.validation, 'Le montant doit être supérieur à 0.', 422);
  }
  const description = input.description.trim();
  if (!description) {
    throw new PosError(POS_ERROR_CODES.validation, 'La description est requise.', 422);
  }

  let nextSession: CashSession;
  switch (input.type) {
    case 'EXPENSE':
      nextSession = {
        ...session,
        cashExpensesTotal: addAmounts(session.cashExpensesTotal, amount),
        expectedCash: subtractAmounts(session.expectedCash, amount),
      };
      break;
    case 'REMITTANCE':
      nextSession = {
        ...session,
        cashRemittancesTotal: addAmounts(session.cashRemittancesTotal, amount),
        expectedCash: subtractAmounts(session.expectedCash, amount),
      };
      break;
    case 'OTHER_IN':
      nextSession = {
        ...session,
        otherInTotal: addAmounts(session.otherInTotal, amount),
        expectedCash: addAmounts(session.expectedCash, amount),
      };
      break;
    case 'OTHER_OUT':
      nextSession = {
        ...session,
        otherOutTotal: addAmounts(session.otherOutTotal, amount),
        expectedCash: subtractAmounts(session.expectedCash, amount),
      };
      break;
  }

  const now = new Date().toISOString();
  const localMovementId = createLocalId('movement');
  const movement: CashMovement = {
    id: localMovementId,
    type: input.type,
    amount,
    description,
    createdAt: now,
    reference: null,
    direction: movementDirection(input.type),
  };

  writeOpenSession(qc, nextSession, movement);

  useOfflineStore.getState().enqueue(
    {
      kind: 'addCashMovement',
      sessionId,
      input: { type: input.type, amount, description },
      localMovementId,
    },
    {
      idempotencyKey,
      summary: `${MOVEMENT_TYPE_LABEL[input.type]} · ${description} · ${formatMoney(amount)}`,
    },
  );

  return movement;
}

export function createSaleLocally(
  qc: QueryClient,
  input: CreatePosSaleInput,
  idempotencyKey?: string,
): PosSale {
  const cart = useCartStore.getState();
  const cartLines = new Map(cart.lines.map((line) => [line.productId, line]));
  const stockItems = collectStockItems(qc);

  const items: PosSaleItem[] = input.items.map((item) => {
    const line = cartLines.get(item.productId);
    const stock = stockItems.get(item.productId);
    const unitPrice =
      toDecimalString(item.unitPrice ?? line?.unitPrice ?? stock?.price ?? '0.00') ?? '0.00';
    const listPrice =
      toDecimalString(line?.listPrice ?? stock?.price ?? unitPrice) ?? unitPrice;
    const quantity = item.quantity;
    return {
      productId: item.productId,
      name: line?.name ?? stock?.name ?? 'Article',
      quantity: toQtyString(quantity),
      unitPrice,
      ...(listPrice !== unitPrice ? { listPrice } : {}),
      total: multiplyAmount(unitPrice, quantity),
    };
  });

  const totalCents = sumCents(items.map((item) => item.total));
  const total = fromCents(totalCents);
  const isCredit = input.paymentMethod === 'CREDIT';
  const paidCents = isCredit
    ? Math.max(0, Math.min(toCents(input.initialPaymentAmount), totalCents))
    : totalCents;
  const remainingCents = Math.max(0, totalCents - paidCents);
  const paymentStatus: SalePaymentStatus =
    remainingCents === 0 ? 'PAID' : paidCents > 0 ? 'PARTIAL' : 'UNPAID';

  const customerInfo = input.customerId ? findCustomerInfo(qc, input.customerId) : null;
  const customerName = input.customerId
    ? customerInfo?.name ??
      (cart.customerId === input.customerId ? cart.customerName : null) ??
      'Client'
    : null;
  const guestCustomerName = input.customerId
    ? null
    : input.customerName?.trim() || 'Anonyme';

  const now = new Date().toISOString();
  const localSaleId = createLocalId('sale');
  const openSession = getOpenSession(qc);
  const ctx = getContext(qc);
  const sale: PosSale = {
    id: localSaleId,
    reference: localReference(localSaleId, now),
    retailerId: ctx?.shop.id ?? '',
    customer: input.customerId
      ? { id: input.customerId, name: customerName ?? 'Client' }
      : guestCustomerName
        ? { id: '', name: guestCustomerName }
        : null,
    status: 'COMPLETED',
    paymentMethod: input.paymentMethod,
    paymentStatus,
    total,
    paidAmount: fromCents(paidCents),
    remainingBalance: fromCents(remainingCents),
    currency: DEFAULT_CURRENCY,
    cashSessionId: openSession?.id ?? ctx?.currentCashSession?.id ?? null,
    items,
    createdAt: now,
    notes: input.notes?.trim() || null,
  };

  if (openSession) {
    if (!isCredit) {
      const nextSession: CashSession = {
        ...openSession,
        cashSalesTotal: addAmounts(openSession.cashSalesTotal, total),
        expectedCash: addAmounts(openSession.expectedCash, total),
      };
      const movement: CashMovement = {
        id: createLocalId('movement'),
        type: 'CASH_SALE',
        amount: total,
        description: sale.customer
          ? `Vente comptant — ${sale.customer.name}`
          : 'Vente comptant comptoir',
        createdAt: now,
        reference: localSaleId,
        direction: 'IN',
      };
      writeOpenSession(qc, nextSession, movement);
    } else if (paidCents > 0) {
      const initialAmount = fromCents(paidCents);
      const nextSession: CashSession = {
        ...openSession,
        cashRepaymentsTotal: addAmounts(openSession.cashRepaymentsTotal, initialAmount),
        expectedCash: addAmounts(openSession.expectedCash, initialAmount),
      };
      const movement: CashMovement = {
        id: createLocalId('movement'),
        type: 'CUSTOMER_REPAYMENT',
        amount: initialAmount,
        description: `Acompte vente crédit — ${sale.customer?.name ?? 'Client'}`,
        createdAt: now,
        reference: localSaleId,
        direction: 'IN',
      };
      writeOpenSession(qc, nextSession, movement);
    }
  }

  const soldByProduct = new Map<string, number>();
  for (const item of input.items) {
    soldByProduct.set(item.productId, (soldByProduct.get(item.productId) ?? 0) + item.quantity);
  }
  qc.setQueriesData<Paginated<PosStockItem>>(
    { queryKey: queryKeys.allStock },
    (data) => {
      if (!data) return data;
      let changed = false;
      const nextItems = data.items.map((stockItem) => {
        const sold = soldByProduct.get(stockItem.productId);
        if (!sold) return stockItem;
        changed = true;
        const currentQuantity = parseQuantity(stockItem.quantity) ?? 0;
        return {
          ...stockItem,
          quantity: toQtyString(Math.max(0, currentQuantity - sold)),
          updatedAt: now,
        };
      });
      return changed ? { ...data, items: nextItems } : data;
    },
  );

  const store = useOfflineStore.getState();
  store.addLocalSale(sale);
  store.enqueue(
    {
      kind: 'createSale',
      input: {
        ...input,
        ...(guestCustomerName ? { customerName: guestCustomerName } : {}),
        notes: input.notes?.trim() || undefined,
      },
      localSaleId,
    },
    {
      idempotencyKey,
      summary: `Vente ${SALE_METHOD_LABEL[sale.paymentMethod]} · ${formatMoney(sale.total)}${
        sale.customer ? ` · ${sale.customer.name}` : ''
      }`,
    },
  );

  return sale;
}

export function createCustomerLocally(
  qc: QueryClient,
  input: CreateCustomerInput,
): DepotCustomer {
  const name = input.name.trim();
  if (!name) {
    throw new PosError(POS_ERROR_CODES.validation, 'Le nom est requis.', 422);
  }
  const now = new Date().toISOString();
  const localCustomerId = createLocalId('customer');
  const customer: DepotCustomer = {
    id: localCustomerId,
    name,
    phone: input.phone?.trim() || null,
    address: input.address?.trim() || null,
    status: 'ACTIVE',
    outstandingBalance: '0.00',
    currency: DEFAULT_CURRENCY,
    isCompanyClient: false,
    createdAt: now,
  };

  const store = useOfflineStore.getState();
  store.addLocalCustomer(customer);
  store.enqueue(
    {
      kind: 'createCustomer',
      input: {
        name,
        phone: input.phone?.trim() || undefined,
        address: input.address?.trim() || undefined,
      },
      localCustomerId,
    },
    { summary: `Nouveau client · ${name}` },
  );

  return customer;
}

export function recordCustomerPaymentLocally(
  qc: QueryClient,
  customerId: string,
  input: RecordPaymentInput,
  idempotencyKey?: string,
): RecordPaymentResult {
  const session = getOpenSession(qc);
  if (!session || session.status !== 'OPEN') {
    throw new PosError(
      POS_ERROR_CODES.noOpenSession,
      'Ouvrez la journée pour encaisser un paiement.',
      409,
    );
  }
  const amount = toDecimalString(input.amount) ?? '0.00';
  if (toCents(amount) <= 0) {
    throw new PosError(POS_ERROR_CODES.validation, 'Le montant doit être supérieur à 0.', 422);
  }
  const info = findCustomerInfo(qc, customerId);
  if (!info) {
    throw new PosError(POS_ERROR_CODES.customerNotFound, 'Client introuvable.', 404);
  }

  const now = new Date().toISOString();
  const localPaymentId = createLocalId('payment');
  const payment = {
    id: localPaymentId,
    customerId,
    amount,
    method: input.method,
    reference: input.reference?.trim() || null,
    notes: input.notes?.trim() || null,
    createdAt: now,
    saleId: input.saleId ?? null,
  };

  const store = useOfflineStore.getState();
  const detail = qc.getQueryData<DepotCustomerDetail>(queryKeys.customer(customerId));
  const localCustomer = store.localCustomers.find((c) => c.id === customerId);
  const localCreditCents = store.localSales
    .filter((sale) => sale.paymentMethod === 'CREDIT' && sale.customer?.id === customerId)
    .reduce((sum, sale) => sum + toCents(sale.remainingBalance), 0);
  const localPaidCents = store.localPayments
    .filter((item) => item.customerId === customerId)
    .reduce((sum, item) => sum + toCents(item.amount), 0);
  const balanceBeforeCents = toCents(
    detail?.outstandingBalance ?? localCustomer?.outstandingBalance ?? '0.00',
  );
  const outstandingCents = Math.max(
    0,
    balanceBeforeCents + localCreditCents - localPaidCents - toCents(amount),
  );

  store.addLocalPayment(payment);

  if (input.method === 'CASH') {
    const nextSession: CashSession = {
      ...session,
      cashRepaymentsTotal: addAmounts(session.cashRepaymentsTotal, amount),
      expectedCash: addAmounts(session.expectedCash, amount),
    };
    const movement: CashMovement = {
      id: createLocalId('movement'),
      type: 'CUSTOMER_REPAYMENT',
      amount,
      description: `Remboursement client : ${info.name}`,
      createdAt: now,
      reference: localPaymentId,
      direction: 'IN',
    };
    writeOpenSession(qc, nextSession, movement);
  }

  store.enqueue(
    {
      kind: 'recordCustomerPayment',
      customerId,
      input: {
        amount,
        method: input.method,
        ...(input.saleId ? { saleId: input.saleId } : {}),
        reference: input.reference?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
      },
      localPaymentId,
    },
    {
      idempotencyKey,
      summary: `Remboursement · ${info.name} · ${formatMoney(amount, info.currency)} (${
        PAYMENT_METHOD_LABEL[input.method]
      })`,
    },
  );

  return {
    payment,
    allocations: [],
    outstandingBalance: fromCents(outstandingCents),
  };
}

export function createPurchaseRequestLocally(
  qc: QueryClient,
  input: CreatePurchaseRequestInput,
  idempotencyKey?: string,
): PurchaseRequest {
  const now = new Date().toISOString();
  const localRequestId = createLocalId('request');
  const stockItems = collectStockItems(qc);

  const items = input.items.map((item, index) => {
    const stock = stockItems.get(item.productId);
    const qty = toQtyString(item.quantity);
    return {
      id: `${localRequestId}_item_${index}`,
      productId: item.productId,
      name: stock?.name ?? 'Produit',
      unit: stock?.unit ?? '',
      requestedQuantity: qty,
      fulfilledQuantity: '0.000',
      remainingQuantity: qty,
    };
  });

  const request: PurchaseRequest = {
    id: localRequestId,
    status: 'PENDING',
    notes: input.notes?.trim() || null,
    items,
    createdAt: now,
  };

  const store = useOfflineStore.getState();
  store.addLocalRequest(request);
  store.enqueue(
    {
      kind: 'createPurchaseRequest',
      input: {
        items: input.items.map((item) => ({
          productId: item.productId,
          quantity: toQtyString(item.quantity),
        })),
        notes: input.notes?.trim() || undefined,
      },
      localRequestId,
    },
    {
      idempotencyKey,
      summary: `Demande de stock · ${items.length} produit${items.length > 1 ? 's' : ''}`,
    },
  );

  return request;
}

function findRequestInCaches(qc: QueryClient, id: string): PurchaseRequest | null {
  const detail = qc.getQueryData<PurchaseRequest>(queryKeys.request(id));
  if (detail) return detail;
  const entries = qc.getQueriesData<Paginated<PurchaseRequest>>({
    queryKey: queryKeys.allRequests,
  });
  for (const [key, data] of entries) {
    if (key[2] === 'detail') continue;
    const match = data?.items?.find((item) => item.id === id);
    if (match) return match;
  }
  return null;
}

export function cancelPurchaseRequestLocally(
  qc: QueryClient,
  requestId: string,
): PurchaseRequest {
  const store = useOfflineStore.getState();
  const localRequest = store.localRequests.find((request) => request.id === requestId);
  if (localRequest) {
    store.removeLocalRequest(requestId);
    const snapshot = useOfflineStore.getState();
    for (const operation of snapshot.operations) {
      if (operation.kind === 'createPurchaseRequest' && operation.localRequestId === requestId) {
        snapshot.removeOperation(operation.id);
      }
    }
    return { ...localRequest, status: 'CANCELLED' };
  }

  const mappedId = store.idMap[requestId] ?? requestId;
  if (mappedId.startsWith('local_')) {
    throw new PosError(POS_ERROR_CODES.requestNotFound, 'Demande introuvable.', 404);
  }

  const found = findRequestInCaches(qc, mappedId) ?? findRequestInCaches(qc, requestId);
  const base: PurchaseRequest = found ?? {
    id: mappedId,
    status: 'PENDING',
    notes: null,
    items: [],
    createdAt: new Date().toISOString(),
  };
  const cancelled: PurchaseRequest = { ...base, status: 'CANCELLED' };

  const queries = qc.getQueryCache().findAll({ queryKey: queryKeys.allRequests });
  for (const query of queries) {
    if (query.queryKey[2] === 'detail') {
      qc.setQueryData<PurchaseRequest>(query.queryKey, (prev) =>
        prev && (prev.id === mappedId || prev.id === requestId)
          ? { ...prev, status: 'CANCELLED' }
          : prev,
      );
    } else {
      qc.setQueryData<Paginated<PurchaseRequest>>(query.queryKey, (prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                item.id === mappedId || item.id === requestId
                  ? { ...item, status: 'CANCELLED' }
                  : item,
              ),
            }
          : prev,
      );
    }
  }

  useOfflineStore.getState().enqueue(
    { kind: 'cancelPurchaseRequest', requestId: mappedId },
    { summary: `Annulation demande #${shortRef(mappedId)}` },
  );

  return cancelled;
}
