/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';

const PROJECT_ID = 'hardy-garage-1lvvl';
const OWNER_EMAIL = 'mima23om@gmail.com';
const OWNER_UID = 'owner_mima_uid';
const CLIENT_UID = 'client_customer_uid';
const OTHER_CLIENT_UID = 'other_customer_uid';

const buildValidStudioSettingsPayload = () => ({
  bakeryName: 'Mima Artisan Confectionery',
  tagline: 'Made with feeling. Finished with a little flair.',
  bankName: 'GTBank',
  accountNumber: '0123456789',
  accountName: 'Mima Artisan Confectionery',
  whatsappNumber: '+2348136945273',
  location: 'Port Harcourt',
  isBakeryOpen: true,
  updatedAt: serverTimestamp()
});

/**
 * Local security test verifying using @firebase/rules-unit-testing that:
 * 1. Public visitors & regular customers can read /settings/studio (read-only),
 *    while ONLY verified owner email 'mima23om@gmail.com' can create/update /settings/studio.
 * 2. Spoofed/unverified 'mima23om@gmail.com' accounts are denied (Email Spoofing guard).
 * 3. /orders/{orderId} reads/writes are isolated to owner or matching customerUid.
 * 4. /orderTrackStates/{tokenHash} blocks public listing and enforces tokenHash verification.
 */
export async function verifyStudioSettingsOwnerOnlyRules(): Promise<{
  passed: number;
  checks: string[];
}> {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules
    }
  });

  const checks: string[] = [];

  try {
    // Seed initial baseline documents without triggering rules
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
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
      await setDoc(doc(db, 'settings', 'studio'), buildValidStudioSettingsPayload());
      await setDoc(doc(db, 'orders', 'ord_client_1'), {
        id: 'ord_client_1',
        ownerUid: OWNER_UID,
        customerUid: CLIENT_UID,
        orderNumber: 'MIMA-TEST-01',
        customerName: 'Amaka Test',
        customerPhone: '08012345678',
        scheduledDate: '2026-11-21',
        status: 'pending',
        orderCategory: 'baked_goods',
        total: 15000,
        specificationGenerated: false,
        updatedAt: serverTimestamp()
      });
    });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const regularClientDb = testEnv
      .authenticatedContext(CLIENT_UID, {
        email: 'regular.client@example.com',
        email_verified: true
      })
      .firestore();
    const otherClientDb = testEnv
      .authenticatedContext(OTHER_CLIENT_UID, {
        email: 'stranger@example.com',
        email_verified: true
      })
      .firestore();
    const spoofedUnverifiedOwnerDb = testEnv
      .authenticatedContext('spoof_uid', {
        email: OWNER_EMAIL,
        email_verified: false
      })
      .firestore();
    const verifiedOwnerDb = testEnv
      .authenticatedContext(OWNER_UID, {
        email: OWNER_EMAIL,
        email_verified: true
      })
      .firestore();

    // 1. Public visitor can read /settings/studio (read-only)
    await assertSucceeds(getDoc(doc(unauthDb, 'settings', 'studio')));
    checks.push('Public visitor can read /settings/studio');

    // 2. Public visitor cannot modify or delete /settings/studio
    await assertFails(
      updateDoc(doc(unauthDb, 'settings', 'studio'), {
        isBakeryOpen: false,
        updatedAt: serverTimestamp()
      })
    );
    checks.push('Unauthenticated visitor denied write to /settings/studio');

    // 3. Regular authenticated client cannot modify /settings/studio
    await assertFails(
      setDoc(doc(regularClientDb, 'settings', 'studio'), buildValidStudioSettingsPayload())
    );
    checks.push('Regular authenticated user denied write to /settings/studio');

    // 4. Unverified spoofed mima23om@gmail.com account cannot modify /settings/studio
    await assertFails(
      setDoc(doc(spoofedUnverifiedOwnerDb, 'settings', 'studio'), buildValidStudioSettingsPayload())
    );
    checks.push('Unverified email spoof denied write to /settings/studio');

    // 5. Verified owner email 'mima23om@gmail.com' CAN modify /settings/studio
    await assertSucceeds(
      setDoc(doc(verifiedOwnerDb, 'settings', 'studio'), {
        ...buildValidStudioSettingsPayload(),
        isBakeryOpen: false
      })
    );
    checks.push(`Verified owner (${OWNER_EMAIL}) allowed write to /settings/studio`);

    // 6. Shadow/ghost field injection rejected even for owner
    await assertFails(
      setDoc(doc(verifiedOwnerDb, 'settings', 'studio'), {
        ...buildValidStudioSettingsPayload(),
        ghostAdminOverride: true
      })
    );
    checks.push('Shadow field rejected on /settings/studio');

    // 7. /orders/{orderId} accessible to matching customerUid & owner, denied to other users
    await assertSucceeds(getDoc(doc(regularClientDb, 'orders', 'ord_client_1')));
    await assertSucceeds(getDoc(doc(verifiedOwnerDb, 'orders', 'ord_client_1')));
    await assertFails(getDoc(doc(otherClientDb, 'orders', 'ord_client_1')));
    await assertFails(getDoc(doc(unauthDb, 'orders', 'ord_client_1')));
    await assertSucceeds(
      getDocs(query(collection(regularClientDb, 'orders'), where('customerUid', '==', CLIENT_UID)))
    );
    checks.push('/orders/{orderId} isolated strictly to owner and matching customerUid');

    // 8. /orderTrackStates public listing denied & non-SHA256 key denied
    await assertFails(getDocs(collection(unauthDb, 'orderTrackStates')));
    await assertFails(getDocs(collection(regularClientDb, 'orderTrackStates')));
    await assertFails(getDoc(doc(unauthDb, 'orderTrackStates', 'short_invalid_token')));
    checks.push('/orderTrackStates public listing and invalid tokenHash rejected');

    return { passed: checks.length, checks };
  } finally {
    await testEnv.cleanup();
  }
}

// Allow direct CLI execution via `npm run test:rules` (when Firestore Emulator is running)
const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('firestore.rules.test');

if (isDirectRun) {
  verifyStudioSettingsOwnerOnlyRules()
    .then((res) => {
      console.log(`Passed ${res.passed} Firestore rules assertions:`);
      res.checks.forEach((c) => console.log(`  - ${c}`));
    })
    .catch((err) => {
      console.error('Firestore rules test failed:', err);
      process.exit(1);
    });
}
