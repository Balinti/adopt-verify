import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSecretKey) {
    return NextResponse.json({ error: 'Stripe not configured' }, { status: 503 });
  }

  try {
    const Stripe = (await import('stripe')).default;
    const stripe = new Stripe(stripeSecretKey, { apiVersion: '2026-01-28.clover' as const });

    const rawBody = await request.text();
    let event;

    if (webhookSecret) {
      const signature = request.headers.get('stripe-signature');
      if (!signature) {
        return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 });
      }
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      } catch (err: unknown) {
        console.error('Webhook signature verification failed:', (err as Error).message);
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
      }
    } else {
      // No webhook secret - parse event directly (development mode)
      event = JSON.parse(rawBody);
      console.warn('STRIPE_WEBHOOK_SECRET not set - skipping signature verification');
    }

    // Handle events
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const { dealId, app_name } = session.metadata || {};

        if (app_name !== 'adopt-verify') {
          // Not our app's event
          break;
        }

        console.log(`Payment completed for deal ${dealId}`, {
          paymentIntent: session.payment_intent,
          amount: session.amount_total,
          customerId: session.customer,
        });

        // In production, update Firestore deal status
        // For MVP, client polls or checks payment status
        // Optionally update Firestore:
        try {
          const { initializeApp, getApps, getApp } = await import('firebase/app');
          const { getFirestore, doc, updateDoc, setDoc, serverTimestamp } = await import('firebase/firestore');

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

          if (dealId) {
            await updateDoc(doc(db, `apps/adopt-verify/deals/${dealId}`), {
              paymentStatus: 'paid',
              paymentSessionId: session.id,
              paymentIntent: session.payment_intent,
              updatedAt: serverTimestamp(),
            }).catch(() => {
              // Deal may not exist in Firestore yet (localStorage-only deal)
              console.log('Deal not found in Firestore, skipping update');
            });
          }

          // Update subscriptions collection for tracking
          const subId = session.customer || session.id;
          await setDoc(doc(db, `apps/adopt-verify/subscriptions/${subId}`), {
            sessionId: session.id,
            dealId,
            status: 'paid',
            amount: session.amount_total,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        } catch (fbError) {
          console.error('Firestore update failed (non-critical):', fbError);
        }

        break;
      }

      case 'customer.subscription.updated': {
        // Handle subscription updates gracefully (no-op for MVP one-time payments)
        const subscription = event.data.object;
        console.log('Subscription updated (no-op for MVP):', subscription.id);
        break;
      }

      case 'customer.subscription.deleted': {
        // Handle subscription deletion gracefully (no-op for MVP)
        const subscription = event.data.object;
        console.log('Subscription deleted (no-op for MVP):', subscription.id);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error: unknown) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
