'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { trackLogin, migrateLocalDataToFirestore } from '@/lib/firebase/client';

function decodeJWT(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function SetSessionInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState('Setting up your session...');

  useEffect(() => {
    async function setup() {
      const firebaseToken = searchParams.get('firebase_token');
      const uid = searchParams.get('uid');

      if (!firebaseToken || !uid) {
        setStatus('Missing authentication parameters. Redirecting...');
        setTimeout(() => router.push('/signin'), 2000);
        return;
      }

      try {
        // Decode JWT to get user info
        const decoded = decodeJWT(firebaseToken);
        const userInfo = {
          uid,
          email: (decoded?.email as string) || '',
          displayName: (decoded?.name as string) || '',
          photoURL: (decoded?.picture as string) || '',
          token: firebaseToken,
        };

        // Store in localStorage
        localStorage.setItem('user_info', JSON.stringify(userInfo));

        setStatus('Tracking login...');
        await trackLogin(userInfo);

        setStatus('Migrating your data...');
        await migrateLocalDataToFirestore(uid);

        setStatus('All set! Redirecting...');
        router.push('/app/scam-signal');
      } catch (error) {
        console.error('Session setup error:', error);
        setStatus('Session setup failed. Redirecting...');
        setTimeout(() => router.push('/'), 2000);
      }
    }

    setup();
  }, [searchParams, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-400 mx-auto mb-4"></div>
        <p className="text-purple-200 text-lg">{status}</p>
      </div>
    </div>
  );
}

import { Suspense } from 'react';

export default function SetSessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-400 mx-auto"></div>
      </div>
    }>
      <SetSessionInner />
    </Suspense>
  );
}
