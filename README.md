# AdoptVerify

AdoptVerify — scam-resistant Safe Rehome Checkout for pet adoption

## Overview

AdoptVerify is a comprehensive platform designed to protect pet adopters from scams during the adoption process. It combines real-time scam detection, interactive training scenarios, and protected deal management with Stripe integration for safe transactions.

## Tech Stack

- **Framework**: Next.js 14
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Backend**: Firebase/Firestore
- **Payments**: Stripe
- **Authentication**: TheRobots.io Hub

## Project Structure

```
adopt-verify/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Landing page
│   │   ├── verify/
│   │   │   └── page.tsx             # Partner verification portal
│   │   ├── admin/
│   │   │   └── page.tsx             # Admin console
│   │   ├── signin/
│   │   │   └── page.tsx             # Redirect to therobots.io hub login
│   │   ├── auth/
│   │   │   ├── callback/
│   │   │   │   └── route.ts         # Auth callback handler
│   │   │   └── set-session/
│   │   │       └── route.ts         # Session setup
│   │   ├── api/
│   │   │   ├── scam-signal/
│   │   │   │   └── route.ts         # Scam signal analysis
│   │   │   ├── deals/
│   │   │   │   ├── route.ts         # Create deal
│   │   │   │   └── [dealId]/
│   │   │   │       └── events/
│   │   │   │           └── route.ts # Add deal event
│   │   │   └── stripe/
│   │   │       ├── checkout/
│   │   │       │   └── route.ts     # Create checkout session
│   │   │       ├── webhook/
│   │   │       │   └── route.ts     # Webhook handler
│   │   │       └── refund/
│   │   │           └── route.ts     # Process refund
│   │   └── app/
│   │       ├── scam-signal/
│   │       │   └── page.tsx         # Free scam signal scanner
│   │       ├── training/
│   │       │   └── page.tsx         # Training mode (60+ scenarios)
│   │       └── deal/
│   │           ├── new/
│   │           │   └── page.tsx     # Create new protected deal
│   │           └── [dealId]/
│   │               └── page.tsx     # Deal timeline/status
│   ├── components/                  # Reusable React components
│   ├── lib/
│   │   ├── firebase.ts              # Firebase config
│   │   └── stripe.ts                # Stripe utilities
│   └── styles/                      # Global styles
├── .env.local                       # Environment variables
├── next.config.ts                   # Next.js configuration
├── tsconfig.json                    # TypeScript configuration
├── tailwind.config.ts               # Tailwind configuration
├── package.json                     # Dependencies
└── README.md                        # This file
```

## Firestore Collections

All collections are prefixed with `/apps/adopt-verify/`:

### AdoptVerify-Specific Collections
- **deals** - Protected adoption deals with scam detection metadata
- **subscriptions** - User subscription plans and billing cycles
- **userProgress** - Training progress and scenario completion status
- **feedback** - User feedback and issue reports

### Shared Collections (Root Level)
- **/logins/** - Login events and authentication records
- **/users/** - User profiles and account information

## API Routes

### Scam Detection
- **POST /api/scam-signal** - Analyze text for scam signals and return risk assessment

### Deal Management
- **POST /api/deals** - Create a new protected adoption deal
- **POST /api/deals/[dealId]/events** - Add an event to deal timeline (payment, communication, etc.)

### Stripe Integration
- **POST /api/stripe/checkout** - Create a Stripe checkout session for adoption fees
- **POST /api/stripe/webhook** - Handle Stripe webhook events (payment, refund notifications)
- **POST /api/stripe/refund** - Process refund for a completed transaction

## UI Pages

| Route | Purpose |
|-------|---------|
| `/` | Landing page with feature overview |
| `/app/scam-signal` | Free scam signal scanner and analysis tool |
| `/app/training` | Interactive training mode with 60+ real adoption scam scenarios |
| `/app/deal/new` | Create a new protected adoption deal |
| `/app/deal/[dealId]` | Deal timeline, status updates, and transaction history |
| `/verify` | Partner verification portal for adoption agencies |
| `/admin` | Admin console for system management and reporting |
| `/signin` | Redirect to TheRobots.io hub login |
| `/auth/callback` | Auth callback handler from hub |
| `/auth/set-session` | Session setup and token storage |

## Environment Variables

Create a `.env.local` file in the project root with the following variables:

```env
# Firebase Configuration
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id

# Stripe Configuration
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_webhook_secret

# Application
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

Note: Variables prefixed with `NEXT_PUBLIC_` are exposed to the browser and should not contain sensitive data.

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   - Copy `.env.local.example` to `.env.local`
   - Fill in your Firebase and Stripe credentials

3. **Run development server**
   ```bash
   npm run dev
   ```

4. **Open in browser**
   ```
   http://localhost:3000
   ```

## Key Features

- **Scam Signal Detection** - AI-powered analysis of adoption communications for common scam patterns
- **Interactive Training** - 60+ real-world scenarios to help users identify scams
- **Protected Deals** - Secure transaction tracking with Stripe integration
- **Deal Timeline** - Complete history of communication and payment events
- **Partner Verification** - Verification portal for adoption agencies
- **Admin Dashboard** - System management and user analytics

## Development

```bash
# Run tests
npm run test

# Build for production
npm run build

# Start production server
npm run start

# Lint code
npm run lint
```

## License

Proprietary - All rights reserved
