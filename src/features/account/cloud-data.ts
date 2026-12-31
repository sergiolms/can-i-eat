import { same } from '../../shared/lib/equality';
import {
  doc,
  getFirestore,
  connectFirestoreEmulator,
  runTransaction,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore/lite';
import { auth, firebaseApp } from './firebase-auth';
import { USE_FIREBASE_EMULATOR } from './firebase-config';
import { emptyData, mergeData, type AccountData } from './account-data';
import { encodeSnapshot, decodeSnapshot } from './snapshot';
const db = getFirestore(firebaseApp);
if (USE_FIREBASE_EMULATOR) connectFirestoreEmulator(db, '127.0.0.1', 8080);
export const collectionName = 'cie_private_v1';
function ownerRef(uid: string) {
  if (auth.currentUser?.uid !== uid) throw new Error('La sesión ha cambiado.');
  return doc(db, collectionName, uid);
}
/** An atomic merge prevents concurrent devices from overwriting unrelated edits. */
export async function syncRemote(uid: string, local: AccountData, base: AccountData | null) {
  const ref = ownerRef(uid);
  return runTransaction(
    db,
    async (transaction) => {
      const snap = await transaction.get(ref);
      const remote = snap.exists() ? decodeSnapshot(snap.data()) : emptyData();
      const merged = mergeData(local, remote, base || emptyData());
      if (!same(merged, remote))
        transaction.set(ref, { ...encodeSnapshot(merged), updatedAt: serverTimestamp() });
      return merged;
    },
    { maxAttempts: 3 }
  );
}
export async function deleteRemote(uid: string) {
  await deleteDoc(ownerRef(uid));
}
