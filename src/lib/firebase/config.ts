// Firebase configuration for adopt-verify
// Following therobots.io Firebase App Integration Guide

export const firebaseConfig = {
  apiKey: "AIzaSyDRG8LMVxEPrHGYOVRaJQiVbVfSBx0ELZY",
  authDomain: "therobots-io.firebaseapp.com",
  projectId: "therobots-io",
  storageBucket: "therobots-io.firebasestorage.app",
  messagingSenderId: "225581681939",
  appId: "1:225581681939:web:YOUR_APP_ID"
};

export const APP_SLUG = 'adopt-verify';

export const COLLECTIONS = {
  // App-specific collections under /apps/adopt-verify/
  deals: `apps/${APP_SLUG}/deals`,
  partners: `apps/${APP_SLUG}/partners`,
  userProgress: `apps/${APP_SLUG}/userProgress`,
  subscriptions: `apps/${APP_SLUG}/subscriptions`,
  users: `apps/${APP_SLUG}/users`,
  // Shared collections
  logins: 'logins',
  globalUsers: 'users',
  feedback: 'feedback',
} as const;

export const HUB_LOGIN_URL = 'https://therobots.io/auth/login.html';
export const APP_RETURN_URL = typeof window !== 'undefined'
  ? `${window.location.origin}/auth/callback`
  : 'https://adopt-verify.vercel.app/auth/callback';
