# 📱 APCC Mobile POS — API Design Document

> **Version:** 1.0  
> **Date:** 2026-03-19  
> **Target Platform:** Expo (React Native) — Small-phone POS for field sellers (Chargé de Vente)  
> **Backend Base URL:** `https://apccsarlu.cloud/api/v1` *(or your current host)*

---

## 1. App Overview

The **APCC Mobile POS** is a lightweight point-of-sale application for field sales agents (*Chargés de Vente*) operating at retailer locations. It runs on small Android/iOS phones and must work efficiently on low-bandwidth connections.

### Core User Role
**Chargé de Vente** — A seller assigned to one or more retailer shops. They can:
- Log in and be scoped to their instance (warehouse/branch)
- Browse products with live stock levels
- Register a sale for a client or retailer
- View their past sales
- Optionally record a payment

### App Screens Summary
| Screen | Description |
|---|---|
| **Login** | Email + password (JWT-based) |
| **Home / Dashboard** | Quick stats: today's sales, pending, low-stock |
| **Products** | Browse catalog, search, filter by category |
| **Clients** | Select or create a client for the sale |
| **New Sale (Cart)** | Add items, adjust qty, apply price override (manager auth) |
| **Sale Confirmation** | Review, payment method, submit |
| **Sales History** | List of past sales, filter by date/status |
| **Sale Detail** | Full sale view, payment status, delivery info |
| **Retailers** | Browse retailer shops, view their stock |

---

## 2. Authentication & Authorization

### 2.1 Login

**`POST /api/auth/login`**

Use this endpoint for the Expo mobile app. It returns JWT access + refresh tokens.

**Request Body:**
```json
{
  "email": "seller@apcc.cd",
  "password": "secret"
}
```

**Success Response `200`:**
```json
{
  "accessToken": "eyJhbGci...",
  "refreshToken": "eyJhbGci...",
  "user": {
    "id": "usr_abc123",
    "email": "seller@apcc.cd",
    "fullName": "Jean Mutombo",
    "organizationId": "org_xyz",
    "instanceId": "inst_kinshasa_01",
    "roles": [
      {
        "id": "role_1",
        "name": "Chargé de Vente",
        "permissions": [
          "commercial:sales:read",
          "commercial:sales:create",
          "commercial:products:read",
          "commercial:clients:read"
        ]
      }
    ],
    "requiresTwoFactor": false
  }
}
```

**2FA Flow** (if `requiresTwoFactor: true`):
```json
// Step 1 — Response is HTTP 202
{
  "success": true,
  "requiresTwoFactor": true,
  "tempToken": "eyJ...",
  "message": "2FA verification required"
}

// Step 2 — Verify 2FA code
POST /api/auth/2fa/verify
{ "tempToken": "eyJ...", "code": "123456" }
```

**Error Responses:**
| Status | Error Code | Reason |
|---|---|---|
| `400` | `MISSING_CREDENTIALS` | Email or password missing |
| `400` | `INVALID_EMAIL_FORMAT` | Malformed email |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password |
| `401` | `ACCOUNT_INACTIVE` | Account deactivated |
| `401` | `ACCOUNT_SUSPENDED` | Account suspended |

---

### 2.2 Refresh Token

**`POST /api/auth/refresh`**

Call this automatically when `accessToken` expires (HTTP 401).

```json
// Request
{ "refreshToken": "eyJ..." }

// Response
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```

> **Token Lifetimes:**  
> - `accessToken` → **1 hour**  
> - `refreshToken` → **7 days**

---

### 2.3 Current User / Me

**`GET /api/auth/me`**  
Returns the full profile of the authenticated user.

```json
{
  "success": true,
  "data": {
    "id": "usr_abc123",
    "email": "seller@apcc.cd",
    "fullName": "Jean Mutombo",
    "phone": "+243 812 345 678",
    "status": "ACTIVE",
    "organizationId": "org_xyz",
    "instanceId": "inst_kinshasa_01",
    "organization": { "id": "org_xyz", "name": "APCC" },
    "instance": { "id": "inst_kinshasa_01", "city": "Kinshasa" },
    "roles": [...],
    "lastLogin": "2026-03-19T07:00:00Z"
  }
}
```

**`GET /api/auth/me/permissions`**  
Returns the flat list of permission keys (useful for hiding/showing UI elements).

```json
{
  "success": true,
  "data": {
    "permissions": ["commercial:sales:read", "commercial:sales:create", ...],
    "isSuperAdmin": false
  }
}
```

**`GET /api/auth/me/instance`**  
Returns the user's assigned instance (branch/warehouse).

```json
{
  "success": true,
  "data": {
    "id": "inst_kinshasa_01",
    "city": "Kinshasa",
    "address": "Avenue Kabinda ...",
    "organization": { "id": "org_xyz", "name": "APCC" }
  }
}
```

---

### 2.4 Logout

**`POST /api/auth/logout`**  
Clears server-side audit log. The Expo app must also clear `AsyncStorage` / `SecureStore`.

```json
// Response
{ "message": "Successfully logged out" }
```

---

### 2.5 Authentication Headers

All protected endpoints require the Bearer token:

```
Authorization: Bearer <accessToken>
```

Optionally, if you need to override the instance (multi-branch):
```
X-Instance-Id: inst_kinshasa_01
```

---

## 3. Products API

### 3.1 Get Product List

**`GET /api/products`**  
Required permission: `commercial:products:read`

**Query Parameters:**
| Param | Type | Default | Description |
|---|---|---|---|
| `page` | number | `1` | Page number |
| `limit` | number | `10` | Items per page |
| `search` | string | — | Search by name or SKU |
| `category` | string | — | Filter by category |
| `instanceId` | string | current user's | Override instance scope |

**Response `200`:**
```json
{
  "products": [
    {
      "id": "prod_001",
      "sku": "APCC-CIMENT-50",
      "name": "Ciment Portland 50kg",
      "unit": "SAC",
      "price": 25.00,
      "costPrice": 18.00,
      "category": "Matériaux de Construction",
      "createdAt": "2026-01-10T08:00:00Z",
      "stock": [
        {
          "quantity": 150,
          "reserved": 10
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "pages": 5
  }
}
```

> **POS Tip:** The `stock[0].quantity` is the total quantity. Subtract `reserved` to get the *available* quantity for sale.

---

### 3.2 Get Product by ID

**`GET /api/products/:id`**  
Required permission: `commercial:products:read`

```json
{
  "success": true,
  "data": {
    "product": {
      "id": "prod_001",
      "sku": "APCC-CIMENT-50",
      "name": "Ciment Portland 50kg",
      "unit": "SAC",
      "price": 25.00,
      "costPrice": 18.00,
      "category": "Matériaux de Construction",
      "stock": [
        {
          "quantity": 150,
          "reserved": 10,
          "instance": { "id": "inst_kinshasa_01", "city": "Kinshasa" }
        }
      ]
    }
  }
}
```

---

## 4. Stock API

### 4.1 Get Stock Levels

**`GET /api/stock`**  
Required permission: `commercial:stock:read`

Returns real-time stock levels scoped to the user's instance, with a breakdown by condition (GOOD / BAD / DAMAGED / EXPIRED).

**Query Parameters:**
| Param | Type | Description |
|---|---|---|
| `productId` | string | Filter for a single product |
| `page` | number | Default: 1 |
| `limit` | number | Default: 50 |

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "stock": [
      {
        "id": "stk_001",
        "productId": "prod_001",
        "instanceId": "inst_kinshasa_01",
        "quantity": 150,
        "reserved": 10,
        "product": {
          "id": "prod_001",
          "name": "Ciment Portland 50kg",
          "sku": "APCC-CIMENT-50",
          "unit": "SAC"
        },
        "conditionBreakdown": {
          "GOOD": 145,
          "BAD": 3,
          "DAMAGED": 2,
          "EXPIRED": 0
        },
        "availableQuantity": 145
      }
    ],
    "pagination": { "page": 1, "limit": 50, "total": 12, "totalPages": 1 }
  }
}
```

> **POS Tip:** Use `availableQuantity` (GOOD condition only) when limiting what can be added to cart.

---

## 5. Clients API

### 5.1 Get Clients List

**`GET /api/clients`**  
Required permission: `commercial:clients:read`

**Query Parameters:**
| Param | Type | Description |
|---|---|---|
| `search` | string | Search by name |
| `page` | number | Default: 1 |
| `limit` | number | Default: 10 |
| `instance` | string | Filter by instance |

**Response `200`:**
```json
{
  "clients": [
    {
      "id": "cli_001",
      "name": "Distributeur Kasai",
      "instanceId": "inst_kinshasa_01",
      "contact": {
        "phone": "+243 812 000 000",
        "email": "kasai@dist.cd",
        "address": "Avenue Victoire 12"
      },
      "paymentTerms": "NET_30",
      "creditLimit": 5000.00,
      "createdAt": "2026-01-15T10:00:00Z"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 25, "pages": 3 }
}
```

---

### 5.2 Get All Clients (No Pagination)

**`GET /api/clients/all`**  
Useful for pre-loading a local client picker in the POS app.

```json
{
  "clients": [...],
  "total": 25
}
```

---

### 5.3 Create Client

**`POST /api/clients`**  
Required permission: `commercial:clients:create`

```json
// Request
{
  "name": "Nouveau Client SARL",
  "contact": {
    "phone": "+243 897 000 001",
    "email": "contact@nouveau.cd",
    "address": "Boulevard du 30 Juin"
  },
  "terms": "CASH",
  "creditLimit": 0
}

// Response 201
{
  "success": true,
  "message": "Client created successfully",
  "data": { "client": { ... } }
}
```

**Payment Terms Values:** `NET_30` | `NET_15` | `CASH` | `COD` | `PREPAID`

---

## 6. Sales API

### 6.1 Get Sales List

**`GET /api/sales`**  
Required permission: `commercial:sales:read`

**Query Parameters:**
| Param | Type | Description |
|---|---|---|
| `page` | number | Default: 1 |
| `limit` | number | Default: 20 |
| `status` | string | Filter: `INITIATED,APPROVED,DELIVERED,CANCELLED` (comma-separated) |
| `paymentStatus` | string | Filter: `PENDING,PARTIAL,PAID` |
| `clientId` | string | Filter by client |
| `startDate` | ISO date | Filter range start |
| `endDate` | ISO date | Filter range end |

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "sales": [
      {
        "id": "sale_001",
        "referenceNumber": "APCC-S-00042",
        "instanceId": "inst_kinshasa_01",
        "status": "INITIATED",
        "paymentStatus": "PENDING",
        "paymentMethod": "CASH",
        "total": 250.00,
        "exchangeRate": 2800,
        "totalCDF": 700000,
        "paidAmount": 0,
        "notes": "Urgent order",
        "createdAt": "2026-03-19T07:10:00Z",
        "client": {
          "id": "cli_001",
          "name": "Distributeur Kasai",
          "contact": { "phone": "+243 812 000 000" }
        },
        "items": [
          {
            "id": "si_001",
            "productId": "prod_001",
            "quantity": 10,
            "unitPrice": 25.00,
            "total": 250.00,
            "product": {
              "id": "prod_001",
              "name": "Ciment Portland 50kg",
              "sku": "APCC-CIMENT-50",
              "unit": "SAC"
            }
          }
        ],
        "createdBy": { "id": "usr_abc123", "fullName": "Jean Mutombo" },
        "deliverySummary": {
          "totalOrdered": 10,
          "totalDelivered": 0,
          "totalRemaining": 10,
          "deliveryCount": 0
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 87,
      "totalPages": 5
    }
  }
}
```

**Sale Status Values:**
| Value | Meaning |
|---|---|
| `INITIATED` | Sale created, awaiting approval |
| `APPROVED` | Approved by manager |
| `DELIVERED` | Fully delivered |
| `CANCELLED` | Cancelled |

**Payment Status Values:** `PENDING` | `PARTIAL` | `PAID`

---

### 6.2 Get Sale by ID

**`GET /api/sales/:id`**  
Required permission: `commercial:sales:read`

Returns full sale detail including items, client, deliveries, payments, and cancelation info.

```json
{
  "success": true,
  "data": {
    "sale": {
      "id": "sale_001",
      "referenceNumber": "APCC-S-00042",
      "status": "APPROVED",
      "paymentStatus": "PARTIAL",
      "paymentMethod": "CASH",
      "total": 250.00,
      "paidAmount": 100.00,
      "notes": "Urgent",
      "client": { ... },
      "items": [ ... ],
      "deliveries": [
        {
          "id": "del_001",
          "referenceNumber": "APCC-D-00010",
          "status": "DELIVERED",
          "deliveredAt": "2026-03-19T09:00:00Z",
          "items": [ ... ]
        }
      ],
      "createdBy": { "id": "usr_abc123", "fullName": "Jean Mutombo" },
      "cancelledBy": null
    }
  }
}
```

---

### 6.3 Create Sale ⭐ (Core POS Action)

**`POST /api/sales`**  
Required permission: `commercial:sales:create`

This is the most critical endpoint. It:
1. Validates stock availability
2. Creates the sale with all items
3. If the client is a **retailer shop**, automatically creates a delivery and updates retailer stock
4. Records the exchange rate (USD → CDF) at time of sale

**Request Body:**
```json
{
  "clientId": "cli_001",
  "items": [
    {
      "productId": "prod_001",
      "quantity": 10,
      "unitPrice": 25.00
    },
    {
      "productId": "prod_002",
      "quantity": 5
    }
  ],
  "paymentMethod": "CASH",
  "notes": "Commande urgente client",
  "createDelivery": false
}
```

> **Notes:**
> - `unitPrice` is optional. If omitted, the product's default price is used.
> - `paymentMethod`: `CASH` | `BANK_TRANSFER` | `MOBILE_MONEY` | `CHECK`
> - `createDelivery: true` → automatically creates a full delivery for the sale (non-retailer clients only)
> - For **retailer** clients, `paymentMethod` is forced to `CREDIT` and a delivery is auto-created.

**Success Response `201`:**
```json
{
  "success": true,
  "message": "Sale created successfully",
  "data": {
    "sale": { ... },
    "delivery": null,
    "isRetailer": false,
    "retailerShop": null
  }
}
```

**Stock Error Response `400`:**
```json
{
  "error": "Insufficient stock for product Ciment Portland 50kg. Available: 5, Requested: 10"
}
```

---

### 6.4 Cancel Sale

**`PATCH /api/sales/:id/cancel`**  
Required permission: `commercial:sales:cancel` (or manager role)

```json
// Request
{ "reason": "Client annulation" }

// Response 200
{
  "success": true,
  "message": "Sale cancelled successfully",
  "data": { "sale": { ... } }
}
```

---

### 6.5 Approve Sale (Manager Action)

**`PATCH /api/sales/:id/approve`**  
Required permission: `commercial:sales:approve`

```json
// Response 200
{
  "success": true,
  "message": "Sale approved successfully",
  "data": { "sale": { ... } }
}
```

---

### 6.6 Record Payment on a Sale

**`POST /api/sales/:id/payments`**  
Required permission: `commercial:sales:create`

```json
// Request
{
  "amount": 100.00,
  "paymentMethod": "MOBILE_MONEY",
  "reference": "MP-TXN-20260319",
  "notes": "Paiement partiel via Mpesa"
}

// Response 201
{
  "success": true,
  "data": {
    "payment": {
      "id": "pay_001",
      "amount": 100.00,
      "paymentMethod": "MOBILE_MONEY",
      "reference": "MP-TXN-20260319",
      "paidAt": "2026-03-19T07:15:00Z"
    }
  }
}
```

---

## 7. Retailers API

### 7.1 Get Retailer Shops

**`GET /api/retailers/shops`**  
Required permission: `commercial:retailers:read`

**Query Parameters:**
| Param | Type | Description |
|---|---|---|
| `page` | number | Default: 1 |
| `limit` | number | Default: 20 |
| `search` | string | Search by name |
| `status` | string | `ACTIVE` or `INACTIVE` |

**Response `200`:**
```json
{
  "shops": [
    {
      "id": "rs_001",
      "name": "Boutique Mama Jeanne",
      "instanceId": "inst_kinshasa_01",
      "address": "Marché Central Stand 45",
      "phone": "+243 890 123 456",
      "email": null,
      "status": "ACTIVE",
      "instance": { "id": "inst_kinshasa_01", "city": "Kinshasa" },
      "manager": {
        "id": "emp_001",
        "firstName": "Joseph",
        "lastName": "Kabila",
        "employeeCode": "EMP-0042",
        "position": "Responsable",
        "phone": "+243 812 111 222"
      },
      "_count": {
        "purchases": 12,
        "sales": 8,
        "stock": 5
      }
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 7, "pages": 1 }
}
```

---

### 7.2 Get Retailer Shop Detail

**`GET /api/retailers/shops/:id`**  
Required permission: `commercial:retailers:read`

Returns full detail including current stock levels at the retailer.

```json
{
  "success": true,
  "data": {
    "retailerShop": {
      "id": "rs_001",
      "name": "Boutique Mama Jeanne",
      "address": "...",
      "status": "ACTIVE",
      "manager": { ... },
      "stock": [
        {
          "id": "rsk_001",
          "quantity": 20,
          "product": {
            "id": "prod_001",
            "sku": "APCC-CIMENT-50",
            "name": "Ciment Portland 50kg",
            "unit": "SAC",
            "price": 25.00
          }
        }
      ],
      "_count": { "purchases": 12, "sales": 8 }
    }
  }
}
```

---

### 7.3 Retailer Sales (POS for Retailer)

When creating a sale where the client's name matches a retailer shop, the backend **automatically**:
- Forces `paymentMethod` = `CREDIT`
- Sets `status` = `DELIVERED`
- Creates an automatic delivery
- Decrements instance stock
- Increments retailer shop stock

Use the standard **Create Sale endpoint** (`POST /api/sales`) with `clientId` matching the retailer's auto-created client account.

---

### 7.4 Get Retailer Purchases

**`GET /api/retailers/shops/:id/purchases`**  
Returns the purchase history for a retailer shop.

---

## 8. Error Handling

All errors follow this standard format:

```json
{
  "error": "ERROR_CODE",
  "message": "Human-readable description",
  "details": { ... }
}
```

**Common HTTP Status Codes:**
| Status | Meaning |
|---|---|
| `200` | Success |
| `201` | Created |
| `400` | Validation error |
| `401` | Not authenticated |
| `403` | Insufficient permissions |
| `404` | Resource not found |
| `500` | Internal server error |

---

## 9. Expo App Implementation Guide

### 9.1 Recommended Libraries
```bash
# HTTP Client
npm install axios

# Secure Token Storage
expo install expo-secure-store

# State Management
npm install zustand

# Offline Support
npm install @tanstack/react-query
```

---

### 9.2 Authentication Service (Expo)

```typescript
// services/auth.service.ts
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';

const BASE_URL = 'https://api.apcc.cd/api';

export const authService = {
  async login(email: string, password: string) {
    const { data } = await axios.post(`${BASE_URL}/auth/login`, { email, password });
    await SecureStore.setItemAsync('accessToken', data.accessToken);
    await SecureStore.setItemAsync('refreshToken', data.refreshToken);
    return data;
  },

  async logout() {
    await axios.post(`${BASE_URL}/auth/logout`);
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('refreshToken');
  },

  async getMe() {
    const token = await SecureStore.getItemAsync('accessToken');
    const { data } = await axios.get(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return data;
  }
};
```

---

### 9.3 Axios Interceptor — Auto Token Refresh

```typescript
// lib/apiClient.ts
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const apiClient = axios.create({ baseURL: 'https://api.apcc.cd/api' });

apiClient.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      const { data } = await axios.post('/api/auth/refresh', { refreshToken });
      await SecureStore.setItemAsync('accessToken', data.accessToken);
      error.config.headers.Authorization = `Bearer ${data.accessToken}`;
      return axios(error.config);
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

---

### 9.4 Complete POS Sale Flow (Code Sketch)

```typescript
// Step 1: Load products
const { data } = await apiClient.get('/products', {
  params: { limit: 100, page: 1 }
});

// Step 2: Load clients
const { data: clients } = await apiClient.get('/clients/all');

// Step 3: Build cart
const cart = [
  { productId: 'prod_001', quantity: 10, unitPrice: 25.00 },
  { productId: 'prod_002', quantity: 5 }
];

// Step 4: Submit sale
const sale = await apiClient.post('/sales', {
  clientId: 'cli_001',
  items: cart,
  paymentMethod: 'CASH',
  notes: 'POS vente mobile',
  createDelivery: false
});

// Step 5 (optional): Record payment
await apiClient.post(`/sales/${sale.data.data.sale.id}/payments`, {
  amount: 250.00,
  paymentMethod: 'CASH'
});
```

---

## 10. Permissions Reference for POS

The field seller role (*Chargé de Vente*) should have at minimum:

| Permission Key | Purpose |
|---|---|
| `commercial:products:read` | View product catalog |
| `commercial:stock:read` | View stock levels |
| `commercial:clients:read` | View and select clients |
| `commercial:clients:create` | Register new client on the spot |
| `commercial:sales:read` | View past sales |
| `commercial:sales:create` | Create new sale |
| `commercial:retailers:read` | View retailer shops |

Optional (manager-level):
| Permission Key | Purpose |
|---|---|
| `commercial:sales:approve` | Approve a sale |
| `commercial:sales:cancel` | Cancel a sale |
| `commercial:products:update` | Authorize price override |

---

## 11. API Endpoint Summary Table

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `POST` | `/api/auth/login` | Login → get tokens | Public |
| `POST` | `/api/auth/refresh` | Refresh access token | Public |
| `GET` | `/api/auth/me` | Get current user | Authenticated |
| `GET` | `/api/auth/me/permissions` | Get user permissions | Authenticated |
| `GET` | `/api/auth/me/instance` | Get user's instance | Authenticated |
| `POST` | `/api/auth/logout` | Logout | Authenticated |
| `GET` | `/api/products` | List products + stock | `products:read` |
| `GET` | `/api/products/:id` | Get product detail | `products:read` |
| `GET` | `/api/stock` | Get stock levels | `stock:read` |
| `GET` | `/api/clients` | List clients (paginated) | `clients:read` |
| `GET` | `/api/clients/all` | List all clients | `clients:read` |
| `POST` | `/api/clients` | Create client | `clients:create` |
| `GET` | `/api/sales` | List sales | `sales:read` |
| `POST` | `/api/sales` | **Create sale (POS)** | `sales:create` |
| `GET` | `/api/sales/:id` | Get sale detail | `sales:read` |
| `PATCH` | `/api/sales/:id/approve` | Approve a sale | `sales:approve` |
| `PATCH` | `/api/sales/:id/cancel` | Cancel a sale | `sales:cancel` |
| `POST` | `/api/sales/:id/payments` | Record a payment | `sales:create` |
| `GET` | `/api/retailers/shops` | List retailer shops | `retailers:read` |
| `GET` | `/api/retailers/shops/:id` | Get retailer detail + stock | `retailers:read` |

---

*Document generated from manapc-backend source code analysis — March 2026*
