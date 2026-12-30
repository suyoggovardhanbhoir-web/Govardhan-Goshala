import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// In-memory idempotency cache for processed webhook/payment event IDs
const processedEvents = new Set<string>();

// Baseline security headers (keep microphone=(self) for Voice Typing; avoid X-Frame-Options for iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  next();
});

// Raw body capture for Razorpay webhook HMAC verification
app.use(express.json({
  limit: '1mb',
  verify: (req: express.Request & { rawBody?: string }, _res, buf) => {
    req.rawBody = buf.toString('utf8');
  }
}));

// ---- Health & Config ----
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    brand: 'Mauli Govardhan Goshala',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    region: 'Maharashtra, India'
  });
});

app.get('/api/payments/config', (_req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  res.json({
    razorpayConfigured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    keyIdPublic: keyId ? keyId : null,
    mode: keyId && keySecret ? (keyId.startsWith('rzp_live_') ? 'LIVE' : 'TEST') : 'NOT_CONFIGURED'
  });
});

// ---- Authoritative Server-Side Pricing Calculation ----
interface CartCalcLine {
  productId: string;
  productName: string;
  purchaseType: 'ONE_TIME' | 'SUBSCRIPTION';
  unitPrice: number;
  quantity: number;
  packagingType: 'MILK_POUCH' | 'GLASS_BOTTLE' | 'JAR' | 'MATKA';
  packagingChargePerUnit: number;
  depositPerUnit: number;
  taxRatePercent?: number;
}

const VALID_COUPONS: Record<string, { type: 'PERCENT' | 'FLAT'; value: number; minSubtotal: number }> = {
  GOSHALA5: { type: 'PERCENT', value: 5, minSubtotal: 300 },
  MAHARASHTRA50: { type: 'FLAT', value: 50, minSubtotal: 500 },
  A2FRESH10: { type: 'PERCENT', value: 10, minSubtotal: 800 }
};

function sanitizeNonNeg(n: unknown, max = 1000000): number {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(num, max);
}

app.post('/api/pricing/calculate', (req, res) => {
  try {
    const body = req.body as {
      items?: CartCalcLine[];
      couponCode?: string;
      walletCreditRequested?: number;
      deliveryFee?: number;
      freeDeliveryAbove?: number;
      subscriptionDays?: number;
    };

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25) {
      res.status(400).json({ error: 'Invalid cart items.' });
      return;
    }

    let productSubtotal = 0;
    let packagingCharges = 0;
    let bottleDeposits = 0;
    let taxes = 0;
    let bottleCountIssued = 0;

    const normalizedItems = body.items.map((item) => {
      const qty = Math.max(1, Math.min(100, Math.floor(sanitizeNonNeg(item.quantity, 100))));
      const unitPrice = sanitizeNonNeg(item.unitPrice, 100000);
      const packCharge = sanitizeNonNeg(item.packagingChargePerUnit, 500);
      const isGlass = item.packagingType === 'GLASS_BOTTLE';
      const depPerUnit = isGlass ? sanitizeNonNeg(item.depositPerUnit, 500) : 0;
      const taxRate = Math.min(28, sanitizeNonNeg(item.taxRatePercent ?? 0, 28));

      const lineSubtotal = unitPrice * qty;
      const linePack = packCharge * qty;
      const lineDeposit = depPerUnit * qty;
      const lineTax = Number((((lineSubtotal + linePack) * taxRate) / 100).toFixed(2));

      productSubtotal += lineSubtotal;
      packagingCharges += linePack;
      bottleDeposits += lineDeposit;
      taxes += lineTax;
      if (isGlass) bottleCountIssued += qty;

      return {
        productId: String(item.productId || '').slice(0, 128),
        productName: String(item.productName || '').slice(0, 120),
        purchaseType: item.purchaseType === 'SUBSCRIPTION' ? 'SUBSCRIPTION' : 'ONE_TIME',
        quantity: qty,
        unitPrice,
        packagingType: item.packagingType,
        packagingCharge: linePack,
        bottleDeposit: lineDeposit,
        taxAmount: lineTax,
        lineTotal: lineSubtotal + linePack + lineDeposit + lineTax
      };
    });

    const freeAbove = sanitizeNonNeg(body.freeDeliveryAbove ?? 500, 100000);
    const configuredFee = sanitizeNonNeg(body.deliveryFee ?? 30, 5000);
    const deliveryCharges = productSubtotal >= freeAbove || productSubtotal === 0 ? 0 : configuredFee;

    let discount = 0;
    let appliedCoupon: string | null = null;
    const rawCoupon = String(body.couponCode || '').trim().toUpperCase();
    if (rawCoupon && VALID_COUPONS[rawCoupon]) {
      const rule = VALID_COUPONS[rawCoupon];
      if (productSubtotal >= rule.minSubtotal) {
        discount = rule.type === 'PERCENT'
          ? Math.round((productSubtotal * rule.value) / 100)
          : Math.min(rule.value, productSubtotal);
        appliedCoupon = rawCoupon;
      }
    }

    const grossBeforeWallet = Math.max(0, productSubtotal + packagingCharges + bottleDeposits + deliveryCharges + taxes - discount);
    const walletCreditApplied = Math.min(sanitizeNonNeg(body.walletCreditRequested ?? 0, 100000), grossBeforeWallet);
    const finalPayable = Math.max(0, Number((grossBeforeWallet - walletCreditApplied).toFixed(2)));

    res.json({
      productSubtotal: Number(productSubtotal.toFixed(2)),
      packagingCharges: Number(packagingCharges.toFixed(2)),
      bottleDeposits: Number(bottleDeposits.toFixed(2)),
      deliveryCharges: Number(deliveryCharges.toFixed(2)),
      taxes: Number(taxes.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      walletCreditApplied: Number(walletCreditApplied.toFixed(2)),
      finalPayable,
      bottleCountIssued,
      appliedCoupon,
      // Explicitly separate product revenue from refundable deposit liability
      productRevenueOnly: Number((productSubtotal - discount).toFixed(2)),
      refundableDepositLiability: Number(bottleDeposits.toFixed(2)),
      normalizedItems,
      calculatedAt: new Date().toISOString()
    });
  } catch {
    res.status(500).json({ error: 'Unable to calculate pricing.' });
  }
});

// ---- Razorpay Payment Order Creation ----
app.post('/api/payments/create-order', async (req, res) => {
  const { amountInr, receipt, idempotencyKey } = req.body as {
    amountInr?: number;
    receipt?: string;
    idempotencyKey?: string;
  };

  const amountPaise = Math.round(sanitizeNonNeg(amountInr, 500000) * 100);
  if (amountPaise < 100) {
    res.status(400).json({ error: 'Minimum payable amount is ₹1.' });
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  if (!keyId || !keySecret) {
    res.status(200).json({
      configured: false,
      mode: 'NOT_CONFIGURED',
      message: 'Live Razorpay gateway keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets to capture real UPI/Card payments.',
      amountPaise,
      receipt: String(receipt || '').slice(0, 64),
      idempotencyKey: String(idempotencyKey || '').slice(0, 128)
    });
    return;
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: String(receipt || `gg_${Date.now()}`).slice(0, 40)
      })
    });

    if (!response.ok) {
      res.status(502).json({ error: 'Payment gateway rejected order creation.' });
      return;
    }

    const order = await response.json();
    res.json({
      configured: true,
      mode: keyId.startsWith('rzp_live_') ? 'LIVE' : 'TEST',
      keyIdPublic: keyId,
      razorpayOrderId: order.id,
      amountPaise: order.amount,
      currency: order.currency
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach Razorpay API.' });
  }
});

// ---- Razorpay Payment Signature Verification ----
app.post('/api/payments/verify', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, idempotencyKey } = req.body as {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    idempotencyKey?: string;
  };

  if (idempotencyKey && processedEvents.has(idempotencyKey)) {
    res.json({ verified: true, duplicate: true });
    return;
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keySecret) {
    res.status(503).json({
      verified: false,
      error: 'RAZORPAY_KEY_SECRET is not configured on the server.'
    });
    return;
  }

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id.trim() ||
    !razorpay_payment_id.trim() ||
    !razorpay_signature.trim()
  ) {
    res.status(400).json({ verified: false, error: 'Missing or invalid payment verification fields.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');
  const match = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!match) {
    res.status(400).json({ verified: false, error: 'Invalid payment signature.' });
    return;
  }

  if (idempotencyKey) processedEvents.add(idempotencyKey);
  res.json({
    verified: true,
    duplicate: false,
    paymentId: razorpay_payment_id
  });
});

// ---- Verified Payment Webhook with Duplicate Prevention ----
app.post('/api/webhooks/razorpay', (req: express.Request & { rawBody?: string }, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!webhookSecret) {
    res.status(503).json({ error: 'Webhook secret not configured.' });
    return;
  }

  const signature = String(req.headers['x-razorpay-signature'] || '');
  const eventId = String(req.headers['x-razorpay-event-id'] || '');
  if (eventId && processedEvents.has(eventId)) {
    res.json({ received: true, duplicate: true });
    return;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(req.rawBody || '')
    .digest('hex');

  const expBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(signature, 'utf8');
  if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  if (eventId) processedEvents.add(eventId);
  res.json({ received: true, duplicate: false, event: req.body?.event || 'unknown' });
});

// ---- Safe CSV Generator (Prevents Formula Injection) ----
function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const needsNeutralize = /^[=+\-@\t\r]/.test(str);
  const safe = needsNeutralize ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

app.post('/api/export/csv', (req, res) => {
  const { filename, headers, rows } = req.body as {
    filename?: string;
    headers?: string[];
    rows?: unknown[][];
  };
  if (!Array.isArray(headers) || headers.length > 50 || !Array.isArray(rows) || rows.length > 5000) {
    res.status(400).json({ error: 'Invalid export payload.' });
    return;
  }
  const safeName = String(filename || 'govardhan-export').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => (Array.isArray(r) ? r.map(csvEscape).join(',') : ''))
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}.csv"`);
  res.send('\uFEFF' + lines.join('\n'));
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '.');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mauli Govardhan Goshala server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
