export interface SecurityRuleTestTemplateOptions {
  projectId?: string;
  databaseId?: string;
  ownerEmail?: string;
  rulesFilePath?: string;
}

/**
 * Generates a complete local @firebase/rules-unit-testing test suite template
 * validating zero-trust access control for Mima Artisan Confectionery:
 * - Only verified owner email ('mima23om@gmail.com') can modify /settings/studio
 * - Public visitors have read-only access to /settings/studio
 * - All write access to /orders/{orderId} requires Firebase authentication
 * - Customers can only read/write their own UID-scoped orders while Owner manages all orders
 * - /orderTrackStates/{tokenHash} blocks public list queries and only grants access via exact SHA-256 tokenHash or owner
 */
export function generateFirestoreSecurityRuleTestTemplate(
  options: SecurityRuleTestTemplateOptions = {}
): string {
  const projectId = options.projectId || 'hardy-garage-1lvvl';
  const ownerEmail = options.ownerEmail || 'mima23om@gmail.com';
  const rulesFilePath = options.rulesFilePath || './firestore.rules';

  return `import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

const PROJECT_ID = '${projectId}';
const OWNER_EMAIL = '${ownerEmail}';
const OWNER_UID = 'owner_uid_mima';
const CUSTOMER_A_UID = 'customer_uid_alice';
const CUSTOMER_B_UID = 'customer_uid_bob';
const VALID_TOKEN_HASH = 'a'.repeat(64);

let testEnv: RulesTestEnvironment;

const baseStudioSettings = {
  bakeryName: 'Mima Artisan Confectionery',
  tagline: 'Made with feeling. Finished with a little flair.',
  bankName: 'GTBank',
  accountNumber: '0123456789',
  accountName: 'Mima Confectionery',
  whatsappNumber: '08136945273',
  location: 'Port Harcourt',
  isBakeryOpen: true
};

export async function runFirestoreRuleTests() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('${rulesFilePath}', 'utf8')
    }
  });

  try {
    // Seed trusted ownerRegistry, admin record, and public studio settings
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'config', 'ownerRegistry'), {
        ownerUid: OWNER_UID,
        createdAt: serverTimestamp()
      });
      await setDoc(doc(db, 'admins', OWNER_UID), {
        uid: OWNER_UID,
        email: OWNER_EMAIL,
        role: 'owner',
        createdAt: serverTimestamp()
      });
      await setDoc(doc(db, 'settings', 'studio'), {
        ...baseStudioSettings,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'orders', 'ord_alice_1'), {
        id: 'ord_alice_1',
        ownerUid: OWNER_UID,
        customerUid: CUSTOMER_A_UID,
        orderNumber: 'ORD-1001AB',
        customerName: 'Alice',
        customerPhone: '08011112222',
        scheduledDate: '2026-11-21',
        status: 'pending',
        orderCategory: 'baked_goods',
        total: 12000,
        subtotal: 12000,
        items: [{ id: 'c1', type: 'menu_item', name: 'Banana Bread', category: 'Loaves', details: 'Regular', quantity: 2, unitPrice: 6000 }],
        specificationGenerated: false,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'orderTrackStates', VALID_TOKEN_HASH), {
        tokenHash: VALID_TOKEN_HASH,
        ownerUid: OWNER_UID,
        orderId: 'ord_alice_1',
        orderNumber: 'ORD-1001AB',
        createdAt: new Date().toISOString(),
        customerName: 'Alice',
        maskedPhone: '***2222',
        eventType: 'Pre-order Bakehouse',
        fulfillmentMethod: 'delivery',
        deliveryZoneHint: 'Port Harcourt Courier Delivery',
        scheduledDate: '2026-11-21',
        deliveryWindow: 'midday',
        customTime: '',
        items: [],
        subtotal: 12000,
        deliveryFee: 0,
        rushFee: 0,
        total: 12000,
        status: 'pending',
        orderCategory: 'baked_goods',
        isPriorityRush: false,
        isExpress24h: false,
        dispatchRiderPhone: '',
        dispatchChannelPreference: 'thread',
        pickupCode: '',
        specification: null,
        specificationGenerated: false,
        invoiceGenerated: true,
        jointInvoiceGenerated: false,
        messages: [],
        paymentProofUrl: '',
        paymentConfirmedAt: '',
        paymentSchedule: null,
        reviewSubmitted: false,
        reviewId: '',
        updatedAt: serverTimestamp()
      });
    });

    const guestDb = testEnv.unauthenticatedContext().firestore();
    const customerADb = testEnv.authenticatedContext(CUSTOMER_A_UID, {
      email: 'alice@example.com',
      email_verified: true
    }).firestore();
    const customerBDb = testEnv.authenticatedContext(CUSTOMER_B_UID, {
      email: 'bob@example.com',
      email_verified: true
    }).firestore();
    const spoofedUnverifiedOwnerDb = testEnv.authenticatedContext('spoof_uid', {
      email: OWNER_EMAIL,
      email_verified: false
    }).firestore();
    const verifiedOwnerDb = testEnv.authenticatedContext(OWNER_UID, {
      email: OWNER_EMAIL,
      email_verified: true
    }).firestore();

    // 1. /settings/studio must be read-only for public visitors
    await assertSucceeds(getDoc(doc(guestDb, 'settings', 'studio')));
    await assertFails(
      updateDoc(doc(guestDb, 'settings', 'studio'), { isBakeryOpen: false, updatedAt: serverTimestamp() })
    );

    // 2. Non-owner authenticated customer CANNOT modify /settings/studio
    await assertFails(
      setDoc(doc(customerADb, 'settings', 'studio'), {
        ...baseStudioSettings,
        bankName: 'Attacker Bank',
        updatedAt: serverTimestamp()
      })
    );

    // 3. Spoofed unverified owner email CANNOT modify /settings/studio
    await assertFails(
      setDoc(doc(spoofedUnverifiedOwnerDb, 'settings', 'studio'), {
        ...baseStudioSettings,
        isBakeryOpen: false,
        updatedAt: serverTimestamp()
      })
    );

    // 4. Verified owner email ('${ownerEmail}') CAN modify /settings/studio
    await assertSucceeds(
      setDoc(doc(verifiedOwnerDb, 'settings', 'studio'), {
        ...baseStudioSettings,
        isBakeryOpen: true,
        updatedAt: serverTimestamp()
      })
    );

    // 5. All write access to /orders/{orderId} is restricted to authenticated users only
    await assertFails(
      setDoc(doc(guestDb, 'orders', 'ord_guest_1'), {
        id: 'ord_guest_1',
        ownerUid: OWNER_UID,
        orderNumber: 'ORD-9999ZZ',
        customerName: 'Guest',
        customerPhone: '08000000000',
        scheduledDate: '2026-11-21',
        status: 'pending',
        orderCategory: 'baked_goods',
        total: 5000,
        specificationGenerated: false,
        updatedAt: serverTimestamp()
      })
    );

    // 6. Customer A can read own UID order; Customer B CANNOT read Customer A's order; Owner CAN read all
    await assertSucceeds(getDoc(doc(customerADb, 'orders', 'ord_alice_1')));
    await assertFails(getDoc(doc(customerBDb, 'orders', 'ord_alice_1')));
    await assertSucceeds(getDoc(doc(verifiedOwnerDb, 'orders', 'ord_alice_1')));

    // 7. /orderTrackStates collection denies public listing & invalid hashes; grants access via valid tokenHash or owner
    await assertFails(getDocs(collection(guestDb, 'orderTrackStates')));
    await assertFails(getDoc(doc(guestDb, 'orderTrackStates', 'short_invalid_hash')));
    await assertSucceeds(getDoc(doc(guestDb, 'orderTrackStates', VALID_TOKEN_HASH)));
    await assertSucceeds(getDocs(collection(verifiedOwnerDb, 'orderTrackStates')));
  } finally {
    await testEnv.cleanup();
  }
}
`;
}
