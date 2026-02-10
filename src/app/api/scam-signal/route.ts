import { NextRequest, NextResponse } from 'next/server';

// Server-side scam signal analysis
// Uses deterministic heuristics; optionally enhanced with LLM if OPENAI_API_KEY exists

interface Flag {
  id: string;
  title: string;
  evidence: string;
  explanation: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

const RULES: Array<{
  id: string;
  title: string;
  patterns: RegExp[];
  explanation: string;
  severity: Flag['severity'];
  score: number;
}> = [
  {
    id: 'shipping_only',
    title: 'Shipping-Only Arrangement',
    patterns: [
      /\b(ship|shipping|deliver|delivery|send.*(?:puppy|kitten|dog|cat|pet))\b/i,
      /\b(can'?t meet|cannot meet|unable to meet|no meet)/i,
      /\b(out of (?:state|town|country)|relocat|military deploy)/i,
    ],
    explanation: 'Legitimate rehoming almost always involves an in-person meeting. Shipping-only arrangements are a major red flag.',
    severity: 'critical',
    score: 25,
  },
  {
    id: 'deposit_pressure',
    title: 'Deposit/Payment Pressure',
    patterns: [
      /\b(deposit|hold fee|reservation fee|booking fee)\b/i,
      /\b(send money|wire|western union|moneygram)\b/i,
      /\b(zelle|cashapp|cash\s*app|venmo|paypal.*friend)/i,
      /\b(pay now|pay today|payment first|money first)\b/i,
    ],
    explanation: 'Requesting deposits or specific payment methods (especially wire transfers, gift cards) before meeting is a common scam tactic.',
    severity: 'critical',
    score: 25,
  },
  {
    id: 'urgency',
    title: 'Urgency/Pressure Tactics',
    patterns: [
      /\b(must go today|need gone|must rehome.*(?:today|now|asap|immediately))\b/i,
      /\b(first come first served|won'?t last|going fast)\b/i,
      /\b(emergency|moving tomorrow|being put down|euthaniz)\b/i,
      /\b(last chance|only.*(?:hours|day) left|deadline)\b/i,
    ],
    explanation: 'Creating artificial urgency pressures buyers into acting without proper verification.',
    severity: 'high',
    score: 20,
  },
  {
    id: 'fake_rescue',
    title: 'Suspicious Rescue/Charity Claims',
    patterns: [
      /\b(501c3|tax deduct|rescue fee|adoption fee.*(?:\$\d{1,2}\b|free))\b/i,
      /\b(donation|charitable|non-?profit.*(?:fee|payment))\b/i,
    ],
    explanation: 'Fake rescue organizations use charity language to create false trust. Verify the organization independently.',
    severity: 'high',
    score: 15,
  },
  {
    id: 'payment_off_platform',
    title: 'Payment Off-Platform',
    patterns: [
      /\b(pay outside|don'?t use (?:the )?(?:site|app|platform))\b/i,
      /\b(gift card|bitcoin|crypto|btc)\b/i,
      /\b(direct payment|bank transfer|wire transfer)\b/i,
    ],
    explanation: 'Requesting payment through untraceable methods or outside the platform removes buyer protection.',
    severity: 'critical',
    score: 25,
  },
  {
    id: 'too_cheap',
    title: 'Suspiciously Low Price',
    patterns: [
      /\b(free|(?:\$\d{1,2})\b.*(?:purebred|akc|ckc|pedigree|champion))/i,
      /\b(?:purebred|akc|registered|pedigree).*(?:\$(?:[1-9]\d?|1\d{2}|2[0-4]\d|250)\b)/i,
    ],
    explanation: 'Purebred or registered animals at extremely low prices are often used as bait in scams.',
    severity: 'high',
    score: 15,
  },
  {
    id: 'no_video',
    title: 'Refuses Video/Live Proof',
    patterns: [
      /\b(no video|can'?t video|won'?t video|photos only|pics on request only)\b/i,
      /\b(can'?t facetime|no facetime|won'?t facetime|no live)\b/i,
    ],
    explanation: 'Refusing to provide live video or video calls suggests the seller may not have the actual animal.',
    severity: 'high',
    score: 15,
  },
  {
    id: 'emotional_manipulation',
    title: 'Emotional Manipulation',
    patterns: [
      /\b(sick owner|owner passed|owner died|passed away|terminal|cancer)\b/i,
      /\b(break(?:ing)? my heart|tears|crying|devastated|heartbreak)\b/i,
      /\b(rescue.*from.*(?:abuse|neglect|streets)|saved.*(?:life|from death))\b/i,
    ],
    explanation: 'Excessive emotional appeals are designed to bypass rational evaluation of the transaction.',
    severity: 'medium',
    score: 10,
  },
  {
    id: 'inconsistent_location',
    title: 'Location Inconsistency',
    patterns: [
      /\b(currently in|located in|i'?m in)\b.*\b(but|however|though)\b/i,
      /\b(another (?:state|city|country))\b/i,
    ],
    explanation: 'Inconsistent or vague location information suggests the seller may not be who they claim.',
    severity: 'medium',
    score: 10,
  },
  {
    id: 'generic_red_flags',
    title: 'Generic Warning Signs',
    patterns: [
      /[A-Z]{10,}/,
      /!{3,}/,
      /\b(guaranteed|100%|no questions asked)\b/i,
    ],
    explanation: 'Excessive capitalization, exclamation marks, or unrealistic guarantees are common in scam listings.',
    severity: 'low',
    score: 5,
  },
];

function analyzeTextServer(text: string) {
  const flags: Flag[] = [];
  let totalScore = 0;

  for (const rule of RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern);
      if (match) {
        flags.push({
          id: rule.id,
          title: rule.title,
          evidence: match[0],
          explanation: rule.explanation,
          severity: rule.severity,
        });
        totalScore += rule.score;
        break; // Only count each rule once
      }
    }
  }

  const riskScore = Math.min(totalScore, 100);
  const riskLevel = riskScore <= 30 ? 'low' : riskScore <= 60 ? 'medium' : 'high';

  const recommendedActions = [];
  if (riskLevel === 'high') {
    recommendedActions.push('Do NOT send any money or deposits');
    recommendedActions.push('Report this listing to the platform');
    recommendedActions.push('Do not share personal information');
  }
  if (riskLevel === 'medium' || riskLevel === 'high') {
    recommendedActions.push('Request a live video call with the animal');
    recommendedActions.push('Insist on meeting in person at a public location');
    recommendedActions.push('Verify the seller\'s identity independently');
  }
  recommendedActions.push('Use AdoptVerify\'s Protected Checkout for the transaction');
  recommendedActions.push('Meet at a verified partner location for handoff');

  return {
    riskScore,
    riskLevel,
    flags,
    recommendedActions,
    summary: riskLevel === 'low'
      ? 'This listing shows few red flags, but always exercise caution.'
      : riskLevel === 'medium'
      ? 'Some concerning signals detected. Proceed with additional verification steps.'
      : 'Multiple high-risk signals detected. This listing shows strong indicators of a potential scam.',
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }

    if (text.length > 10000) {
      return NextResponse.json({ error: 'Text too long (max 10000 characters)' }, { status: 400 });
    }

    const result = analyzeTextServer(text);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Scam signal analysis error:', error);
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}
