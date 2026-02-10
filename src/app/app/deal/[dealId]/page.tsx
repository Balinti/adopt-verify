'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getDealById, updateDeal, type DealDraft } from '@/lib/localStorage';
import { useToast } from '@/components/Toast';

interface TimelineStep {
  id: string;
  label: string;
  description: string;
  status: 'complete' | 'active' | 'pending';
}

const STEP_ORDER: DealDraft['status'][] = [
  'created',
  'seller_agreed',
  'id_verified',
  'meetup_verified',
  'chip_captured',
  'complete',
];

function getStepIndex(dealStatus: DealDraft['status']): number {
  const idx = STEP_ORDER.indexOf(dealStatus);
  return idx >= 0 ? idx : 0;
}

function buildTimeline(deal: DealDraft): TimelineStep[] {
  const currentIndex = getStepIndex(deal.status);

  const steps: TimelineStep[] = [
    {
      id: 'created',
      label: 'Deal Created',
      description: `Deal initiated on ${new Date(deal.createdAt).toLocaleDateString()}`,
      status: 'complete',
    },
    {
      id: 'seller_agreed',
      label: 'Seller Agreed',
      description: 'Seller has reviewed and accepted the deal terms.',
      status: currentIndex >= 1 ? 'complete' : currentIndex === 0 ? 'active' : 'pending',
    },
    {
      id: 'id_verified',
      label: 'Payment Completed',
      description: 'Buyer has completed the protected payment.',
      status: currentIndex >= 2 ? 'complete' : currentIndex === 1 ? 'active' : 'pending',
    },
    {
      id: 'meetup_verified',
      label: 'Meetup Verified',
      description: 'Both parties met at the partner location.',
      status: currentIndex >= 3 ? 'complete' : currentIndex === 2 ? 'active' : 'pending',
    },
    {
      id: 'chip_captured',
      label: 'Chip Captured',
      description: 'Microchip data scanned and recorded.',
      status: currentIndex >= 4 ? 'complete' : currentIndex === 3 ? 'active' : 'pending',
    },
    {
      id: 'complete',
      label: 'Complete',
      description: 'Deal completed and verified. Safe handoff documented.',
      status: currentIndex >= 5 ? 'complete' : currentIndex === 4 ? 'active' : 'pending',
    },
  ];

  return steps;
}

export default function DealDetailPage() {
  const params = useParams();
  const dealId = params?.dealId as string;
  const { addToast } = useToast();

  const [deal, setDeal] = useState<DealDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [simulatorMode, setSimulatorMode] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);

  const stripeAvailable = typeof window !== 'undefined' && !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

  useEffect(() => {
    if (dealId) {
      const found = getDealById(dealId);
      setDeal(found);
      setLoading(false);
    }
  }, [dealId]);

  function refreshDeal() {
    if (dealId) {
      const found = getDealById(dealId);
      setDeal(found);
    }
  }

  function getShareLink() {
    if (typeof window === 'undefined' || !deal) return '';
    return `${window.location.origin}/app/deal/${deal.id}`;
  }

  function copyShareLink() {
    const link = getShareLink();
    if (link) {
      navigator.clipboard.writeText(link).then(() => {
        setCopied(true);
        addToast('Share link copied!', 'success');
        setTimeout(() => setCopied(false), 2000);
      });
    }
  }

  function copyVerificationCode() {
    if (deal?.verificationCode) {
      navigator.clipboard.writeText(deal.verificationCode).then(() => {
        setCodeCopied(true);
        addToast('Verification code copied!', 'success');
        setTimeout(() => setCodeCopied(false), 2000);
      });
    }
  }

  function simulateNextStep() {
    if (!deal) return;
    const currentIndex = getStepIndex(deal.status);
    if (currentIndex >= STEP_ORDER.length - 1) {
      addToast('Deal is already complete!', 'info');
      return;
    }

    const nextStatus = STEP_ORDER[currentIndex + 1];
    const now = Date.now();
    const newEvents = [
      ...(deal.events || []),
      {
        type: `status_${nextStatus}`,
        timestamp: now,
        details: `[Simulator] Status advanced to ${nextStatus.replace(/_/g, ' ')}.`,
      },
    ];

    updateDeal(deal.id, {
      status: nextStatus,
      events: newEvents,
    });

    refreshDeal();
    addToast(`Advanced to: ${nextStatus.replace(/_/g, ' ')}`, 'success');
  }

  function handleSellerAgree() {
    if (!deal) return;
    const now = Date.now();
    const newEvents = [
      ...(deal.events || []),
      {
        type: 'seller_agreed',
        timestamp: now,
        details: 'Seller agreed to the deal terms.',
      },
    ];

    updateDeal(deal.id, {
      status: 'seller_agreed',
      events: newEvents,
    });

    refreshDeal();
    addToast('Seller agreement recorded.', 'success');
  }

  async function handleStripeCheckout() {
    if (!deal) return;
    setStripeLoading(true);

    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dealId: deal.id, amount: deal.amount }),
      });

      if (!res.ok) {
        throw new Error('Checkout session creation failed');
      }

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL returned');
      }
    } catch (_) {
      addToast('Payment checkout failed. Please try again.', 'error');
    } finally {
      setStripeLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass-card p-8 animate-pulse">
          <div className="h-8 bg-white/5 rounded-lg w-48 mb-4" />
          <div className="h-4 bg-white/5 rounded w-full mb-2" />
          <div className="h-4 bg-white/5 rounded w-3/4 mb-6" />
          <div className="space-y-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-white/5" />
                <div className="h-4 bg-white/5 rounded flex-1" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass-card p-8 text-center animate-scale-in">
          <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/30
                          flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Deal Not Found</h2>
          <p className="text-slate-400 mb-6">
            The deal with ID <span className="font-mono text-purple-300">{dealId}</span> was not found
            in local storage. It may have been created on a different device.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/app/deal/new" className="btn-primary text-center">
              Create New Deal
            </Link>
            <Link href="/verify" className="btn-secondary text-center">
              Verify a Deal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const timeline = buildTimeline(deal);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-scale-in">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Link href="/app/deal/new" className="text-slate-500 hover:text-purple-300 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold gradient-text">Deal Timeline</h1>
        </div>
        <p className="text-sm text-slate-500 font-mono">{deal.id}</p>
      </div>

      {/* Deal Details Card */}
      <div className="glass-card p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">Deal Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Pet</span>
            <p className="text-white mt-0.5">{deal.petDescription}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Amount</span>
            <p className="text-emerald-400 font-semibold text-lg mt-0.5">${deal.amount.toFixed(2)}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Location</span>
            <p className="text-white mt-0.5">{deal.meetupLocation}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Meetup Window</span>
            <p className="text-white mt-0.5">{deal.meetupWindow}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Seller Contact</span>
            <p className="text-white mt-0.5">{deal.sellerContact}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Status</span>
            <p className="mt-0.5">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                ${deal.status === 'complete'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : deal.status === 'cancelled'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                    : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                }`}>
                {deal.status.replace(/_/g, ' ')}
              </span>
            </p>
          </div>
          {deal.chipNumber && (
            <div>
              <span className="text-xs text-slate-500 uppercase tracking-wider">Chip Number</span>
              <p className="text-white font-mono mt-0.5">{deal.chipNumber}</p>
            </div>
          )}
        </div>
      </div>

      {/* Verification Code & Share Link */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="glass-card p-4 text-center">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Verification Code</p>
          <p className="text-2xl font-bold font-mono tracking-widest gradient-text">
            {deal.verificationCode || '------'}
          </p>
          <button
            onClick={copyVerificationCode}
            className="text-xs text-purple-400 hover:text-purple-300 mt-2 transition-colors"
          >
            {codeCopied ? 'Copied!' : 'Copy code'}
          </button>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Share Link for Seller</p>
          <div className="flex items-center gap-2 mt-1">
            <input
              type="text"
              readOnly
              value={getShareLink()}
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5
                         text-xs text-slate-300 font-mono truncate"
            />
            <button
              onClick={copyShareLink}
              className="px-3 py-1.5 rounded-lg bg-purple-500/20 text-purple-300 text-xs
                         hover:bg-purple-500/30 border border-purple-500/30 transition-all whitespace-nowrap"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>
      </div>

      {/* Simulator Toggle */}
      <div className="glass-card p-4 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-white">Deal Timeline Simulator</p>
            <p className="text-xs text-slate-500">
              Step through each stage to understand the verification flow.
            </p>
          </div>
          <button
            onClick={() => setSimulatorMode(!simulatorMode)}
            className={`relative w-12 h-6 rounded-full transition-all duration-300
              ${simulatorMode ? 'bg-purple-500' : 'bg-white/10'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-300
              ${simulatorMode ? 'left-6' : 'left-0.5'}`} />
          </button>
        </div>
        {simulatorMode && (
          <div className="mt-4 flex gap-3">
            <button
              onClick={simulateNextStep}
              disabled={deal.status === 'complete'}
              className="btn-primary text-sm px-4 py-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Advance to Next Step
            </button>
            <span className="text-xs text-slate-500 self-center">
              Current: {deal.status.replace(/_/g, ' ')}
            </span>
          </div>
        )}
      </div>

      {/* Timeline */}
      <div className="glass-card p-6 sm:p-8 mb-6">
        <h2 className="text-lg font-semibold text-white mb-6">Verification Timeline</h2>
        <div className="relative">
          {timeline.map((step, index) => {
            const isLast = index === timeline.length - 1;

            return (
              <div key={step.id} className="relative flex gap-4 pb-8 last:pb-0">
                {/* Connecting line */}
                {!isLast && (
                  <div
                    className={`absolute left-4 top-8 w-0.5 h-full -translate-x-1/2
                      ${step.status === 'complete' ? 'bg-emerald-500/40' : 'bg-white/10'}`}
                  />
                )}

                {/* Status indicator */}
                <div className="relative z-10 flex-shrink-0">
                  {step.status === 'complete' ? (
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 border-2 border-emerald-500
                                    flex items-center justify-center">
                      <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  ) : step.status === 'active' ? (
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 border-2 border-amber-500
                                    flex items-center justify-center animate-pulse">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-white/5 border-2 border-white/20
                                    flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-white/20" />
                    </div>
                  )}
                </div>

                {/* Step content */}
                <div className="flex-1 min-w-0">
                  <p className={`font-medium ${
                    step.status === 'complete'
                      ? 'text-emerald-300'
                      : step.status === 'active'
                        ? 'text-amber-300'
                        : 'text-slate-500'
                  }`}>
                    {step.label}
                  </p>
                  <p className="text-sm text-slate-500 mt-0.5">{step.description}</p>

                  {/* Action buttons for active steps */}
                  {step.id === 'seller_agreed' && step.status === 'active' && !simulatorMode && (
                    <button
                      onClick={handleSellerAgree}
                      className="mt-3 px-4 py-2 rounded-lg bg-purple-500/20 text-purple-300 text-sm
                                 hover:bg-purple-500/30 border border-purple-500/30 transition-all"
                    >
                      Mark Seller as Agreed
                    </button>
                  )}

                  {step.id === 'id_verified' && step.status === 'active' && !simulatorMode && (
                    <div className="mt-3">
                      {stripeAvailable ? (
                        <button
                          onClick={handleStripeCheckout}
                          disabled={stripeLoading}
                          className="btn-primary text-sm px-4 py-2 disabled:opacity-50"
                        >
                          {stripeLoading ? (
                            <span className="flex items-center gap-2">
                              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor"
                                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                              Loading Checkout...
                            </span>
                          ) : (
                            `Pay $${deal.amount.toFixed(2)} via Stripe`
                          )}
                        </button>
                      ) : (
                        <p className="text-xs text-slate-500 bg-white/[0.03] rounded-lg px-3 py-2 border border-white/5">
                          Payments unavailable in this deployment. Use the simulator to advance.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Events Log */}
      {deal.events && deal.events.length > 0 && (
        <div className="glass-card p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-4">Activity Log</h2>
          <div className="space-y-3">
            {deal.events.map((event, i) => (
              <div key={i} className="flex items-start gap-3 text-sm">
                <span className="text-xs text-slate-600 font-mono whitespace-nowrap mt-0.5">
                  {new Date(event.timestamp).toLocaleString()}
                </span>
                <span className="text-slate-400">{event.details || event.type.replace(/_/g, ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Link href="/verify" className="btn-secondary text-center flex-1">
          Go to Verifier Page
        </Link>
        <Link href="/app/deal/new" className="btn-secondary text-center flex-1">
          Create Another Deal
        </Link>
      </div>
    </div>
  );
}
