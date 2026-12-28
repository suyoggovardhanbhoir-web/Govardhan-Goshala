# Govardhan Goshala — Security Specification & Dirty Dozen Tests

## 1. Data Invariants
1. **Identity Integrity**: Every customer-created record (`orders`, `order_items`, `subscriptions`, `bottle_returns`, `payments`, `invoices`) must have `userId == request.auth.uid` and `request.auth.token.email_verified == true`.
2. **Pricing & Financial Separation**: Customers cannot directly mutate `customer_wallets`, `wallet_transactions`, `bottle_ledger`, `bottle_inventory`, `packaging_inventory`, `refunds`, `payment_transactions`, `pricing_history`, or `audit_logs`.
3. **COD Honesty Rule**: Creating a COD order forces `paymentStatus == 'COD_DUE'`. Only an authorized Admin or Delivery Partner can transition a COD record to `COD_COLLECTED`.
4. **No Duplicate Bottle Refunds**: Only Admins can approve `bottle_returns`, create `bottle_inspections`, credit `customer_wallets`, and update `bottle_ledger`. Once `refundProcessed == true`, updates are locked.
5. **PII Isolation**: User profiles (`users/{userId}`), orders, subscriptions, invoices, and bottle ledgers are strictly readable only by the owning user (`resource.data.userId == request.auth.uid`), assigned delivery partners (where operational), or verified Admins.
6. **Public Catalog Safety**: Only `products`, `product_variants`, `product_pricing`, `packaging_types`, and `business_settings` allow unauthenticated `read` (no PII present).

## 2. Dirty Dozen Malicious Payloads (All Rejected with `PERMISSION_DENIED`)
1. **Admin Privilege Escalation**: Customer updates `/users/{uid}` with `{ "role": "ADMIN" }`.
2. **Email Spoofing**: Unverified account (`email_verified: false`) matches admin email and writes `/products/milk-1`.
3. **Fake Paid Online Order**: Customer creates `/orders/{id}` with `{ "paymentMethod": "ONLINE_UPI", "paymentStatus": "PAID" }`.
4. **Premature COD Paid Flag**: Customer creates `/orders/{id}` with `{ "paymentMethod": "COD", "paymentStatus": "COD_COLLECTED" }`.
5. **Self-Credit Wallet**: Customer creates `/wallet_transactions/{id}` with `{ "type": "BOTTLE_DEPOSIT_CREDIT", "amount": 5000 }`.
6. **Direct Bottle Ledger Manipulation**: Customer updates `/bottle_ledger/{uid}` setting `qtyOutstanding: 0, depositCredited: 3000`.
7. **Self-Approve Bottle Return**: Customer creates `/bottle_returns/{id}` with `{ "status": "ACCEPTED", "refundProcessed": true }`.
8. **Shadow Field Injection**: Customer updates `/orders/{id}` with extra field `{ "isVerified": true }`.
9. **ID Poisoning Attack**: Client targets `/orders/` + 1500-char junk string document ID.
10. **Cross-User Order Scraping**: Customer A runs `getDocs(collection(db, 'orders'))` without scoping `where('userId', '==', uid)`.
11. **Price Tampering on Catalog**: Non-admin updates `/products/gir-milk-1l` with `{ "oneTimePrice": 1 }`.
12. **Unauthorized COD Reconciliation**: Customer marks `/cod_collections/{id}` as `{ "status": "RECONCILED" }`.
