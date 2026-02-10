import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const firebaseToken = searchParams.get('firebase_token');
  const uid = searchParams.get('uid');

  if (!firebaseToken || !uid) {
    return NextResponse.redirect(new URL('/signin?error=missing_params', request.url));
  }

  // Redirect to set-session page with params
  const setSessionUrl = new URL('/auth/set-session', request.url);
  setSessionUrl.searchParams.set('firebase_token', firebaseToken);
  setSessionUrl.searchParams.set('uid', uid);

  return NextResponse.redirect(setSessionUrl);
}
