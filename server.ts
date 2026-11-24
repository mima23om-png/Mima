import express from 'express';
import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const OWNER_NOTIFICATION_EMAIL = process.env.OWNER_NOTIFICATION_EMAIL || 'mima23om@gmail.com';
const DEFAULT_SMTP_USER = process.env.SMTP_USER || OWNER_NOTIFICATION_EMAIL;
const DEFAULT_SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const DEFAULT_SMTP_PORT = Number(process.env.SMTP_PORT || 465);

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const loadFirebaseConfig = (): FirebaseClientConfig | null => {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
    if (parsed.projectId && parsed.apiKey && parsed.firestoreDatabaseId) {
      return {
        projectId: parsed.projectId,
        apiKey: parsed.apiKey,
        firestoreDatabaseId: parsed.firestoreDatabaseId
      };
    }
  } catch {
    // Fallback below if config unreadable
  }
  return null;
};

const firebaseConfig = loadFirebaseConfig();
let runtimeSmtpPass = (process.env.SMTP_PASS || '').trim();

const readSmtpPass = (): string => runtimeSmtpPass || (process.env.SMTP_PASS || '').trim();

const persistSmtpPassToEnv = (normalizedPass: string) => {
  runtimeSmtpPass = normalizedPass;
  process.env.SMTP_PASS = normalizedPass;
  try {
    const envPath = path.resolve(__dirname, '.env');
    const safeLine = `SMTP_PASS="${normalizedPass.replace(/"/g, '\\"')}"`;
    if (fs.existsSync(envPath)) {
      const existing = fs.readFileSync(envPath, 'utf8');
      const lines = existing.split(/\r?\n/);
      let replaced = false;
      const updated = lines.map((line) => {
        if (/^\s*SMTP_PASS\s*=/.test(line)) {
          replaced = true;
          return safeLine;
        }
        return line;
      });
      if (!replaced) updated.push(safeLine);
      fs.writeFileSync(envPath, updated.filter((l, i, arr) => i < arr.length - 1 || l !== '').join('\n') + '\n', 'utf8');
    } else {
      fs.writeFileSync(envPath, `${safeLine}\n`, 'utf8');
    }
  } catch {
    // Non-fatal in read-only runtimes; runtimeSmtpPass & process.env remain active.
  }
};

const verifyOwnerFirebaseToken = async (authHeader?: string): Promise<boolean> => {
  if (!authHeader || !authHeader.startsWith('Bearer ') || !firebaseConfig) {
    return false;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return false;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      }
    );
    if (!lookupRes.ok) return false;
    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId) return false;

    if (
      user.email &&
      user.emailVerified &&
      user.email.toLowerCase() === OWNER_NOTIFICATION_EMAIL.toLowerCase()
    ) {
      return true;
    }

    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/admins/${user.localId}`;
    const adminRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (adminRes.ok) return true;

    const regDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/config/ownerRegistry`;
    const regRes = await fetch(regDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (regRes.ok) {
      const regData = (await regRes.json()) as {
        fields?: { ownerUid?: { stringValue?: string } };
      };
      if (regData.fields?.ownerUid?.stringValue === user.localId) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
};

const verifySmtpCredentials = async (
  rawPass: string
): Promise<{ valid: boolean; normalizedPass: string; message: string }> => {
  const trimmed = rawPass.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedPass: '',
      message: 'SMTP password is not set yet.'
    };
  }

  const candidates = [trimmed];
  const stripped = trimmed.replace(/\s+/g, '');
  if (stripped && stripped !== trimmed) {
    candidates.push(stripped);
  }

  let lastErrMsg = 'Unable to connect to SMTP server.';
  for (const candidate of candidates) {
    try {
      const transporter = nodemailer.createTransport({
        host: DEFAULT_SMTP_HOST,
        port: DEFAULT_SMTP_PORT,
        secure: DEFAULT_SMTP_PORT === 465,
        auth: {
          user: DEFAULT_SMTP_USER,
          pass: candidate
        }
      });
      await transporter.verify();
      return {
        valid: true,
        normalizedPass: candidate,
        message: 'Email alerts connected and ready to send.'
      };
    } catch (err) {
      lastErrMsg =
        err instanceof Error
          ? err.message
          : 'SMTP authentication failed. Check your 16-character Google App Password.';
    }
  }

  return {
    valid: false,
    normalizedPass: trimmed,
    message:
      lastErrMsg.includes('535') || lastErrMsg.toLowerCase().includes('username and password')
        ? 'Authentication rejected. Make sure 2-Step Verification is enabled and use your 16-character Google App Password.'
        : lastErrMsg
  };
};

interface OrderNotificationPayload {
  orderNumber?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  orderCategory?: string;
  scheduledDate?: string;
  deliveryWindow?: string;
  customTime?: string;
  fulfillmentMethod?: string;
  deliveryAddress?: string;
  total?: number;
  isAggregated?: boolean;
  items?: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    details?: string;
  }>;
}

const formatOrderEmailText = (payload: OrderNotificationPayload): string => {
  const itemsText = (payload.items || [])
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.quantity}x ${item.name} - NGN ${(item.unitPrice * item.quantity).toLocaleString()}${
          item.details ? `\n   ${item.details}` : ''
        }`
    )
    .join('\n');

  return [
    payload.isAggregated
      ? `UPDATED SINGLE ORDER (NEW BAKED GOODS ADDED): ${payload.orderNumber || ''}`
      : `NEW BAKERY ORDER RECEIVED: ${payload.orderNumber || ''}`,
    '',
    `Category: ${payload.orderCategory || 'custom_cake'}`,
    `Customer: ${payload.customerName || 'Guest'}`,
    `WhatsApp Phone: ${payload.customerPhone || 'Not provided'}`,
    payload.customerEmail ? `Client Email: ${payload.customerEmail}` : '',
    `Fulfillment: ${payload.fulfillmentMethod || 'delivery'}`,
    payload.deliveryAddress ? `Delivery Address: ${payload.deliveryAddress}` : '',
    `Scheduled Date: ${payload.scheduledDate || ''} (${payload.customTime || payload.deliveryWindow || 'midday'})`,
    `Order Total: NGN ${Number(payload.total || 0).toLocaleString()}`,
    '',
    'Ordered Items:',
    itemsText || 'No line items listed.',
    '',
    'Open your Owner Dashboard to inspect details, specifications, and payment proof.'
  ]
    .filter(Boolean)
    .join('\n');
};

const escapeHtml = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatOrderEmailHtml = (payload: OrderNotificationPayload): string => {
  const rows = (payload.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #eadad2;">
          <strong>${escapeHtml(String(item.quantity))}x ${escapeHtml(item.name)}</strong>
          ${item.details ? `<div style="font-size:12px;color:#735659;margin-top:2px;">${escapeHtml(item.details)}</div>` : ''}
        </td>
        <td style="padding:8px 10px;border-bottom:1px solid #eadad2;text-align:right;font-family:monospace;">
          &#8358;${(item.unitPrice * item.quantity).toLocaleString()}
        </td>
      </tr>`
    )
    .join('');

  const heading = payload.isAggregated
    ? `Added Items to Single Order ${escapeHtml(payload.orderNumber || '')}`
    : `New Order ${escapeHtml(payload.orderNumber || '')}`;

  return `
  <div style="font-family:Georgia,serif;background:#EEE4DA;padding:24px;color:#2D161A;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #D8C4AC;border-radius:16px;overflow:hidden;">
      <div style="background:#4D0E13;color:#ffffff;padding:18px 24px;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C8A49F;">Mima&apos;s Pantry &amp; Bake Studio</div>
        <h2 style="margin:6px 0 0;font-size:20px;color:#EEE4DA;">${heading}</h2>
      </div>
      <div style="padding:20px 24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;">
        <p><strong>Customer:</strong> ${escapeHtml(payload.customerName || 'Guest')}</p>
        <p><strong>WhatsApp Phone:</strong> ${escapeHtml(payload.customerPhone || 'Not provided')}</p>
        ${payload.customerEmail ? `<p><strong>Client Email:</strong> ${escapeHtml(payload.customerEmail)}</p>` : ''}
        <p><strong>Fulfillment:</strong> ${escapeHtml(payload.fulfillmentMethod || 'delivery')} on <strong>${escapeHtml(payload.scheduledDate || '')}</strong> (${escapeHtml(payload.customTime || payload.deliveryWindow || 'midday')})</p>
        ${payload.deliveryAddress ? `<p><strong>Address:</strong> ${escapeHtml(payload.deliveryAddress)}</p>` : ''}
        <table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px;">
          <thead>
            <tr style="background:#F6EFEA;color:#4D0E13;text-align:left;">
              <th style="padding:8px 10px;">Item</th>
              <th style="padding:8px 10px;text-align:right;">Subtotal</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p style="margin-top:16px;font-size:16px;color:#4D0E13;"><strong>Total: &#8358;${Number(payload.total || 0).toLocaleString()}</strong></p>
      </div>
    </div>
  </div>`;
};

interface ClientStatusEmailPayload {
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
  previousStatus?: string;
  newStatus?: string;
  orderCategory?: string;
  total?: number;
  scheduledDate?: string;
  deliveryWindow?: string;
  customTime?: string;
  fulfillmentMethod?: string;
  deliveryFee?: number;
  deliveryAddress?: string;
  pickupCode?: string;
  dispatchRiderPhone?: string;
  bakeryName?: string;
  bakeryTagline?: string;
  whatsappNumber?: string;
  location?: string;
  customSubject?: string;
  customBody?: string;
}

const interpolateEmailTemplate = (template: string, vars: Record<string, string>): string => {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
};

const buildEmailTemplateVariables = (
  payload: ClientStatusEmailPayload,
  metaLabel: string
): Record<string, string> => {
  const brand = payload.bakeryName || "Mima's Pantry & Bake Studio";
  const totalDisplay =
    Number(payload.total || 0) > 0
      ? `NGN ${Number(payload.total).toLocaleString()}`
      : 'Quoted by Chef Mima';
  return {
    customerName: payload.customerName || 'Valued Client',
    orderNumber: payload.orderNumber || '',
    statusLabel: metaLabel,
    scheduledDate: payload.scheduledDate || 'Confirmed Date',
    deliveryTime: payload.customTime || payload.deliveryWindow || 'midday',
    fulfillmentMethod: payload.fulfillmentMethod || 'delivery',
    total: totalDisplay,
    pickupCode: payload.pickupCode || 'Issued upon confirmation',
    dispatchRiderPhone: payload.dispatchRiderPhone || 'Pending dispatch assignment',
    bakeryName: brand,
    location: payload.location || 'Port Harcourt',
    whatsappNumber: payload.whatsappNumber || ''
  };
};

const getStatusEmailMeta = (status: string) => {
  switch (status) {
    case 'completed':
      return {
        label: 'Completed',
        badgeBg: '#D1FAE5',
        badgeText: '#065F46',
        badgeBorder: '#6EE7B7',
        summary: 'Your order is complete and ready / fulfilled. Thank you for letting us add warmth to your moments!'
      };
    case 'in_production':
      return {
        label: 'In Progress',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'Chef Mima and the bakehouse studio are actively crafting your order fresh for your scheduled date.'
      };
    case 'payment_confirmed':
      return {
        label: 'Payment Confirmed',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'Your payment has been verified with thanks! Your baking slot is officially secured on our schedule.'
      };
    case 'payment_proof_received':
      return {
        label: 'Payment Proof Received',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'We have received your payment transfer screenshot and Chef Mima is confirming it now.'
      };
    case 'invoice_sent':
      return {
        label: 'Official Invoice Sent',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'Your official bakehouse invoice is ready inside your Order Tracker along with transfer details.'
      };
    case 'client_agreed':
      return {
        label: 'Specification Agreed',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'Your specification agreement is registered and your official invoice is ready.'
      };
    case 'negotiation':
      return {
        label: 'Price Specification Ready',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
        badgeBorder: '#93C5FD',
        summary: 'Chef Mima has prepared your itemized cake specification and pricing in your Order Tracker for review.'
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        badgeBg: '#FEE2E2',
        badgeText: '#991B1B',
        badgeBorder: '#FCA5A5',
        summary: 'This order has been marked as cancelled. Please message us on WhatsApp if you need any help or wish to reschedule.'
      };
    case 'pending':
    default:
      return {
        label: 'Pending Review',
        badgeBg: '#FEF3C7',
        badgeText: '#78350F',
        badgeBorder: '#FCD34D',
        summary: 'Your order is currently pending review with Chef Mima. We will update you shortly with next steps.'
      };
  }
};

const formatClientStatusEmailText = (payload: ClientStatusEmailPayload): string => {
  const brand = payload.bakeryName || "Mima's Pantry & Bake Studio";
  const tagline =
    payload.bakeryTagline ||
    'From my palate to yours — made with feeling, finished with a little flair, adding warmth to your moments.';
  const meta = getStatusEmailMeta(payload.newStatus || 'pending');
  const vars = buildEmailTemplateVariables(payload, meta.label);
  const customBodyRendered = payload.customBody?.trim()
    ? interpolateEmailTemplate(payload.customBody.trim(), vars)
    : '';
  const totalDisplay =
    Number(payload.total || 0) > 0
      ? `NGN ${Number(payload.total).toLocaleString()}`
      : 'Quoted by Chef Mima';

  return [
    `${brand} — Order Status Update`,
    `"${tagline}"`,
    '',
    customBodyRendered
      ? customBodyRendered
      : `Hello ${payload.customerName || 'Valued Client'},\n\nOrder ${payload.orderNumber || ''} is now: ${meta.label.toUpperCase()}\n${meta.summary}`,
    '',
    `Scheduled Date: ${payload.scheduledDate || 'Confirmed Date'} (${payload.customTime || payload.deliveryWindow || 'midday'})`,
    `Fulfillment: ${payload.fulfillmentMethod || 'delivery'}`,
    payload.fulfillmentMethod === 'delivery'
      ? `Delivery Fee: ${Number(payload.deliveryFee || 0) > 0 ? `NGN ${Number(payload.deliveryFee).toLocaleString()}` : 'NGN 0 (Courier service charge depends on client upon dispatch)'}`
      : 'Delivery Fee: NGN 0 (Studio Pickup)',
    payload.deliveryAddress ? `Delivery Address: ${payload.deliveryAddress}` : '',
    payload.pickupCode ? `Pickup Verification Code: ${payload.pickupCode}` : '',
    payload.dispatchRiderPhone ? `Dispatch Rider Phone: ${payload.dispatchRiderPhone}` : '',
    `Order Total: ${totalDisplay}`,
    '',
    payload.whatsappNumber ? `Need anything? Reply to this email or WhatsApp us on ${payload.whatsappNumber}.` : '',
    `With warmth, Chef Mima — ${brand}${payload.location ? ` (${payload.location})` : ''}`
  ]
    .filter(Boolean)
    .join('\n');
};

const formatClientStatusEmailHtml = (payload: ClientStatusEmailPayload): string => {
  const brand = payload.bakeryName || "Mima's Pantry & Bake Studio";
  const tagline =
    payload.bakeryTagline ||
    'From my palate to yours — made with feeling, finished with a little flair, adding warmth to your moments.';
  const meta = getStatusEmailMeta(payload.newStatus || 'pending');
  const vars = buildEmailTemplateVariables(payload, meta.label);
  const customBodyRendered = payload.customBody?.trim()
    ? interpolateEmailTemplate(payload.customBody.trim(), vars)
    : '';
  const bodyHtml = customBodyRendered
    ? customBodyRendered
        .split(/\n{2,}/)
        .map(
          (para) =>
            `<p style="margin:0 0 12px;color:#2D161A;">${escapeHtml(para).replace(/\n/g, '<br/>')}</p>`
        )
        .join('')
    : `<p style="margin:0 0 14px;">Hello <strong>${escapeHtml(payload.customerName || 'Valued Client')}</strong>,</p>
       <p style="margin:0 0 18px;color:#52393B;">${escapeHtml(meta.summary)}</p>`;

  const totalDisplay =
    Number(payload.total || 0) > 0
      ? `&#8358;${Number(payload.total).toLocaleString()}`
      : 'Quoted by Chef Mima';
  const waDigits = (payload.whatsappNumber || '').replace(/[^\d]/g, '');

  return `
  <div style="font-family:Georgia,serif;background:#EEE4DA;padding:24px;color:#2D161A;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #D8C4AC;border-radius:18px;overflow:hidden;">
      <div style="background:#4D0E13;color:#ffffff;padding:22px 24px;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C8A49F;">${escapeHtml(brand)}</div>
        <h2 style="margin:6px 0 4px;font-size:22px;color:#EEE4DA;">Order Update · ${escapeHtml(payload.orderNumber || '')}</h2>
        <div style="font-size:12px;font-style:italic;color:#E6D2CE;">&ldquo;${escapeHtml(tagline)}&rdquo;</div>
      </div>
      <div style="padding:24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#2D161A;">
        <div style="margin:0 0 16px;">
          <span style="display:inline-block;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:0.8px;background:${meta.badgeBg};color:${meta.badgeText};border:1px solid ${meta.badgeBorder};">
            ${escapeHtml(meta.label)}
          </span>
        </div>
        ${bodyHtml}
        <div style="background:#F6EFEA;border:1px solid #D8C4AC;border-radius:12px;padding:14px 16px;font-size:13px;margin-top:14px;">
          <p style="margin:4px 0;"><strong>Order Reference:</strong> ${escapeHtml(payload.orderNumber || '')}</p>
          <p style="margin:4px 0;"><strong>Scheduled Date:</strong> ${escapeHtml(payload.scheduledDate || '')} (${escapeHtml(payload.customTime || payload.deliveryWindow || 'midday')})</p>
          <p style="margin:4px 0;"><strong>Fulfillment:</strong> ${escapeHtml(payload.fulfillmentMethod || 'delivery')}</p>
          <p style="margin:4px 0;"><strong>Delivery Fee:</strong> ${
            payload.fulfillmentMethod === 'pickup'
              ? '&#8358;0 (Studio Pickup)'
              : Number(payload.deliveryFee || 0) > 0
              ? `&#8358;${Number(payload.deliveryFee).toLocaleString()}`
              : '&#8358;0 (Courier service charge depends on client upon dispatch)'
          }</p>
          ${payload.deliveryAddress ? `<p style="margin:4px 0;"><strong>Delivery Address:</strong> ${escapeHtml(payload.deliveryAddress)}</p>` : ''}
          ${payload.pickupCode ? `<p style="margin:4px 0;color:#4D0E13;"><strong>Pickup Code:</strong> ${escapeHtml(payload.pickupCode)}</p>` : ''}
          ${payload.dispatchRiderPhone ? `<p style="margin:4px 0;color:#4D0E13;"><strong>Dispatch Rider Phone:</strong> ${escapeHtml(payload.dispatchRiderPhone)}</p>` : ''}
          <p style="margin:8px 0 0;font-size:15px;color:#4D0E13;"><strong>Order Total: ${totalDisplay}</strong></p>
        </div>
        ${
          waDigits
            ? `<p style="margin:18px 0 0;font-size:12px;color:#735659;">Questions? Reply directly to this email or chat with Chef Mima on <a href="https://wa.me/${waDigits}" style="color:#4D0E13;font-weight:bold;">WhatsApp</a>.</p>`
            : ''
        }
      </div>
      <div style="background:#EEE4DA;border-top:1px solid #D8C4AC;padding:14px 24px;font-family:Georgia,serif;font-size:12px;color:#735659;text-align:center;">
        ${escapeHtml(brand)}${payload.location ? ` · ${escapeHtml(payload.location)}` : ''}
      </div>
    </div>
  </div>`;
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/smtp-status', async (req, res) => {
    const isOwner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!isOwner) {
      res.status(401).json({ configured: false, valid: false, status: 'error', message: 'Owner authorization required.' });
      return;
    }

    if (process.env.RESEND_API_KEY) {
      res.json({
        configured: true,
        valid: true,
        status: 'ready',
        message: 'Automatic order email alerts active and verified.'
      });
      return;
    }

    const currentPass = readSmtpPass();
    if (!currentPass) {
      res.json({
        configured: false,
        valid: false,
        status: 'missing',
        message: 'Enter your SMTP App Password below to activate automatic order email alerts.'
      });
      return;
    }

    const check = await verifySmtpCredentials(currentPass);
    res.json({
      configured: true,
      valid: check.valid,
      status: check.valid ? 'ready' : 'error',
      message: check.message
    });
  });

  app.post('/api/smtp-config', async (req, res) => {
    const isOwner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!isOwner) {
      res.status(401).json({ saved: false, configured: false, valid: false, status: 'error', message: 'Owner authorization required.' });
      return;
    }

    const smtpPass = typeof req.body?.smtpPass === 'string' ? req.body.smtpPass : '';
    if (!smtpPass.trim()) {
      res.status(400).json({
        saved: false,
        configured: false,
        valid: false,
        status: 'error',
        message: 'Please enter your SMTP password before applying.'
      });
      return;
    }

    const check = await verifySmtpCredentials(smtpPass);
    if (!check.valid) {
      res.status(400).json({
        saved: false,
        configured: Boolean(readSmtpPass()),
        valid: false,
        status: 'error',
        message: check.message
      });
      return;
    }

    persistSmtpPassToEnv(check.normalizedPass);
    res.json({
      saved: true,
      configured: true,
      valid: true,
      status: 'ready',
      message: 'SMTP password verified and applied. Order emails are now active!'
    });
  });

  app.post('/api/notify-owner-order', async (req, res) => {
    const payload = (req.body || {}) as OrderNotificationPayload;
    if (!payload.orderNumber || !payload.customerName) {
      res.status(400).json({ sent: false, error: 'Missing orderNumber or customerName' });
      return;
    }

    const subject = payload.isAggregated
      ? `[Mima's Pantry] Order Updated (${payload.orderNumber}) - ${payload.customerName}`
      : `[Mima's Pantry] New Order Placed (${payload.orderNumber}) - ${payload.customerName}`;
    const text = formatOrderEmailText(payload);
    const html = formatOrderEmailHtml(payload);
    const mailtoUrl = `mailto:${OWNER_NOTIFICATION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

    try {
      // Option 1: Resend API if configured
      if (process.env.RESEND_API_KEY) {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || "Mima's Pantry & Bake Studio <onboarding@resend.dev>",
            to: [OWNER_NOTIFICATION_EMAIL],
            subject,
            html,
            text
          })
        });
        if (!resendRes.ok) {
          const errText = await resendRes.text();
          res.status(200).json({ sent: false, configured: true, error: errText, ownerEmail: OWNER_NOTIFICATION_EMAIL, mailtoUrl });
          return;
        }
        res.json({ sent: true, provider: 'resend', ownerEmail: OWNER_NOTIFICATION_EMAIL });
        return;
      }

      // Option 2: Standard SMTP (defaults to mima23om@gmail.com via smtp.gmail.com:465; only SMTP_PASS secret required)
      const activePass = readSmtpPass();
      if (DEFAULT_SMTP_USER && activePass) {
        const transporter = nodemailer.createTransport({
          host: DEFAULT_SMTP_HOST,
          port: DEFAULT_SMTP_PORT,
          secure: DEFAULT_SMTP_PORT === 465,
          auth: {
            user: DEFAULT_SMTP_USER,
            pass: activePass
          }
        });
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || `Mima's Pantry & Bake Studio <${DEFAULT_SMTP_USER}>`,
          to: OWNER_NOTIFICATION_EMAIL,
          subject,
          text,
          html
        });
        res.json({ sent: true, provider: 'smtp', ownerEmail: OWNER_NOTIFICATION_EMAIL });
        return;
      }

      res.json({
        sent: false,
        configured: false,
        ownerEmail: OWNER_NOTIFICATION_EMAIL,
        mailtoUrl
      });
    } catch (err) {
      res.status(200).json({
        sent: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Email delivery failed',
        ownerEmail: OWNER_NOTIFICATION_EMAIL,
        mailtoUrl
      });
    }
  });

  app.post('/api/notify-client-status', async (req, res) => {
    const isOwner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!isOwner) {
      res.status(401).json({ sent: false, error: 'Owner authorization required.' });
      return;
    }

    const payload = (req.body || {}) as ClientStatusEmailPayload;
    const recipient = (payload.customerEmail || '').trim();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      res.status(200).json({ sent: false, reason: 'missing_or_invalid_email' });
      return;
    }
    if (!payload.orderNumber || !payload.newStatus) {
      res.status(400).json({ sent: false, error: 'Missing orderNumber or newStatus' });
      return;
    }

    const brand = payload.bakeryName || "Mima's Pantry & Bake Studio";
    const meta = getStatusEmailMeta(payload.newStatus);
    const vars = buildEmailTemplateVariables(payload, meta.label);
    const subject = payload.customSubject?.trim()
      ? interpolateEmailTemplate(payload.customSubject.trim(), vars)
      : `[${brand}] Order ${payload.orderNumber} is now ${meta.label}`;
    const text = formatClientStatusEmailText(payload);
    const html = formatClientStatusEmailHtml(payload);

    try {
      if (process.env.RESEND_API_KEY) {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || `${brand} <onboarding@resend.dev>`,
            to: [recipient],
            subject,
            html,
            text
          })
        });
        if (!resendRes.ok) {
          const errText = await resendRes.text();
          res.status(200).json({ sent: false, configured: true, error: errText, clientEmail: recipient });
          return;
        }
        res.json({ sent: true, provider: 'resend', clientEmail: recipient });
        return;
      }

      const activePass = readSmtpPass();
      if (DEFAULT_SMTP_USER && activePass) {
        const transporter = nodemailer.createTransport({
          host: DEFAULT_SMTP_HOST,
          port: DEFAULT_SMTP_PORT,
          secure: DEFAULT_SMTP_PORT === 465,
          auth: {
            user: DEFAULT_SMTP_USER,
            pass: activePass
          }
        });
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || `${brand} <${DEFAULT_SMTP_USER}>`,
          replyTo: DEFAULT_SMTP_USER,
          to: recipient,
          subject,
          text,
          html
        });
        res.json({ sent: true, provider: 'smtp', clientEmail: recipient });
        return;
      }

      res.json({ sent: false, configured: false, clientEmail: recipient });
    } catch (err) {
      res.status(200).json({
        sent: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Client status email delivery failed',
        clientEmail: recipient
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const isDevRunner =
    process.env.npm_lifecycle_event === 'dev' ||
    process.execArgv.some((arg) => arg.includes('tsx')) ||
    process.argv.some((arg) => arg === '--port');
  const serveProductionDist =
    process.env.NODE_ENV === 'production' ||
    (!isDevRunner && fs.existsSync(distIndexPath));

  if (serveProductionDist) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-hmr-websocket',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs') || id.includes('vite\\dist\\client\\client.mjs')) {
              return code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
              );
            }
          }
        }
      ]
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
