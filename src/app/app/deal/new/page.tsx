'use client';

import { useState } from 'react';
import Link from 'next/link';
import { addDeal, type DealDraft } from '@/lib/localStorage';
import { useToast } from '@/components/Toast';
import { getCurrentUser, createDealInFirestore } from '@/lib/firebase/client';
import partners from '@/content/partners.json';

function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateDealId(): string {
  return `deal-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
}

export default function NewDealPage() {
  const { addToast } = useToast();
  const [petDescription, setPetDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [sellerContact, setSellerContact] = useState('');
  const [meetupWindow, setMeetupWindow] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdDeal, setCreatedDeal] = useState<DealDraft | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedPartner = partners.find(p => p.id === partnerId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!petDescription.trim()) {
      addToast('Please enter a pet description.', 'warning');
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      addToast('Please enter a valid deal amount.', 'warning');
      return;
    }
    if (!sellerContact.trim()) {
      addToast('Please enter seller contact info.', 'warning');
      return;
    }
    if (!meetupWindow.trim()) {
      addToast('Please enter a meetup window.', 'warning');
      return;
    }
    if (!partnerId) {
      addToast('Please select a partner location.', 'warning');
      return;
    }

    setSubmitting(true);

    try {
      const dealId = generateDealId();
      const verificationCode = generateVerificationCode();
      const now = Date.now();

      const deal: DealDraft = {
        id: dealId,
        amount: parseFloat(amount),
        petDescription: petDescription.trim(),
        sellerContact: sellerContact.trim(),
        meetupLocation: selectedPartner
          ? `${selectedPartner.name}, ${selectedPartner.address}`
          : '',
        meetupWindow: meetupWindow.trim(),
        partnerId,
        status: 'created',
        paymentStatus: 'none',
        verificationCode,
        createdAt: now,
        updatedAt: now,
        events: [
          {
            type: 'deal_created',
            timestamp: now,
            details: 'Deal created by buyer.',
          },
        ],
      };

      // Save to localStorage (works without login)
      addDeal(deal);

      // Try to save to Firestore if signed in
      const user = getCurrentUser();
      if (user) {
        try {
          deal.uid = user.uid;
          await createDealInFirestore({ ...deal });
          addToast('Deal saved to your account.', 'success');
        } catch {
          // Firestore save failed silently; localStorage is the fallback
        }
      }

      setCreatedDeal(deal);
      addToast('Deal created successfully!', 'success');
    } catch (_) {
      addToast('Something went wrong creating the deal.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function getShareLink() {
    if (typeof window === 'undefined' || !createdDeal) return '';
    return `${window.location.origin}/app/deal/${createdDeal.id}`;
  }

  function copyShareLink() {
    const link = getShareLink();
    if (link) {
      navigator.clipboard.writeText(link).then(() => {
        setCopied(true);
        addToast('Share link copied to clipboard!', 'success');
        setTimeout(() => setCopied(false), 2000);
      });
    }
  }

  // Success view after deal creation
  if (createdDeal) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 animate-scale-in">
        <div className="glass-card p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30
                            flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold gradient-text mb-2">Deal Created</h1>
            <p className="text-slate-400">Share the link and verification code with the seller.</p>
          </div>

          {/* Deal Summary */}
          <div className="space-y-4 mb-8">
            <div className="flex justify-between items-center py-3 border-b border-white/5">
              <span className="text-slate-400 text-sm">Deal ID</span>
              <span className="text-sm font-mono text-purple-300">{createdDeal.id}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-white/5">
              <span className="text-slate-400 text-sm">Pet</span>
              <span className="text-sm text-white">{createdDeal.petDescription}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-white/5">
              <span className="text-slate-400 text-sm">Amount</span>
              <span className="text-sm font-semibold text-emerald-400">
                ${createdDeal.amount.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-white/5">
              <span className="text-slate-400 text-sm">Location</span>
              <span className="text-sm text-white">{createdDeal.meetupLocation}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-white/5">
              <span className="text-slate-400 text-sm">Meetup Window</span>
              <span className="text-sm text-white">{createdDeal.meetupWindow}</span>
            </div>
          </div>

          {/* Verification Code */}
          <div className="glass-card p-6 mb-6 text-center bg-purple-500/5 border-purple-500/20">
            <p className="text-sm text-slate-400 mb-2">Verification Code</p>
            <p className="text-4xl font-bold font-mono tracking-widest gradient-text">
              {createdDeal.verificationCode}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              Share this code with the seller. It will be needed at the meetup.
            </p>
          </div>

          {/* Share Link */}
          <div className="glass-card p-4 mb-8">
            <p className="text-sm text-slate-400 mb-2">Share Link</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={getShareLink()}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2
                           text-sm text-slate-300 font-mono truncate"
              />
              <button
                onClick={copyShareLink}
                className="btn-primary px-4 py-2 text-sm whitespace-nowrap"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href={`/app/deal/${createdDeal.id}`}
              className="btn-primary text-center flex-1"
            >
              View Deal Timeline
            </Link>
            <button
              onClick={() => {
                setCreatedDeal(null);
                setPetDescription('');
                setAmount('');
                setSellerContact('');
                setMeetupWindow('');
                setPartnerId('');
              }}
              className="btn-secondary text-center flex-1"
            >
              Create Another Deal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Form view
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold mb-3">
          <span className="gradient-text">Create a Protected Deal</span>
        </h1>
        <p className="text-slate-400 leading-relaxed">
          Set up a safe rehoming transaction. A verification code and share link will be generated
          so the seller can agree and you can meet at a partner location for verified handoff.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-8 space-y-6">
        {/* Pet Description */}
        <div>
          <label htmlFor="petDescription" className="block text-sm font-medium text-slate-300 mb-2">
            Pet Description
          </label>
          <textarea
            id="petDescription"
            value={petDescription}
            onChange={e => setPetDescription(e.target.value)}
            placeholder="e.g. Golden Retriever, 2 years old, neutered, microchipped"
            rows={3}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                       placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                       focus:ring-1 focus:ring-purple-500/30 transition-all resize-none"
          />
        </div>

        {/* Deal Amount */}
        <div>
          <label htmlFor="amount" className="block text-sm font-medium text-slate-300 mb-2">
            Deal Amount (USD)
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">$</span>
            <input
              id="amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white
                         placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                         focus:ring-1 focus:ring-purple-500/30 transition-all"
            />
          </div>
        </div>

        {/* Seller Contact */}
        <div>
          <label htmlFor="sellerContact" className="block text-sm font-medium text-slate-300 mb-2">
            Seller Contact (email or phone)
          </label>
          <input
            id="sellerContact"
            type="text"
            value={sellerContact}
            onChange={e => setSellerContact(e.target.value)}
            placeholder="seller@email.com or (555) 123-4567"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                       placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                       focus:ring-1 focus:ring-purple-500/30 transition-all"
          />
        </div>

        {/* Meetup Window */}
        <div>
          <label htmlFor="meetupWindow" className="block text-sm font-medium text-slate-300 mb-2">
            Meetup Window
          </label>
          <input
            id="meetupWindow"
            type="text"
            value={meetupWindow}
            onChange={e => setMeetupWindow(e.target.value)}
            placeholder="e.g. Saturday Feb 15, 2-4pm"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                       placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50
                       focus:ring-1 focus:ring-purple-500/30 transition-all"
          />
          <p className="text-xs text-slate-500 mt-1">
            Enter a date/time range when you and the seller can meet.
          </p>
        </div>

        {/* Partner Location */}
        <div>
          <label htmlFor="partnerId" className="block text-sm font-medium text-slate-300 mb-2">
            Partner Verification Location
          </label>
          <select
            id="partnerId"
            value={partnerId}
            onChange={e => setPartnerId(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white
                       focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30
                       transition-all appearance-none cursor-pointer"
          >
            <option value="" className="bg-slate-900 text-slate-400">
              Select a partner location...
            </option>
            {partners.map(partner => (
              <option key={partner.id} value={partner.id} className="bg-slate-900 text-white">
                {partner.name} - {partner.city}, {partner.state}
              </option>
            ))}
          </select>
          {selectedPartner && (
            <div className="mt-3 p-3 rounded-lg bg-white/[0.03] border border-white/5 text-sm">
              <p className="text-slate-300 font-medium">{selectedPartner.name}</p>
              <p className="text-slate-500">{selectedPartner.address}</p>
              <div className="flex items-center gap-4 mt-1 text-xs text-slate-500">
                <span>{selectedPartner.phone}</span>
                <span>{selectedPartner.hours}</span>
              </div>
              {selectedPartner.hasScanner && (
                <span className="inline-flex items-center gap-1 mt-2 text-xs text-emerald-400">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Microchip scanner available
                </span>
              )}
            </div>
          )}
        </div>

        {/* Info box */}
        <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/15">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-sm text-slate-400">
              <p className="font-medium text-blue-300 mb-1">How it works</p>
              <p>
                After creating the deal, share the link and verification code with the seller.
                Meet at the partner location where staff will verify IDs, scan microchips,
                and document the handoff. No account required.
              </p>
            </div>
          </div>
        </div>

        {/* Submit */}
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
              Creating Deal...
            </span>
          ) : (
            'Create Protected Deal'
          )}
        </button>
      </form>
    </div>
  );
}
