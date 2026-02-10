import { NextRequest, NextResponse } from 'next/server';

// Deals API - create and list deals
// In MVP, deals are primarily localStorage-based with optional Firestore sync

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, amount, petDescription, sellerContact, meetupLocation, meetupWindow, partnerId, uid } = body;

    if (!id || !amount || !petDescription) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Generate verification code
    const verificationCode = Math.random().toString().slice(2, 8);

    const deal = {
      id,
      amount: Number(amount),
      petDescription,
      sellerContact: sellerContact || '',
      meetupLocation: meetupLocation || '',
      meetupWindow: meetupWindow || '',
      partnerId: partnerId || '',
      status: 'created',
      paymentStatus: 'none',
      verificationCode,
      uid: uid || null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      events: [{ type: 'created', timestamp: Date.now(), details: 'Deal created' }],
    };

    // If Firebase admin is configured, save to Firestore
    // For MVP, client handles Firestore writes directly
    // This endpoint primarily validates and returns the structured deal

    return NextResponse.json(deal);
  } catch (error) {
    console.error('Create deal error:', error);
    return NextResponse.json({ error: 'Failed to create deal' }, { status: 500 });
  }
}

export async function GET() {
  // In MVP, deals are fetched from localStorage on client
  // This endpoint is a placeholder for future server-side deal listing
  return NextResponse.json({
    message: 'Deals are stored locally in MVP. Sign in to sync with cloud storage.',
    deals: [],
  });
}
