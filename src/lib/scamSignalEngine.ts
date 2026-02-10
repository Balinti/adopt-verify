// ============================================================================
// Scam Signal Analysis Engine
// Deterministic heuristic parser (regex + scoring) that analyzes pet listing
// and DM text for scam signals.
// ============================================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RiskLevel = 'low' | 'medium' | 'high';
export type Severity = 'low' | 'medium' | 'high' | 'critical';

export interface ScamFlag {
  id: string;
  title: string;
  evidence: string;
  explanation: string;
  severity: Severity;
}

export interface SafeReplyTemplate {
  id: string;
  title: string;
  text: string;
}

export interface ScamAnalysisResult {
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  flags: ScamFlag[];
  recommendedActions: string[];
  safeReplyTemplates: SafeReplyTemplate[];
  summary: string;
}

// ---------------------------------------------------------------------------
// Detection Rule Definitions
// ---------------------------------------------------------------------------

interface DetectionRule {
  id: string;
  category: string;
  title: string;
  patterns: RegExp[];
  baseScore: number;
  severity: Severity;
  explanation: string;
  /** Optional custom matcher for rules that need logic beyond simple regex */
  customMatcher?: (text: string) => string | null;
}

// Purebred keywords used by the "too-cheap purebred" rule
const PUREBRED_KEYWORDS = [
  'french bulldog', 'frenchie', 'english bulldog', 'bulldog',
  'golden retriever', 'labrador', 'german shepherd', 'husky',
  'siberian husky', 'pomeranian', 'poodle', 'toy poodle',
  'maltese', 'shih tzu', 'yorkshire terrier', 'yorkie',
  'cavalier king charles', 'bernese mountain', 'rottweiler',
  'doberman', 'great dane', 'samoyed', 'chow chow',
  'akita', 'shiba inu', 'corgi', 'pembroke welsh corgi',
  'australian shepherd', 'border collie', 'beagle',
  'dachshund', 'boxer', 'miniature schnauzer',
  'cocker spaniel', 'boston terrier', 'pug',
  'sphynx', 'bengal', 'maine coon', 'ragdoll', 'persian',
  'british shorthair', 'scottish fold', 'siamese', 'savannah cat',
  'purebred', 'pure bred', 'akc registered', 'akc', 'ckc registered',
  'pedigree', 'champion bloodline', 'champion line',
];

const DETECTION_RULES: DetectionRule[] = [
  // -----------------------------------------------------------------------
  // 1. Shipping-only scams
  // -----------------------------------------------------------------------
  {
    id: 'shipping-only',
    category: 'shipping',
    title: 'Shipping-only arrangement',
    patterns: [
      /\bship(?:ping|ped)?\s+(?:the\s+)?(?:puppy|kitten|dog|cat|pet|animal|him|her)\b/i,
      /\bdeliver(?:y|ed)?\s+(?:to\s+)?(?:your\s+)?(?:door(?:step)?|home|address)\b/i,
      /\bcan'?t\s+meet\b/i,
      /\bunable\s+to\s+meet\b/i,
      /\bout\s+of\s+(?:state|town|the\s+country)\b/i,
      /\brelocat(?:ing|ed|ion)\b/i,
      /\bmilitary\s+deploy(?:ment|ed)\b/i,
      /\bwill\s+ship\b/i,
      /\bship\s+(?:nationwide|anywhere|worldwide)\b/i,
      /\bflying?\s+(?:the\s+)?(?:puppy|kitten|dog|cat|pet)\s+(?:out|to\s+you)\b/i,
      /\btransport(?:ation)?\s+(?:fee|cost|arrange)/i,
    ],
    baseScore: 20,
    severity: 'high',
    explanation:
      'Legitimate sellers and rescues almost always require in-person meetings. Shipping-only arrangements are a top indicator of pet scams where the animal may not exist.',
  },

  // -----------------------------------------------------------------------
  // 2. Deposit pressure
  // -----------------------------------------------------------------------
  {
    id: 'deposit-pressure',
    category: 'payment',
    title: 'Upfront deposit or payment pressure',
    patterns: [
      /\b(?:send|pay|make)\s+(?:a\s+)?deposit\b/i,
      /\bhold(?:ing)?\s+fee\b/i,
      /\breservation\s+fee\b/i,
      /\bsend\s+(?:the\s+)?money\s+(?:now|today|asap|immediately|first)\b/i,
      /\bwestern\s+union\b/i,
      /\bwire\s+(?:transfer|the\s+money|funds)\b/i,
      /\b(?:zelle|cashapp|cash\s+app)\b/i,
      /\bvenmo\s+(?:me|before|first|now)\b/i,
      /\bpay(?:ment)?\s+(?:upfront|up\s+front|in\s+advance)\b/i,
      /\bnon[\s-]?refundable\s+(?:deposit|fee|payment)\b/i,
      /\bsecure\s+(?:the\s+)?(?:puppy|kitten|dog|cat|pet)\s+(?:with|by)\s+(?:a\s+)?(?:deposit|payment)\b/i,
    ],
    baseScore: 25,
    severity: 'critical',
    explanation:
      'Demanding deposits or payments through untraceable methods (wire transfers, gift cards, peer-to-peer apps) before meeting the animal is the most common pet scam tactic.',
  },

  // -----------------------------------------------------------------------
  // 3. Fake rescue/charity
  // -----------------------------------------------------------------------
  {
    id: 'fake-rescue',
    category: 'identity',
    title: 'Potentially fake rescue or charity',
    patterns: [
      /\brescue\s+fee\b/i,
      /\b501\s*c\s*3\b/i,
      /\btax[\s-]?deductible\s+(?:donation|adoption|fee)\b/i,
      /\bdonation\s+(?:of|starting\s+at|only)\s+\$?\d/i,
      /\b(?:small|minimal|just\s+a)\s+(?:re-?homing|rehoming|adoption)\s+fee\b/i,
    ],
    baseScore: 15,
    severity: 'medium',
    explanation:
      'Scammers sometimes pose as rescues or charities to appear trustworthy. Verify the organization through independent sources, check their 501(c)(3) status on the IRS website, and look for reviews.',
  },

  // -----------------------------------------------------------------------
  // 4. Urgency scripts
  // -----------------------------------------------------------------------
  {
    id: 'urgency-script',
    category: 'pressure',
    title: 'Urgency or pressure tactics',
    patterns: [
      /\bmust\s+go\s+today\b/i,
      /\bfirst\s+come\s+first\s+serve[d]?\b/i,
      /\bwon'?t\s+last\b/i,
      /\bemergency\s+(?:rehome|rehoming|situation|sale)\b/i,
      /\bmoving\s+(?:tomorrow|this\s+week|soon|overseas|out\s+of)\b/i,
      /\bbeing\s+put\s+down\b/i,
      /\bgoing\s+to\s+(?:the\s+)?(?:shelter|pound)\b/i,
      /\bneed\s+(?:gone|to\s+(?:rehome|find\s+a\s+home))\s+(?:today|now|asap|immediately|by\s+tomorrow)\b/i,
      /\blast\s+chance\b/i,
      /\btime\s+is\s+running\s+out\b/i,
      /\bonly\s+(?:one|1)\s+left\b/i,
      /\b(?:act|decide|respond)\s+(?:fast|quick(?:ly)?|now)\b/i,
      /\bseveral\s+(?:people|others)\s+(?:are\s+)?interested\b/i,
    ],
    baseScore: 15,
    severity: 'high',
    explanation:
      'Scammers create artificial urgency to prevent you from doing research or thinking critically. Legitimate sellers will give you reasonable time to make a decision.',
  },

  // -----------------------------------------------------------------------
  // 5. Inconsistent location
  // -----------------------------------------------------------------------
  {
    id: 'inconsistent-location',
    category: 'location',
    title: 'Vague or inconsistent location details',
    patterns: [
      /\bcurrently\s+in\s+(?:another\s+(?:state|city|country)|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/,
      /\blocated\s+in\s+[A-Z][a-z]+.{0,40}but\s+(?:the\s+)?(?:puppy|kitten|dog|cat|pet)\s+is\s+in\b/i,
      /\bthe\s+(?:puppy|kitten|dog|cat|pet)\s+is\s+(?:currently\s+)?(?:in|at|with\s+(?:a\s+)?(?:friend|relative|foster))\s+(?:in\s+)?[A-Z]/i,
      /\bsomewhere\s+in\b/i,
      /\bnot\s+(?:in\s+)?(?:my|the\s+same)\s+(?:state|city|area|location)\b/i,
    ],
    baseScore: 15,
    severity: 'medium',
    explanation:
      'Vague or shifting location details suggest the seller may not actually have the animal. Legitimate sellers can provide a clear, consistent location for an in-person meeting.',
  },

  // -----------------------------------------------------------------------
  // 6. Payment off-platform
  // -----------------------------------------------------------------------
  {
    id: 'off-platform-payment',
    category: 'payment',
    title: 'Request for off-platform payment',
    patterns: [
      /\bpay\s+(?:me\s+)?(?:outside|off)\s+(?:the\s+)?(?:site|platform|app)\b/i,
      /\bdon'?t\s+use\s+the\s+(?:site|platform|app|website)\b/i,
      /\bdirect\s+payment\b/i,
      /\bgift\s+card/i,
      /\bbitcoin\b/i,
      /\bcrypto(?:currency)?\b/i,
      /\bpay\s+(?:with|via|through|using)\s+(?:gift\s+cards?|bitcoin|crypto|btc|ethereum|eth)\b/i,
      /\bmoney\s+order\b/i,
      /\bprepaid\s+(?:card|debit)\b/i,
      /\b(?:itunes|google\s+play|amazon|steam)\s+(?:gift\s+)?card/i,
    ],
    baseScore: 25,
    severity: 'critical',
    explanation:
      'Requesting payment through gift cards, cryptocurrency, or asking you to avoid the platform\'s payment system is a major red flag. These methods are untraceable and cannot be reversed.',
  },

  // -----------------------------------------------------------------------
  // 7. Too-cheap purebred (uses custom matcher)
  // -----------------------------------------------------------------------
  {
    id: 'too-cheap-purebred',
    category: 'pricing',
    title: 'Suspiciously low price for purebred',
    patterns: [], // Handled by customMatcher
    baseScore: 20,
    severity: 'high',
    explanation:
      'Purebred pets from responsible breeders typically cost $800-$3000+. A price of $50-$200 for a purebred is almost always a scam. If the price seems too good to be true, it probably is.',
    customMatcher: (text: string): string | null => {
      const lowerText = text.toLowerCase();
      // Check if any purebred keyword is mentioned
      const foundBreed = PUREBRED_KEYWORDS.find((keyword) =>
        lowerText.includes(keyword)
      );
      if (!foundBreed) return null;

      // Look for prices between $0-$300 (suspiciously low)
      const pricePatterns = [
        /\$\s*(\d{1,3})(?:\.\d{2})?\b/g,
        /\b(\d{1,3})\s*(?:dollars?|bucks?|usd)\b/gi,
        /\bprice[d]?\s*(?:at|:)?\s*\$?\s*(\d{1,3})\b/gi,
        /\bonly\s+\$?\s*(\d{1,3})\b/gi,
        /\b(?:asking|rehoming\s+fee|adoption\s+fee)[:\s]*\$?\s*(\d{1,3})\b/gi,
      ];

      for (const pattern of pricePatterns) {
        let match: RegExpExecArray | null;
        // Reset lastIndex for global patterns
        pattern.lastIndex = 0;
        while ((match = pattern.exec(lowerText)) !== null) {
          const price = parseInt(match[1], 10);
          if (price >= 0 && price <= 300) {
            return `Found "${foundBreed}" with price "$${price}"`;
          }
        }
      }
      return null;
    },
  },

  // -----------------------------------------------------------------------
  // 8. Stolen photos / refusal of live verification
  // -----------------------------------------------------------------------
  {
    id: 'stolen-photos',
    category: 'verification',
    title: 'Avoids live photo/video verification',
    patterns: [
      /\bmore\s+pic(?:ture)?s?\s+(?:on|upon|by)\s+request\s+only\b/i,
      /\bcan'?t\s+(?:do\s+(?:a\s+)?)?video\s+call\b/i,
      /\b(?:no|won'?t|can'?t|refuse|unable\s+to)\s+(?:do\s+(?:a\s+)?)?(?:video\s+call|facetime|live\s+video|video\s+chat)\b/i,
      /\bcamera\s+(?:is\s+)?(?:broken|not\s+working|doesn'?t\s+work)\b/i,
      /\bonly\s+(?:have|got)\s+(?:these|those|the)\s+(?:pics?|photos?|pictures?)\b/i,
      /\bpics?\s+(?:are\s+)?(?:all\s+)?(?:I|we)\s+have\b/i,
      /\bcan\s+(?:only\s+)?send\s+(?:pics?|photos?|pictures?)\b/i,
    ],
    baseScore: 15,
    severity: 'high',
    explanation:
      'Scammers use stolen photos from the internet and refuse live video verification because they do not actually have the animal. Always insist on a live video call showing the specific pet.',
  },

  // -----------------------------------------------------------------------
  // 9. Emotional manipulation
  // -----------------------------------------------------------------------
  {
    id: 'emotional-manipulation',
    category: 'manipulation',
    title: 'Emotional manipulation tactics',
    patterns: [
      /\bsick\s+(?:owner|family\s+member|wife|husband|child|kid)\b/i,
      /\b(?:owner|he|she|my\s+(?:wife|husband|mom|dad|mother|father))\s+(?:passed\s+away|died|is\s+dying|has\s+cancer|is\s+(?:very\s+)?(?:sick|ill))\b/i,
      /\bdivorce\b/i,
      /\blost\s+(?:my|our)\s+(?:home|house|job)\b/i,
      /\bhospital(?:ized)?\b/i,
      /\bplease\s+(?:help|save)\s+(?:this|the|my)\s+(?:puppy|kitten|dog|cat|pet|baby|angel|fur\s+baby)\b/i,
      /\b(?:breaks?\s+my\s+heart|heartbreak(?:ing)?|crying|tears)\b/i,
      /\bgod\s+(?:bless|willing)\b/i,
      /\bpraying\s+(?:for\s+)?(?:a\s+)?good\s+(?:home|family|owner)\b/i,
      /\bdeserves?\s+(?:a\s+)?(?:loving|good|better|wonderful)\s+(?:home|family)\b/i,
      /\b(?:rescue|save)\s+(?:him|her|this\s+(?:baby|angel|soul|life))\s+(?:before|from)\b/i,
    ],
    baseScore: 10,
    severity: 'medium',
    explanation:
      'Excessive emotional language and sad backstories are designed to make you act on feelings rather than logic. While some stories may be genuine, scammers routinely exploit empathy to bypass your critical thinking.',
  },

  // -----------------------------------------------------------------------
  // 10. Generic red flags
  // -----------------------------------------------------------------------
  {
    id: 'excessive-caps',
    category: 'generic',
    title: 'Excessive use of ALL CAPS',
    patterns: [], // Handled by customMatcher
    baseScore: 5,
    severity: 'low',
    explanation:
      'Excessive use of ALL CAPS in a listing is a minor red flag often associated with low-quality or scam postings.',
    customMatcher: (text: string): string | null => {
      // Count words that are entirely uppercase and at least 3 characters
      const words = text.split(/\s+/);
      const capsWords = words.filter(
        (w) => w.length >= 3 && w === w.toUpperCase() && /[A-Z]/.test(w)
      );
      const ratio = words.length > 0 ? capsWords.length / words.length : 0;
      if (capsWords.length >= 5 && ratio > 0.15) {
        return `Found ${capsWords.length} ALL-CAPS words (${Math.round(ratio * 100)}% of text): "${capsWords.slice(0, 5).join(', ')}..."`;
      }
      return null;
    },
  },
  {
    id: 'excessive-exclamation',
    category: 'generic',
    title: 'Excessive exclamation marks',
    patterns: [], // Handled by customMatcher
    baseScore: 5,
    severity: 'low',
    explanation:
      'Overuse of exclamation marks is a common pattern in scam listings designed to convey false excitement and urgency.',
    customMatcher: (text: string): string | null => {
      const exclamationCount = (text.match(/!/g) || []).length;
      if (exclamationCount >= 5) {
        // Extract a snippet with exclamations
        const snippetMatch = text.match(/[^.!?\n]*!{2,}[^.!?\n]*/);
        const snippet = snippetMatch ? snippetMatch[0].trim() : `${exclamationCount} exclamation marks found`;
        return `Found ${exclamationCount} exclamation marks. Example: "${snippet.substring(0, 80)}"`;
      }
      return null;
    },
  },
  {
    id: 'poor-grammar',
    category: 'generic',
    title: 'Suspicious grammar patterns',
    patterns: [
      /\b(?:am\s+give|am\s+giving\s+out|giving\s+out\s+for\s+free)\b/i,
      /\b(?:kindly\s+(?:contact|reach|get\s+(?:back|in\s+touch)))\b/i,
      /\bdo\s+(?:the\s+)?needful\b/i,
      /\brevert\s+back\b/i,
      /\bpet\s+(?:is\s+)?come\s+with\b/i,
      /\bcontact\s+(?:me\s+)?on\s+my\s+(?:email|gmail|yahoo|hotmail|whatsapp)\b/i,
      /\btext\s+me\s+(?:on|at|via)\s+\(?\d{3}\)?\s*[-.]?\s*\d{3}\s*[-.]?\s*\d{4}\b/i,
      /\b(?:whatsapp|telegram)\s+(?:me|number|#)\b/i,
    ],
    baseScore: 10,
    severity: 'medium',
    explanation:
      'Certain phrasing patterns (e.g., "kindly contact", "am giving out", redirecting to email/WhatsApp) are commonly seen in overseas scam operations.',
  },
  {
    id: 'no-location',
    category: 'generic',
    title: 'No specific location provided',
    patterns: [], // Handled by customMatcher
    baseScore: 5,
    severity: 'low',
    explanation:
      'Legitimate pet listings almost always include a city or region. Lack of any location information makes it impossible to verify the listing or arrange an in-person meeting.',
    customMatcher: (text: string): string | null => {
      // Check if text is long enough to be a listing but has no location indicators
      if (text.length < 100) return null;

      const locationIndicators = [
        /\b[A-Z][a-z]+,\s*[A-Z]{2}\b/, // City, ST format
        /\b\d{5}(?:-\d{4})?\b/, // ZIP code
        /\blocated\s+(?:in|near|at)\b/i,
        /\b(?:pick\s*up|meet)\s+(?:in|at|near)\b/i,
        /\barea\s*:\s*/i,
        /\blocation\s*:\s*/i,
        /\bcity\s*:\s*/i,
        /\bnear\s+(?:downtown|the\s+(?:city|airport|mall|park))\b/i,
      ];

      const hasLocation = locationIndicators.some((pattern) =>
        pattern.test(text)
      );
      if (!hasLocation) {
        return 'No city, state, ZIP code, or location reference found in the listing text';
      }
      return null;
    },
  },
];

// ---------------------------------------------------------------------------
// Safe Reply Template Library
// ---------------------------------------------------------------------------

const ALL_SAFE_REPLY_TEMPLATES: SafeReplyTemplate[] = [
  {
    id: 'request-video-call',
    title: 'Request a live video call',
    text: "Hi! I'm very interested. Before we move forward, could we do a quick video call so I can see [the pet] in person? I'd love to see them interacting with you in their current home. What time works for you?",
  },
  {
    id: 'insist-in-person',
    title: 'Insist on an in-person meeting',
    text: "Thanks for the information! I always meet pets in person before making any decisions. Could we set up a time to meet at your location or a mutually convenient public place? I'm happy to work around your schedule.",
  },
  {
    id: 'ask-for-references',
    title: 'Ask for verifiable references',
    text: "This sounds great! Could you share your vet's contact information so I can verify the pet's health records? I'd also appreciate any references from previous adopters if you've rehomed pets before.",
  },
  {
    id: 'suggest-vet-meeting',
    title: 'Suggest meeting at a vet office',
    text: "I'd love to meet [the pet]! For both our safety, could we meet at a local veterinarian's office? That way we can also get an independent health check done at the same time. I'm happy to cover the vet visit cost.",
  },
  {
    id: 'verify-rescue',
    title: 'Verify rescue organization credentials',
    text: "Thank you for the work you do! Before I proceed, could you share your organization's EIN/tax ID number so I can verify your 501(c)(3) status? I'd also like to visit your facility if possible. What are your visiting hours?",
  },
  {
    id: 'decline-upfront-payment',
    title: 'Decline upfront payment request',
    text: "I appreciate your time, but I'm not comfortable sending any payment before meeting the pet in person. I'd be happy to bring cash or a cashier's check to our in-person meeting. Can we arrange that instead?",
  },
  {
    id: 'request-specific-photo',
    title: 'Request a specific timestamped photo',
    text: "Could you send me a photo of [the pet] next to today's newspaper or a piece of paper with my name and today's date written on it? That would help me feel confident moving forward. Thank you!",
  },
  {
    id: 'ask-microchip',
    title: 'Ask about microchip and registration',
    text: "Is [the pet] microchipped? Could you share the microchip number so I can verify the registration? I'd also like to see the original purchase/adoption papers if available.",
  },
  {
    id: 'report-suspicion',
    title: 'Politely disengage from suspicious listing',
    text: "Thank you for your time, but I've decided to continue my search elsewhere. I wish you the best in finding a great home for [the pet].",
  },
];

// Mapping: which templates are relevant for which rule categories
const TEMPLATE_RELEVANCE: Record<string, string[]> = {
  shipping: ['request-video-call', 'insist-in-person', 'suggest-vet-meeting'],
  payment: ['decline-upfront-payment', 'insist-in-person', 'request-video-call'],
  identity: ['verify-rescue', 'ask-for-references', 'insist-in-person'],
  pressure: ['insist-in-person', 'request-video-call', 'ask-for-references'],
  location: ['insist-in-person', 'request-video-call', 'suggest-vet-meeting'],
  pricing: ['insist-in-person', 'ask-for-references', 'request-specific-photo'],
  verification: ['request-video-call', 'request-specific-photo', 'insist-in-person'],
  manipulation: ['ask-for-references', 'verify-rescue', 'suggest-vet-meeting'],
  generic: ['request-video-call', 'insist-in-person', 'ask-for-references'],
};

// ---------------------------------------------------------------------------
// Recommended Actions by Risk Level
// ---------------------------------------------------------------------------

const ACTIONS_BY_RISK: Record<RiskLevel, string[]> = {
  low: [
    'Proceed with normal caution.',
    'Always meet the pet in person before making any payment.',
    'Ask for veterinary records and references.',
  ],
  medium: [
    'Exercise heightened caution before proceeding.',
    'Insist on a live video call to see the pet before any commitment.',
    'Do not send any money before an in-person meeting.',
    'Verify the seller\'s identity and the pet\'s registration/microchip.',
    'Reverse-image-search any photos provided to check for stolen images.',
  ],
  high: [
    'This listing shows strong indicators of a scam. Proceed with extreme caution or disengage.',
    'Do NOT send any money, deposits, or gift cards under any circumstances.',
    'Report this listing to the platform immediately.',
    'If you have already sent money, contact your bank or payment provider to dispute the transaction.',
    'Save all communications as evidence in case you need to file a report.',
    'Consider reporting to the FTC at reportfraud.ftc.gov or the FBI\'s IC3 at ic3.gov.',
  ],
};

// Additional actions based on specific detected flags
const ACTIONS_BY_FLAG: Record<string, string[]> = {
  'shipping-only': [
    'Never agree to have a pet shipped to you without meeting in person first.',
    'Be aware that pet shipping scams often escalate with fake "insurance" or "crate" fees.',
  ],
  'deposit-pressure': [
    'Legitimate sellers will not pressure you for immediate payment.',
    'Never use wire transfers, gift cards, or cryptocurrency for pet purchases.',
  ],
  'fake-rescue': [
    'Verify the organization\'s 501(c)(3) status at irs.gov/charities.',
    'Check reviews on Google, Yelp, and the Better Business Bureau.',
    'Ask to visit the rescue\'s physical location.',
  ],
  'off-platform-payment': [
    'Stay on the platform\'s official communication and payment channels.',
    'Report any request to move off-platform to the site administrators.',
  ],
  'too-cheap-purebred': [
    'Research the fair market price for this breed in your area.',
    'If the price seems too good to be true, it almost certainly is.',
  ],
  'stolen-photos': [
    'Use Google Reverse Image Search or TinEye to check if the photos appear elsewhere online.',
    'Insist on a live video call where you can see the pet and the seller together.',
  ],
};

// ---------------------------------------------------------------------------
// Core Analysis Logic
// ---------------------------------------------------------------------------

/**
 * Runs a single detection rule against the input text and returns a ScamFlag
 * if the rule triggers, or null if it does not.
 */
function evaluateRule(rule: DetectionRule, text: string): ScamFlag | null {
  // Try custom matcher first
  if (rule.customMatcher) {
    const customResult = rule.customMatcher(text);
    if (customResult) {
      return {
        id: rule.id,
        title: rule.title,
        evidence: customResult,
        explanation: rule.explanation,
        severity: rule.severity,
      };
    }
  }

  // Try regex patterns
  for (const pattern of rule.patterns) {
    // Reset lastIndex for patterns with global flag
    if (pattern.global) {
      pattern.lastIndex = 0;
    }
    const match = pattern.exec(text);
    if (match) {
      // Extract surrounding context for evidence (up to 120 characters)
      const matchStart = Math.max(0, match.index - 30);
      const matchEnd = Math.min(text.length, match.index + match[0].length + 30);
      let evidence = text.substring(matchStart, matchEnd).trim();

      // Add ellipses if truncated
      if (matchStart > 0) evidence = '...' + evidence;
      if (matchEnd < text.length) evidence = evidence + '...';

      return {
        id: rule.id,
        title: rule.title,
        evidence,
        explanation: rule.explanation,
        severity: rule.severity,
      };
    }
  }

  return null;
}

/**
 * Determines the risk level from a numeric score.
 */
function getRiskLevel(score: number): RiskLevel {
  if (score <= 30) return 'low';
  if (score <= 60) return 'medium';
  return 'high';
}

/**
 * Selects the most relevant safe reply templates based on the detected flags.
 * Returns 3-5 unique templates, prioritized by relevance to the detected categories.
 */
function selectSafeReplyTemplates(flags: ScamFlag[]): SafeReplyTemplate[] {
  if (flags.length === 0) {
    // Return generic safe templates when no specific flags are detected
    return ALL_SAFE_REPLY_TEMPLATES.filter((t) =>
      ['request-video-call', 'insist-in-person', 'ask-for-references'].includes(t.id)
    );
  }

  // Score each template by how many detected categories reference it
  const templateScores = new Map<string, number>();

  for (const flag of flags) {
    const rule = DETECTION_RULES.find((r) => r.id === flag.id);
    if (!rule) continue;

    const relevantTemplateIds = TEMPLATE_RELEVANCE[rule.category] || [];
    for (const templateId of relevantTemplateIds) {
      templateScores.set(templateId, (templateScores.get(templateId) || 0) + 1);
    }
  }

  // Sort templates by score (descending), then take top 3-5
  const sortedTemplateIds = Array.from(templateScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  // Always include the disengage template for high-severity flags
  const hasCriticalFlag = flags.some((f) => f.severity === 'critical');
  if (hasCriticalFlag && !sortedTemplateIds.includes('report-suspicion')) {
    sortedTemplateIds.push('report-suspicion');
  }

  // Select 3-5 templates
  const selectedIds = sortedTemplateIds.slice(0, 5);

  // Ensure at least 3 templates
  if (selectedIds.length < 3) {
    const defaults = ['request-video-call', 'insist-in-person', 'ask-for-references'];
    for (const id of defaults) {
      if (!selectedIds.includes(id) && selectedIds.length < 3) {
        selectedIds.push(id);
      }
    }
  }

  return selectedIds
    .map((id) => ALL_SAFE_REPLY_TEMPLATES.find((t) => t.id === id))
    .filter((t): t is SafeReplyTemplate => t !== undefined);
}

/**
 * Builds the list of recommended actions based on risk level and specific flags.
 */
function buildRecommendedActions(
  riskLevel: RiskLevel,
  flags: ScamFlag[]
): string[] {
  const actions: string[] = [...ACTIONS_BY_RISK[riskLevel]];

  // Add flag-specific actions (deduplicated)
  const seen = new Set(actions);
  for (const flag of flags) {
    const flagActions = ACTIONS_BY_FLAG[flag.id] || [];
    for (const action of flagActions) {
      if (!seen.has(action)) {
        seen.add(action);
        actions.push(action);
      }
    }
  }

  return actions;
}

/**
 * Generates a human-readable summary of the analysis results.
 */
function generateSummary(
  riskScore: number,
  riskLevel: RiskLevel,
  flags: ScamFlag[]
): string {
  if (flags.length === 0) {
    return 'No scam signals were detected in this text. However, always exercise standard caution when adopting a pet online: meet in person, verify health records, and never send payment before seeing the animal.';
  }

  const severityCounts = { low: 0, medium: 0, high: 0, critical: 0 };
  for (const flag of flags) {
    severityCounts[flag.severity]++;
  }

  const parts: string[] = [];

  // Opening line based on risk level
  if (riskLevel === 'low') {
    parts.push(
      `This text shows ${flags.length} minor potential concern${flags.length === 1 ? '' : 's'} with a risk score of ${riskScore}/100.`
    );
  } else if (riskLevel === 'medium') {
    parts.push(
      `This text shows ${flags.length} potential scam signal${flags.length === 1 ? '' : 's'} with a moderate risk score of ${riskScore}/100.`
    );
  } else {
    parts.push(
      `WARNING: This text shows ${flags.length} scam signal${flags.length === 1 ? '' : 's'} with a high risk score of ${riskScore}/100.`
    );
  }

  // Detail the severity breakdown
  const severityParts: string[] = [];
  if (severityCounts.critical > 0)
    severityParts.push(`${severityCounts.critical} critical`);
  if (severityCounts.high > 0)
    severityParts.push(`${severityCounts.high} high-severity`);
  if (severityCounts.medium > 0)
    severityParts.push(`${severityCounts.medium} medium-severity`);
  if (severityCounts.low > 0)
    severityParts.push(`${severityCounts.low} low-severity`);

  if (severityParts.length > 0) {
    parts.push(`Detected signals: ${severityParts.join(', ')}.`);
  }

  // Name the top categories
  const categories = Array.from(new Set(flags.map((f) => {
    const rule = DETECTION_RULES.find((r) => r.id === f.id);
    return rule?.category || 'unknown';
  })));

  const categoryLabels: Record<string, string> = {
    shipping: 'shipping-only arrangement',
    payment: 'suspicious payment requests',
    identity: 'unverified rescue/charity claims',
    pressure: 'urgency/pressure tactics',
    location: 'inconsistent location details',
    pricing: 'suspiciously low pricing',
    verification: 'refusal of live verification',
    manipulation: 'emotional manipulation',
    generic: 'general red flags',
  };

  const namedCategories = categories
    .map((c) => categoryLabels[c] || c)
    .join(', ');

  parts.push(`Key concern areas: ${namedCategories}.`);

  // Closing advice
  if (riskLevel === 'high') {
    parts.push(
      'We strongly recommend against proceeding with this listing. If you choose to continue, take every precaution listed in the recommended actions.'
    );
  } else if (riskLevel === 'medium') {
    parts.push(
      'Proceed with caution and verify the seller through the recommended steps before making any commitment.'
    );
  }

  return parts.join(' ');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Analyzes pet listing or DM text for scam signals using deterministic
 * heuristic rules (regex patterns + scoring).
 *
 * @param text - The listing description or message text to analyze.
 * @returns A ScamAnalysisResult with risk score, detected flags, recommended
 *          actions, safe reply templates, and a human-readable summary.
 */
export function analyzeText(text: string): ScamAnalysisResult {
  if (!text || text.trim().length === 0) {
    return {
      riskScore: 0,
      riskLevel: 'low',
      flags: [],
      recommendedActions: ACTIONS_BY_RISK.low,
      safeReplyTemplates: selectSafeReplyTemplates([]),
      summary:
        'No text was provided for analysis. Please paste a pet listing or message to scan for scam signals.',
    };
  }

  // Evaluate all rules
  const flags: ScamFlag[] = [];
  let rawScore = 0;

  for (const rule of DETECTION_RULES) {
    const flag = evaluateRule(rule, text);
    if (flag) {
      flags.push(flag);
      rawScore += rule.baseScore;
    }
  }

  // Cap the score at 100
  const riskScore = Math.min(100, rawScore);
  const riskLevel = getRiskLevel(riskScore);

  // Sort flags by severity (critical first) for presentation
  const severityOrder: Record<Severity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  flags.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const recommendedActions = buildRecommendedActions(riskLevel, flags);
  const safeReplyTemplates = selectSafeReplyTemplates(flags);
  const summary = generateSummary(riskScore, riskLevel, flags);

  return {
    riskScore,
    riskLevel,
    flags,
    recommendedActions,
    safeReplyTemplates,
    summary,
  };
}
