'use client';

import { useState, useEffect, useRef } from 'react';
import { analyzeText, type ScamAnalysisResult } from '@/lib/scamSignalEngine';
import { addScan, getScans, type ScanResult } from '@/lib/localStorage';
import { useToast } from '@/components/Toast';
import Link from 'next/link';

// ---------------------------------------------------------------------------
// Severity helpers
// ---------------------------------------------------------------------------

function severityColor(severity: string): string {
  switch (severity) {
    case 'critical': return 'text-red-400';
    case 'high': return 'text-orange-400';
    case 'medium': return 'text-amber-400';
    case 'low': return 'text-emerald-400';
    default: return 'text-slate-400';
  }
}

function severityBg(severity: string): string {
  switch (severity) {
    case 'critical': return 'bg-red-500/20 border-red-500/30';
    case 'high': return 'bg-orange-500/20 border-orange-500/30';
    case 'medium': return 'bg-amber-500/20 border-amber-500/30';
    case 'low': return 'bg-emerald-500/20 border-emerald-500/30';
    default: return 'bg-white/5 border-white/10';
  }
}

function severityIcon(severity: string): string {
  switch (severity) {
    case 'critical': return '!!';
    case 'high': return '!';
    case 'medium': return '~';
    case 'low': return '-';
    default: return '-';
  }
}

// ---------------------------------------------------------------------------
// Risk gauge color helpers
// ---------------------------------------------------------------------------

function riskStrokeColor(score: number): string {
  if (score <= 30) return '#34d399';   // emerald-400
  if (score <= 60) return '#fbbf24';   // amber-400
  return '#f87171';                     // red-400
}

function riskGlowColor(score: number): string {
  if (score <= 30) return 'rgba(52,211,153,0.35)';
  if (score <= 60) return 'rgba(251,191,36,0.35)';
  return 'rgba(248,113,113,0.35)';
}

function riskLevelClass(level: string): string {
  switch (level) {
    case 'low': return 'risk-low';
    case 'medium': return 'risk-medium';
    case 'high': return 'risk-high';
    default: return 'text-slate-400';
  }
}

function riskBadgeClass(level: string): string {
  switch (level) {
    case 'low': return 'risk-bg-low';
    case 'medium': return 'risk-bg-medium';
    case 'high': return 'risk-bg-high';
    default: return 'bg-white/5';
  }
}

// ---------------------------------------------------------------------------
// Circular Gauge Component
// ---------------------------------------------------------------------------

function RiskGauge({ score, size = 180 }: { score: number; size?: number }) {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const strokeColor = riskStrokeColor(score);
  const glow = riskGlowColor(score);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={10}
        />
        {/* Progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          style={{
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1), stroke 0.6s ease',
            filter: `drop-shadow(0 0 8px ${glow})`,
          }}
        />
      </svg>
      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-4xl font-bold tabular-nums"
          style={{ color: strokeColor, transition: 'color 0.6s ease' }}
        >
          {score}
        </span>
        <span className="text-xs text-slate-500 uppercase tracking-wider mt-1">Risk Score</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skeleton Loader
// ---------------------------------------------------------------------------

function AnalysisSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Gauge skeleton */}
      <div className="flex justify-center">
        <div className="skeleton w-[180px] h-[180px] rounded-full" />
      </div>
      {/* Summary skeleton */}
      <div className="space-y-3">
        <div className="skeleton h-4 w-3/4 mx-auto" />
        <div className="skeleton h-4 w-1/2 mx-auto" />
      </div>
      {/* Flag skeletons */}
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="glass-card p-5">
            <div className="skeleton h-5 w-48 mb-3" />
            <div className="skeleton h-3 w-full mb-2" />
            <div className="skeleton h-3 w-2/3" />
          </div>
        ))}
      </div>
      {/* Actions skeleton */}
      <div className="glass-card p-5 space-y-3">
        <div className="skeleton h-5 w-56 mb-2" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-start gap-3">
            <div className="skeleton w-5 h-5 rounded" />
            <div className="skeleton h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page Component
// ---------------------------------------------------------------------------

export default function ScamSignalPage() {
  const [inputText, setInputText] = useState('');
  const [result, setResult] = useState<ScamAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanHistory, setScanHistory] = useState<ScanResult[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkedActions, setCheckedActions] = useState<Set<number>>(new Set());
  const resultRef = useRef<HTMLDivElement>(null);
  const { addToast } = useToast();

  // Load scan history on mount
  useEffect(() => {
    setScanHistory(getScans());
  }, []);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function handleScan() {
    if (!inputText.trim()) {
      addToast('Please paste some text to analyze.', 'warning');
      return;
    }

    setResult(null);
    setIsAnalyzing(true);
    setCheckedActions(new Set());

    // Simulate analysis delay for UX
    setTimeout(() => {
      const analysis = analyzeText(inputText);
      setResult(analysis);
      setIsAnalyzing(false);

      // Save to localStorage
      const scanRecord: ScanResult = {
        id: Date.now().toString(36) + Math.random().toString(36).substring(2, 8),
        text: inputText.substring(0, 200),
        riskScore: analysis.riskScore,
        riskLevel: analysis.riskLevel,
        flags: analysis.flags.map((f) => ({ id: f.id, title: f.title, severity: f.severity })),
        timestamp: Date.now(),
      };
      addScan(scanRecord);
      setScanHistory(getScans());

      addToast(
        analysis.riskScore <= 30
          ? 'Scan complete - low risk detected.'
          : analysis.riskScore <= 60
            ? 'Scan complete - moderate risk signals found.'
            : 'Scan complete - high risk signals detected!',
        analysis.riskScore <= 30 ? 'success' : analysis.riskScore <= 60 ? 'warning' : 'error',
      );

      // Scroll to results
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }, 1500);
  }

  function handleCopyReply(text: string, title: string) {
    navigator.clipboard.writeText(text).then(() => {
      addToast(`Copied "${title}" to clipboard.`, 'success');
    }).catch(() => {
      addToast('Failed to copy to clipboard.', 'error');
    });
  }

  function toggleAction(index: number) {
    setCheckedActions((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  function handleLoadFromHistory(scan: ScanResult) {
    setInputText(scan.text);
    setHistoryOpen(false);
    addToast('Loaded scan text from history.', 'info');
  }

  function formatTimestamp(ts: number): string {
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      {/* Page Header */}
      <div className="text-center mb-10 animate-fade-in">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10
                        border border-purple-500/20 text-purple-300 text-sm mb-6">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          No signup required
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold mb-4">
          <span className="gradient-text">Scam Signal</span>{' '}
          <span className="text-white">Scanner</span>
        </h1>
        <p className="text-slate-400 max-w-xl mx-auto leading-relaxed">
          Paste any pet listing, DM, or message below. Our engine analyzes it against 10+ known
          scam patterns and gives you an instant risk assessment.
        </p>
      </div>

      {/* Input Area */}
      <div className="glass-card p-6 sm:p-8 mb-8 animate-scale-in">
        <label htmlFor="listing-input" className="block text-sm font-medium text-slate-300 mb-3">
          Pet Listing or Message Text
        </label>
        <textarea
          id="listing-input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={"Paste the pet listing description, DM conversation, or any suspicious message here...\n\nExample: \"Beautiful French Bulldog puppies, AKC registered, only $200! Shipping available nationwide. Send deposit via Zelle to secure your puppy. First come first served, won't last long!!!\""}
          rows={8}
          className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-3.5
                     text-slate-200 placeholder-slate-600 resize-y
                     focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/30
                     transition-all duration-200 text-sm leading-relaxed"
        />
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mt-5">
          <div className="text-xs text-slate-600">
            {inputText.length > 0 && (
              <span>{inputText.length} characters / {inputText.split(/\s+/).filter(Boolean).length} words</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {inputText.length > 0 && (
              <button
                onClick={() => { setInputText(''); setResult(null); }}
                className="btn-secondary text-sm px-4 py-2.5"
              >
                Clear
              </button>
            )}
            <button
              onClick={handleScan}
              disabled={isAnalyzing || !inputText.trim()}
              className="btn-primary text-sm px-6 py-2.5 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Analyzing...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Scan for Scam Signals
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isAnalyzing && (
        <div className="mb-8">
          <AnalysisSkeleton />
        </div>
      )}

      {/* Results */}
      {result && !isAnalyzing && (
        <div ref={resultRef} className="space-y-8 animate-scale-in">

          {/* Risk Score Gauge + Summary */}
          <div className="glass-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-center gap-8">
              {/* Gauge */}
              <div className="flex-shrink-0">
                <RiskGauge score={result.riskScore} />
              </div>

              {/* Summary + Badge */}
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-3 mb-4">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold uppercase tracking-wide ${riskBadgeClass(result.riskLevel)}`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        result.riskLevel === 'low' ? 'bg-emerald-400' :
                        result.riskLevel === 'medium' ? 'bg-amber-400' :
                        'bg-red-400'
                      } ${result.riskLevel === 'high' ? 'animate-pulse' : ''}`}
                    />
                    <span className={riskLevelClass(result.riskLevel)}>
                      {result.riskLevel} risk
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">
                    {result.flags.length} signal{result.flags.length !== 1 ? 's' : ''} detected
                  </span>
                </div>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {result.summary}
                </p>
              </div>
            </div>
          </div>

          {/* Flags */}
          {result.flags.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                Detected Signals
              </h2>
              <div className="space-y-4">
                {result.flags.map((flag, idx) => (
                  <div
                    key={flag.id}
                    className="glass-card-hover p-5"
                    style={{ animationDelay: `${idx * 80}ms` }}
                  >
                    {/* Header row */}
                    <div className="flex items-start gap-3 mb-3">
                      <span
                        className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border ${severityBg(flag.severity)} ${severityColor(flag.severity)}`}
                      >
                        {severityIcon(flag.severity)}
                      </span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-white">{flag.title}</h3>
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${severityBg(flag.severity)} ${severityColor(flag.severity)}`}
                          >
                            {flag.severity}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Evidence */}
                    <div className="ml-10 mb-3">
                      <div className="bg-white/[0.03] border-l-2 border-purple-500/40 rounded-r-lg px-4 py-2.5">
                        <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Evidence</p>
                        <p className="text-sm text-purple-200 italic leading-relaxed">
                          &ldquo;{flag.evidence}&rdquo;
                        </p>
                      </div>
                    </div>

                    {/* Explanation */}
                    <div className="ml-10">
                      <p className="text-sm text-slate-400 leading-relaxed">{flag.explanation}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommended Actions Checklist */}
          <div>
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              Recommended Actions
            </h2>
            <div className="glass-card p-5 sm:p-6">
              <div className="space-y-3">
                {result.recommendedActions.map((action, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-3 cursor-pointer group"
                    onClick={() => toggleAction(idx)}
                  >
                    <div
                      className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded border transition-all duration-200 flex items-center justify-center
                        ${checkedActions.has(idx)
                          ? 'bg-teal-500/30 border-teal-500/50'
                          : 'bg-white/[0.03] border-white/10 group-hover:border-purple-500/30'
                        }`}
                    >
                      {checkedActions.has(idx) && (
                        <svg className="w-3 h-3 text-teal-400" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    <span
                      className={`text-sm leading-relaxed transition-colors duration-200 ${
                        checkedActions.has(idx) ? 'text-slate-500 line-through' : 'text-slate-300'
                      }`}
                    >
                      {action}
                    </span>
                  </label>
                ))}
              </div>
              {result.recommendedActions.length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    {checkedActions.size}/{result.recommendedActions.length} completed
                  </span>
                  <div className="h-1.5 flex-1 max-w-[200px] ml-4 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-teal-500 transition-all duration-500 progress-bar-glow"
                      style={{ width: `${result.recommendedActions.length > 0 ? (checkedActions.size / result.recommendedActions.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Safe Reply Templates */}
          {result.safeReplyTemplates.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                Safe Reply Templates
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Use these vetted responses when communicating with the seller. Click &ldquo;Copy&rdquo; to copy to clipboard.
              </p>
              <div className="space-y-4">
                {result.safeReplyTemplates.map((template) => (
                  <div key={template.id} className="glass-card-hover p-5">
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <h3 className="text-sm font-semibold text-purple-200">{template.title}</h3>
                      <button
                        onClick={() => handleCopyReply(template.text, template.title)}
                        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                                   bg-white/5 border border-white/10 text-xs text-slate-300
                                   hover:bg-purple-500/20 hover:border-purple-500/30 hover:text-purple-200
                                   transition-all duration-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                        </svg>
                        Copy
                      </button>
                    </div>
                    <p className="text-sm text-slate-400 leading-relaxed">{template.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Start Protected Deal CTA */}
          <div className="glass-card p-6 sm:p-8 text-center bg-gradient-to-br from-purple-900/20 via-transparent to-teal-900/20">
            <h3 className="text-xl font-bold text-white mb-3">
              Want extra protection?
            </h3>
            <p className="text-sm text-slate-400 mb-6 max-w-md mx-auto">
              Create a Protected Deal with ID verification, in-person meetup, and microchip scanning
              at a trusted partner location.
            </p>
            <Link
              href="/app/deal/new"
              className="btn-primary inline-flex items-center gap-2 text-base px-8 py-3.5"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Start Protected Deal
            </Link>
          </div>
        </div>
      )}

      {/* Scan History Panel */}
      {scanHistory.length > 0 && (
        <div className="mt-12 animate-fade-in">
          <button
            onClick={() => setHistoryOpen(!historyOpen)}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition-colors mb-4 group"
          >
            <svg
              className={`w-4 h-4 transition-transform duration-200 ${historyOpen ? 'rotate-90' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <svg className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Scan History ({scanHistory.length})
          </button>

          {historyOpen && (
            <div className="glass-card p-4 sm:p-5 animate-fade-in max-h-[400px] overflow-y-auto">
              <div className="space-y-3">
                {scanHistory.map((scan) => (
                  <button
                    key={scan.id}
                    onClick={() => handleLoadFromHistory(scan)}
                    className="w-full text-left glass-card-hover p-4 group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider ${riskBadgeClass(scan.riskLevel)}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              scan.riskLevel === 'low' ? 'bg-emerald-400' :
                              scan.riskLevel === 'medium' ? 'bg-amber-400' :
                              'bg-red-400'
                            }`}
                          />
                          <span className={riskLevelClass(scan.riskLevel)}>
                            {scan.riskScore}/100
                          </span>
                        </span>
                        <span className="text-xs text-slate-500">
                          {scan.flags.length} flag{scan.flags.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <span className="text-xs text-slate-600">{formatTimestamp(scan.timestamp)}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate leading-relaxed">
                      {scan.text}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {scan.flags.slice(0, 3).map((f) => (
                        <span
                          key={f.id}
                          className={`text-[9px] px-1.5 py-0.5 rounded border ${severityBg(f.severity)} ${severityColor(f.severity)}`}
                        >
                          {f.title}
                        </span>
                      ))}
                      {scan.flags.length > 3 && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-500">
                          +{scan.flags.length - 3} more
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
