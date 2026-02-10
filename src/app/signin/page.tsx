'use client';

import { useEffect } from 'react';
import { HUB_LOGIN_URL, APP_SLUG } from '@/lib/firebase/config';

export default function SignInPage() {
  useEffect(() => {
    const returnUrl = typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : 'https://adopt-verify.vercel.app/auth/callback';

    const loginUrl = `${HUB_LOGIN_URL}?app=${APP_SLUG}&return_url=${encodeURIComponent(returnUrl)}`;
    window.location.href = loginUrl;
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-400 mx-auto mb-4"></div>
        <p className="text-purple-200 text-lg">Redirecting to sign in...</p>
      </div>
    </div>
  );
}
