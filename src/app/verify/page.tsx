'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getDealById, updateDeal, getDeals, type DealDraft } from '@/lib/localStorage';
import { useToast } from '@/components/Toast';
import { getCurrentUser, getDealFromFirestore, updateDealInFirestore, addDealEvent } from '@/lib/firebase/client';

export default function VerifyPage() {
  const { addToast } = useToast();

  // Lookup state
  const [lookupValue, setLookupValue] = useState('');
  const [deal, setDeal] = useState<DealDraft | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [searching, setSearching] = useState(false);

  // Verification form state
  const [chipNumber, setChipNumber] = useState('');
  const [verifierNotes, setVerifierNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const value = lookupValue.trim();

    if (!value) {
      addToast('Please enter a verification code or deal ID.', 'warning');
      return;
    }

    setSearching(true);
    setLookupError('');
    setDeal(null);
    setCompleted(false);

    // Check if it looks like a deal ID or verification code
    const isVerificationCode = /^\d{6}$/.test(value);

    // Try localStorage first
    let found: DealDraft | null = null;

    if (isVerificationCode) {
      // Search all deals for matching verification code
      const allDeals = getDeals();
      found = allDeals.find(d => d.verificationCode === value) || null;
    } else {
      // Treat as deal ID
      found = getDealById(value);
    }

    // If not found locally, try Firestore
    if (!found) {
      try {
        if (!isVerificationCode) {
          const firestoreDeal = await getDealFromFirestore(value);
          if (firestoreDeal) {
            found = firestoreDeal as unknown as DealDraft;
          }
        }
      } catch {
        // Firestore unavailable; continue with localStorage result
      }
    }

    if (found) {
      setDeal(found);
      addToast('Deal found!', 'success');
    } else {
      setLookupError(
        isVerificationCode
          ? 'No deal found with that verification code. Make sure the code is correct.'
          : 'No deal found with that ID. Check the ID and try again.'
      );
    }

    setSearching(false);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();

    if (!deal) return;

    if (!chipNumber.trim()) {
      addToast('Please enter the microchip number.', 'warning');
      return;
    }

    setSubmitting(true);

    try {
      const now = Date.now();

      // Build events array
      const chipEvent = {
        type: 'chip_captured',
        timestamp: now,
        details: `Microchip #${chipNumber.trim()} scanned and recorded.`,
      };
      const completeEvent = {
        type: 'complete',
        timestamp: now + 1,
        details: `Verification completed.${verifierNotes.trim() ? ` Notes: ${verifierNotes.trim()}` : ''}`,
      };

      const existingEvents = deal.events || [];
      const updatedEvents = [...existingEvents, chipEvent, completeEvent];

      // Update in localStorage
      updateDeal(deal.id, {
        status: 'chip_captured',
        chipNumber: chipNumber.trim(),
        verifierNotes: verifierNotes.trim(),
        events: updatedEvents,
      });

      // Immediately advance to complete
      updateDeal(deal.id, {
        status: 'complete',
        events: updatedEvents,
      });

      // Try Firestore update if user is signed in
      const user = getCurrentUser();
      if (user) {
        try {
          await updateDealInFirestore(deal.id, {
            status: 'complete',
            chipNumber: chipNumber.trim(),
            verifierNotes: verifierNotes.trim(),
          });
          await addDealEvent(deal.id, chipEvent);
          await addDealEvent(deal.id, completeEvent);
        } catch {
          // Firestore save failed; localStorage is the source of truth
        }
      }

      // Refresh deal from localStorage
      const refreshed = getDealById(deal.id);
      if (refreshed) {
        setDeal(refreshed);
      }

      setCompleted(true);
      addToast('Verification complete! Deal has been finalized.', 'success');
    } catch (_) {
      addToast('Something went wrong during verification.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function resetPage() {
    setDeal(null);
    setLookupValue('');
    setLookupError('');
    setChipNumber('');
    setVerifierNotes('');
    setCompleted(false);
  }

  // Success / Completion view
  if (completed && deal) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 animate-scale-in">
        <div className="glass-card p-8 text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500/40
                          flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold gradient-text mb-3">
            Verification Complete
          </h1>
          <p className="text-slate-400 mb-8">
            The deal has been verified and finalized. Microchip data has been recorded.
          </p>

          {/* Summary */}
          <div className="glass-card p-6 mb-6 text-left">
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">Deal ID</span>
                <span className="text-sm font-mono text-purple-300">{deal.id}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">Pet</span>
                <span className="text-sm text-white">{deal.petDescription}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">Amount</span>
                <span className="text-sm font-semibold text-emerald-400">${deal.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">Chip Number</span>
                <span className="text-sm font-mono text-white">{deal.chipNumber}</span>
              </div>
              {deal.verifierNotes && (
                <div className="flex justify-between items-start py-2 border-b border-white/5">
                  <span className="text-sm text-slate-400">Verifier Notes</span>
                  <span className="text-sm text-white text-right max-w-[60%]">{deal.verifierNotes}</span>
                </div>
              )}
              <div className="flex justify-between items-center py-2">
                <span className="text-sm text-slate-400">Status</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                                 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Complete
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href={`/app/deal/${deal.id}`}
              className="btn-primary text-center flex-1"
            >
              View Deal Timeline
            </Link>
            <button
              onClick={resetPage}
              className="btn-secondary text-center flex-1"
            >
              Verify Another Deal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold mb-3">
          <span className="gradient-text">Deal Verification</span>
        </h1>
        <p className="text-slate-400 leading-relaxed">
          Partner staff: enter the verification code or deal ID to look up a deal,
          then record the microchip scan and finalize the handoff.
        </p>
      </div>

      {/* Lookup Form */}
      <div className="glass-card p-6 sm:p-8 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">Look Up a Deal</h2>
        <form onSubmit={handleLookup} className="space-y-4">
          <div>
            <label htmlFor="lookupValue" className="block text-sm font-medium text-slate-300 mb-2">
              Verification Code or Deal ID
            </label>
            <input
              id="lookupValue"
              type="text"
              value={lookupValue}
              onChange={e => setLookupValue(e.target.value)}
              placeholder="e.g. 123456 or deal-1707..."
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                         placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                         focus:ring-1 focus:ring-purple-500/30 transition-all font-mono"
            />
          </div>

          {lookupError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
              <p className="text-sm text-red-300">{lookupError}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={searching}
            className="btn-primary w-full text-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {searching ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Searching...
              </span>
            ) : (
              'Look Up Deal'
            )}
          </button>
        </form>
      </div>

      {/* Deal Found - Details & Verification Form */}
      {deal && (
        <div className="animate-scale-in space-y-6">
          {/* Deal Details */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Deal Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wider">Deal ID</span>
                <p className="text-white font-mono text-sm mt-0.5">{deal.id}</p>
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
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wider">Pet</span>
                <p className="text-white mt-0.5">{deal.petDescription}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wider">Amount</span>
                <p className="text-emerald-400 font-semibold mt-0.5">${deal.amount.toFixed(2)}</p>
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
                <span className="text-xs text-slate-500 uppercase tracking-wider">Created</span>
                <p className="text-white mt-0.5">{new Date(deal.createdAt).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Already complete notice */}
          {deal.status === 'complete' ? (
            <div className="glass-card p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30
                              flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-emerald-300 mb-2">Already Verified</h3>
              <p className="text-sm text-slate-400 mb-1">
                This deal has already been verified and completed.
              </p>
              {deal.chipNumber && (
                <p className="text-sm text-slate-500">
                  Chip Number: <span className="font-mono text-white">{deal.chipNumber}</span>
                </p>
              )}
              <Link
                href={`/app/deal/${deal.id}`}
                className="btn-secondary inline-block mt-4 text-sm"
              >
                View Full Timeline
              </Link>
            </div>
          ) : (
            /* Verification Form */
            <div className="glass-card p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-white mb-2">Verify & Complete</h2>
              <p className="text-sm text-slate-400 mb-6">
                Scan the pet&apos;s microchip and enter the details below to finalize this deal.
              </p>

              <form onSubmit={handleVerify} className="space-y-5">
                <div>
                  <label htmlFor="chipNumber" className="block text-sm font-medium text-slate-300 mb-2">
                    Microchip Number
                  </label>
                  <input
                    id="chipNumber"
                    type="text"
                    value={chipNumber}
                    onChange={e => setChipNumber(e.target.value)}
                    placeholder="e.g. 985112345678901"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                               placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                               focus:ring-1 focus:ring-purple-500/30 transition-all font-mono"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Enter the 15-digit ISO microchip number from the scanner.
                  </p>
                </div>

                <div>
                  <label htmlFor="verifierNotes" className="block text-sm font-medium text-slate-300 mb-2">
                    Verifier Notes <span className="text-slate-600">(optional)</span>
                  </label>
                  <textarea
                    id="verifierNotes"
                    value={verifierNotes}
                    onChange={e => setVerifierNotes(e.target.value)}
                    placeholder="Any observations, notes about the pet condition, ID verification details..."
                    rows={4}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                               placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                               focus:ring-1 focus:ring-purple-500/30 transition-all resize-none"
                  />
                </div>

                {/* Warning */}
                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/15">
                  <div className="flex items-start gap-3">
                    <svg className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                    <div className="text-sm text-slate-400">
                      <p className="font-medium text-amber-300 mb-1">Important</p>
                      <p>
                        Submitting this form will mark the deal as verified and complete.
                        Ensure both parties are present and the microchip scan has been performed
                        before proceeding.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full text-center text-lg py-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Verifying...
                    </span>
                  ) : (
                    'Verify & Complete'
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Help section when no deal is loaded */}
      {!deal && !lookupError && (
        <div className="glass-card p-6 text-center">
          <svg className="w-12 h-12 text-slate-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <h3 className="text-lg font-semibold text-slate-300 mb-2">Partner Verification Portal</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Enter the 6-digit verification code shared by the buyer, or paste the full deal ID
            to look up and verify a rehoming transaction.
          </p>
        </div>
      )}
    </div>
  );
}
