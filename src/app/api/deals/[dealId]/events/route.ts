import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: { dealId: string } }
) {
  try {
    const body = await request.json();
    const { type, details, chipNumber, verifierNotes } = body;
    const { dealId } = params;

    if (!type) {
      return NextResponse.json({ error: 'Event type is required' }, { status: 400 });
    }

    const event = {
      id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      dealId,
      type,
      details: details || '',
      chipNumber: chipNumber || undefined,
      verifierNotes: verifierNotes || undefined,
      timestamp: Date.now(),
    };

    // In MVP, events are primarily managed client-side
    // This endpoint validates and returns structured event data
    return NextResponse.json(event);
  } catch (error) {
    console.error('Add event error:', error);
    return NextResponse.json({ error: 'Failed to add event' }, { status: 500 });
  }
}
