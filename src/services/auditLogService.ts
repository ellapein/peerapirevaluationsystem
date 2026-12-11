import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

const toDate = (v) => (v instanceof Timestamp ? v.toDate() : null);

const toAuditLog = (id, d) => ({
  id,
  action: String(d.action ?? ''),
  category: String(d.category ?? 'account'),
  actorId: String(d.actorId ?? ''),
  actorName: String(d.actorName ?? 'User'),
  actorRole: d.actorRole === 'adviser' ? 'adviser' : 'student',
  adviserId: String(d.adviserId ?? ''),
  teamId: d.teamId ? String(d.teamId) : null,
  term: d.term === 'Midterm' || d.term === 'Final' ? d.term : null,
  targetId: d.targetId ? String(d.targetId) : null,
  targetLabel: d.targetLabel ? String(d.targetLabel) : null,
  details: String(d.details ?? ''),
  createdAt: toDate(d.createdAt),
});

const clampStr = (value, max) => {
  const s = String(value ?? '').trim();
  return s ? s.slice(0, max) : null;
};

/**
 * Appends an immutable entry to `auditLogs` enforcing firebase-blueprint.json boundaries.
 */
export async function recordAuditLog(input) {
  const currentUid = auth.currentUser?.uid ?? '';
  const actorId = input.actorId || currentUid;
  if (!actorId) return null;

  const teamId = input.teamId ? String(input.teamId).trim().toUpperCase().slice(0, 20) : null;
  let adviserId = input.adviserId ? String(input.adviserId).trim() : '';

  if (!adviserId && teamId) {
    const teamSnap = await getDoc(doc(db, 'teams', teamId));
    if (teamSnap.exists()) {
      adviserId = String(teamSnap.data().adviserId ?? '');
    }
  }

  if (!adviserId) return null;

  const ref = doc(collection(db, 'auditLogs'));
  const actorName = clampStr(input.actorName, 100) || auth.currentUser?.displayName || 'PeerApirEval User';
  const details = clampStr(input.details, 300) || 'Recorded system change.';
  const normalizedDetails = details.length < 3 ? `${details} log`.slice(0, 300) : details;

  const payload = {
    action: input.action,
    category: input.category,
    actorId,
    actorName,
    actorRole: input.actorRole === 'adviser' ? 'adviser' : 'student',
    adviserId,
    teamId,
    term: input.term === 'Midterm' || input.term === 'Final' ? input.term : null,
    targetId: clampStr(input.targetId, 254),
    targetLabel: clampStr(input.targetLabel, 200),
    details: normalizedDetails,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${ref.id}`);
  }
}

/**
 * Best-effort wrapper so audit recording never blocks or breaks a primary user action.
 */
export async function recordAuditLogSafe(input) {
  try {
    return await recordAuditLog(input);
  } catch (err) {
    console.warn('Audit log write skipped:', err?.message ?? err);
    return null;
  }
}

/** READ (adviser only) – chronological audit logs scoped to the signed-in adviser. */
export async function listAuditLogsForAdviser(adviserId, options) {
  const path = 'auditLogs';
  const q = query(collection(db, 'auditLogs'), where('adviserId', '==', adviserId));
  try {
    const snap = options?.fromServer
      ? await getDocsFromServer(q).catch((err) => {
          if (err?.code === 'unavailable') return getDocs(q);
          throw err;
        })
      : await getDocs(q);
    return snap.docs
      .map((d) => toAuditLog(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/** REAL-TIME subscription (adviser only) – audit logs scoped to the signed-in adviser. */
export function subscribeAuditLogsForAdviser(adviserId, onData, onError) {
  const path = 'auditLogs';
  return onSnapshot(
    query(collection(db, 'auditLogs'), where('adviserId', '==', adviserId)),
    (snap) => {
      const list = snap.docs
        .map((d) => toAuditLog(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}
