import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { firebaseConfig, APP_SLUG, COLLECTIONS } from './config';

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

export { app, db };

// Types
export interface UserInfo {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  [key: string]: unknown;
}

// Get current user from localStorage
export function getCurrentUser(): UserInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem('user_info');
    if (!stored) return null;
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

// Track login per therobots.io guide
export async function trackLogin(user: UserInfo): Promise<void> {
  try {
    const loginDocId = `${APP_SLUG}_${user.uid}`;
    await setDoc(doc(db, COLLECTIONS.logins, loginDocId), {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      app: APP_SLUG,
      lastLogin: serverTimestamp(),
    }, { merge: true });

    // Also update global users collection
    await setDoc(doc(db, COLLECTIONS.globalUsers, user.uid), {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      lastApp: APP_SLUG,
      lastSeen: serverTimestamp(),
    }, { merge: true });
  } catch (error) {
    console.error('Error tracking login:', error);
  }
}

// Migrate localStorage data to Firestore
export async function migrateLocalDataToFirestore(uid: string): Promise<void> {
  try {
    // Migrate scans
    const scans = JSON.parse(localStorage.getItem('av_scans') || '[]');
    if (scans.length > 0) {
      const userDocRef = doc(db, COLLECTIONS.userProgress, uid);
      await setDoc(userDocRef, { scans, migratedAt: serverTimestamp() }, { merge: true });
    }

    // Migrate training progress
    const trainingProgress = JSON.parse(localStorage.getItem('av_training_progress') || '{}');
    if (Object.keys(trainingProgress).length > 0) {
      const progressRef = doc(db, COLLECTIONS.userProgress, uid);
      await setDoc(progressRef, { trainingProgress, migratedAt: serverTimestamp() }, { merge: true });
    }

    // Migrate deals
    const deals = JSON.parse(localStorage.getItem('av_deals') || '[]');
    for (const deal of deals) {
      if (deal.id) {
        const dealRef = doc(db, COLLECTIONS.deals, deal.id);
        await setDoc(dealRef, { ...deal, uid, migratedAt: serverTimestamp() }, { merge: true });
      }
    }

    // Mark as migrated
    localStorage.setItem('av_migrated', 'true');
  } catch (error) {
    console.error('Error migrating data:', error);
  }
}

// Firestore helpers for deals
export async function createDealInFirestore(deal: Record<string, unknown>): Promise<void> {
  const dealRef = doc(db, COLLECTIONS.deals, deal.id as string);
  await setDoc(dealRef, {
    ...deal,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getDealFromFirestore(dealId: string): Promise<Record<string, unknown> | null> {
  const dealRef = doc(db, COLLECTIONS.deals, dealId);
  const snap = await getDoc(dealRef);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateDealInFirestore(dealId: string, data: Record<string, unknown>): Promise<void> {
  const dealRef = doc(db, COLLECTIONS.deals, dealId);
  await updateDoc(dealRef, { ...data, updatedAt: serverTimestamp() });
}

export async function addDealEvent(dealId: string, event: Record<string, unknown>): Promise<void> {
  const eventId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const eventRef = doc(db, COLLECTIONS.deals, dealId, 'events', eventId);
  await setDoc(eventRef, {
    ...event,
    createdAt: serverTimestamp(),
  });
}

export async function getDealEvents(dealId: string): Promise<Record<string, unknown>[]> {
  const eventsRef = collection(db, COLLECTIONS.deals, dealId, 'events');
  const snap = await getDocs(eventsRef);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getUserDeals(uid: string): Promise<Record<string, unknown>[]> {
  const dealsRef = collection(db, COLLECTIONS.deals);
  const q = query(dealsRef, where('uid', '==', uid), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// Save user progress to Firestore
export async function saveUserProgress(uid: string, data: Record<string, unknown>): Promise<void> {
  const ref = doc(db, COLLECTIONS.userProgress, uid);
  await setDoc(ref, { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function getUserProgress(uid: string): Promise<Record<string, unknown> | null> {
  const ref = doc(db, COLLECTIONS.userProgress, uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

// Subscription helpers (for Stripe webhook)
export async function updateSubscription(id: string, data: Record<string, unknown>): Promise<void> {
  const ref = doc(db, COLLECTIONS.subscriptions, id);
  await setDoc(ref, { ...data, updatedAt: serverTimestamp() }, { merge: true });
}
