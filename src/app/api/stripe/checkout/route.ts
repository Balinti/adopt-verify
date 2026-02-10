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
    const { dealId, amount, petDescription } = body;

    if (!dealId || !amount) {
      return NextResponse.json({ error: 'dealId and amount are required' }, { status: 400 });
    }

    // Protection fee is tiered by deal amount
    const dealAmount = Number(amount);
    let protectionFee: number;
    if (dealAmount <= 200) {
      protectionFee = 999; // $9.99
    } else if (dealAmount <= 500) {
      protectionFee = 1999; // $19.99
    } else if (dealAmount <= 1000) {
      protectionFee = 2999; // $29.99
    } else {
      protectionFee = 4999; // $49.99
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://adopt-verify.vercel.app';

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'AdoptVerify Protection Fee',
              description: `Protected checkout for: ${petDescription || 'Pet adoption deal'}. This is a protection service fee, not escrow. Payment hold rules are simulated in MVP.`,
            },
            unit_amount: protectionFee,
          },
          quantity: 1,
        },
      ],
      metadata: {
        app_name: 'adopt-verify',
        dealId,
        dealAmount: String(dealAmount),
      },
      success_url: `${appUrl}/app/deal/${dealId}?payment=success`,
      cancel_url: `${appUrl}/app/deal/${dealId}?payment=cancelled`,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (error: unknown) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json(
      { error: (error as Error).message || 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
