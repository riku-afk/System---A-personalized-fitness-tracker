import { getDocs, limit, query, writeBatch, type Query } from 'firebase/firestore';

import { db } from '@/lib/firebase';

/** A write batch holds 500 operations; stay under it. */
const CHUNK = 400;

/**
 * Deletes every document a query or collection returns, a chunk at a time.
 * Safe to run again after a failure: it simply deletes what is left.
 */
export async function deleteAllDocs(source: Query): Promise<void> {
  for (;;) {
    const snapshot = await getDocs(query(source, limit(CHUNK)));
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((document) => batch.delete(document.ref));
    await batch.commit();
    if (snapshot.size < CHUNK) return;
  }
}
