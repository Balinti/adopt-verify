import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    return NextResponse.json(
      { error: 'Payments unavailable in this deployment. Stripe is not configured.' },
      { status: 503 }
    );
  }

  try {
    const Stripe = (await import('stripe')).default;
    const stripe = new Stripe(stripeSecretKey, { apiVersion: '2026-01-28.clover' as const });

    const body = await request.json();
    const { paymentIntentId, chargeId, sessionId, dealId, reason } = body;

    // Need at least one identifier
    if (!paymentIntentId && !chargeId && !sessionId) {
      return NextResponse.json(
        { error: 'Provide paymentIntentId, chargeId, or sessionId' },
        { status: 400 }
      );
    }

    const refundParams: Record<string, string | Record<string, string>> = {};

    if (paymentIntentId) {
      refundParams.payment_intent = paymentIntentId;
    } else if (chargeId) {
      refundParams.charge = chargeId;
    } else if (sessionId) {
      // Look up the session to get the payment intent
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_intent) {
        refundParams.payment_intent = session.payment_intent as string;
      } else {
        return NextResponse.json({ error: 'No payment found for this session' }, { status: 400 });
      }
    }

    if (reason) {
      refundParams.reason = reason; // 'requested_by_customer' | 'duplicate' | 'fraudulent'
    }

    refundParams.metadata = {
      app_name: 'adopt-verify',
      dealId: dealId || 'unknown',
    };

    const refund = await stripe.refunds.create(refundParams);

    // Update Firestore if possible
    if (dealId) {
      try {
        const { initializeApp, getApps, getApp } = await import('firebase/app');
        const { getFirestore, doc, updateDoc, serverTimestamp } = await import('firebase/firestore');

        const firebaseConfig = {
          apiKey: "AIzaSyDRG8LMVxEPrHGYOVRaJQiVbVfSBx0ELZY",
          authDomain: "therobots-io.firebaseapp.com",
          projectId: "therobots-io",
          storageBucket: "therobots-io.firebasestorage.app",
          messagingSenderId: "225581681939",
          appId: "1:225581681939:web:YOUR_APP_ID"
        };

        const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
        const db = getFirestore(app);

        await updateDoc(doc(db, `apps/adopt-verify/deals/${dealId}`), {
          paymentStatus: 'refunded',
          refundId: refund.id,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } catch (fbError) {
        console.error('Firestore refund update failed (non-critical):', fbError);
      }
    }

    return NextResponse.json({
      success: true,
      refundId: refund.id,
      status: refund.status,
      amount: refund.amount,
    });
  } catch (error: unknown) {
    console.error('Refund error:', error);
    return NextResponse.json(
      { error: (error as Error).message || 'Refund failed' },
      { status: 500 }
    );
  }
}
