'use client';

import { useState, useEffect } from 'react';
import { getDeals, updateDeal, isAdminMode, setAdminMode, type DealDraft } from '@/lib/localStorage';
import { getCurrentUser } from '@/lib/firebase/client';
import { useToast } from '@/components/Toast';

const DEAL_STATUSES: DealDraft['status'][] = [
  'draft', 'created', 'seller_agreed', 'id_verified', 'meetup_verified', 'chip_captured', 'complete', 'cancelled'
];

export default function AdminPage() {
  const [deals, setDeals] = useState<DealDraft[]>([]);
  const [admin, setAdmin] = useState(false);
  const [user, setUser] = useState<Record<string, unknown> | null>(null);
  const [refundDealId, setRefundDealId] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    setAdmin(isAdminMode());
    setUser(getCurrentUser());
    setDeals(getDeals());
  }, []);

  const toggleAdmin = () => {
    const newState = !admin;
    setAdminMode(newState);
    setAdmin(newState);
    addToast(newState ? 'Admin mode enabled' : 'Admin mode disabled', 'info');
  };

  const handleStatusChange = (dealId: string, newStatus: DealDraft['status']) => {
    updateDeal(dealId, { status: newStatus });
    setDeals(getDeals());
    addToast(`Deal ${dealId.slice(0, 8)}... status updated to ${newStatus}`, 'success');
  };

  const handleRefund = async (deal: DealDraft) => {
    if (!deal.paymentSessionId) {
      addToast('No payment session found for this deal', 'error');
      return;
    }

    setRefunding(true);
    setRefundDealId(deal.id);

    try {
      const res = await fetch('/api/stripe/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: deal.paymentSessionId,
          dealId: deal.id,
          reason: 'requested_by_customer',
        }),
      });

      const data = await res.json();

      if (res.ok) {
        updateDeal(deal.id, { paymentStatus: 'refunded' });
        setDeals(getDeals());
        addToast(`Refund processed: ${data.refundId}`, 'success');
      } else {
        addToast(data.error || 'Refund failed', 'error');
      }
    } catch (_error) {
      addToast('Refund request failed', 'error');
    } finally {
      setRefunding(false);
      setRefundDealId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold gradient-text">Admin Console</h1>
          <p className="text-slate-400 mt-1">Manage deals, statuses, and payments</p>
        </div>
        <button
          onClick={toggleAdmin}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            admin
              ? 'bg-purple-500/20 border border-purple-500/40 text-purple-200'
              : 'bg-white/5 border border-white/10 text-slate-400'
          }`}
        >
          {admin ? 'Admin Mode ON' : 'Enable Admin Mode'}
        </button>
      </div>

      {!admin && (
        <div className="glass-card p-8 text-center">
          <p className="text-slate-400 mb-4">
            Admin mode is currently disabled. Enable it to manage deals and view administrative controls.
          </p>
          <p className="text-xs text-slate-600">
            In production, admin access would be gated by an allowlist in Firestore settings.
            {user ? ` Signed in as: ${user.email}` : ' Not signed in.'}
          </p>
        </div>
      )}

      {admin && (
        <>
          {/* Stats bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Total Deals', value: deals.length },
              { label: 'Active', value: deals.filter(d => !['complete', 'cancelled', 'draft'].includes(d.status)).length },
              { label: 'Completed', value: deals.filter(d => d.status === 'complete').length },
              { label: 'Paid', value: deals.filter(d => d.paymentStatus === 'paid').length },
            ].map(stat => (
              <div key={stat.label} className="glass-card p-4 text-center">
                <div className="text-2xl font-bold gradient-text">{stat.value}</div>
                <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Deals table */}
          {deals.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <p className="text-slate-400">No deals found. Create deals from the Scam Scanner or Deal pages.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {deals.map(deal => (
                <div key={deal.id} className="glass-card p-6 animate-fade-in">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-white truncate">
                          {deal.petDescription || 'Untitled Deal'}
                        </h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs border ${
                          deal.status === 'complete' ? 'risk-bg-low text-emerald-300' :
                          deal.status === 'cancelled' ? 'risk-bg-high text-red-300' :
                          'risk-bg-medium text-amber-300'
                        }`}>
                          {deal.status}
                        </span>
                        {deal.paymentStatus && deal.paymentStatus !== 'none' && (
                          <span className={`px-2 py-0.5 rounded-full text-xs border ${
                            deal.paymentStatus === 'paid' ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' :
                            deal.paymentStatus === 'refunded' ? 'bg-blue-500/20 border-blue-500/30 text-blue-300' :
                            'bg-white/5 border-white/10 text-slate-400'
                          }`}>
                            {deal.paymentStatus}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                        <span>ID: {deal.id.slice(0, 12)}...</span>
                        <span>${deal.amount}</span>
                        <span>{deal.meetupLocation || 'No location'}</span>
                        <span>{new Date(deal.createdAt).toLocaleDateString()}</span>
                        {deal.verificationCode && (
                          <span className="text-purple-300">Code: {deal.verificationCode}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* Status dropdown */}
                      <select
                        value={deal.status}
                        onChange={(e) => handleStatusChange(deal.id, e.target.value as DealDraft['status'])}
                        className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-200
                                   focus:outline-none focus:border-purple-500/40"
                      >
                        {DEAL_STATUSES.map(status => (
                          <option key={status} value={status} className="bg-slate-900">
                            {status}
                          </option>
                        ))}
                      </select>

                      {/* Refund button */}
                      {deal.paymentStatus === 'paid' && (
                        <button
                          onClick={() => handleRefund(deal)}
                          disabled={refunding && refundDealId === deal.id}
                          className="px-3 py-2 rounded-lg text-sm bg-red-500/10 border border-red-500/20
                                     text-red-300 hover:bg-red-500/20 transition-all disabled:opacity-50"
                        >
                          {refunding && refundDealId === deal.id ? 'Refunding...' : 'Refund'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Events */}
                  {deal.events && deal.events.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <p className="text-xs text-slate-500 mb-2">Events:</p>
                      <div className="flex flex-wrap gap-2">
                        {deal.events.map((event, i) => (
                          <span key={i} className="text-xs px-2 py-1 rounded bg-white/5 text-slate-400">
                            {event.type} - {new Date(event.timestamp).toLocaleString()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Info notice */}
          <div className="glass-card p-6 mt-8">
            <h3 className="text-sm font-medium text-slate-300 mb-2">Admin Notes</h3>
            <ul className="text-xs text-slate-500 space-y-1">
              <li>Deals shown are from localStorage. Sign in and sync to see cloud-stored deals.</li>
              <li>Refund requires Stripe env vars to be configured on the server.</li>
              <li>Status changes are saved to localStorage immediately.</li>
              <li>In production, admin access would be restricted to verified accounts.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
