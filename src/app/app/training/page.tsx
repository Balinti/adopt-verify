'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import scenarios from '@/content/trainingScenarios.json';
import { getTrainingProgress, updateTrainingProgress } from '@/lib/localStorage';
import { useToast } from '@/components/Toast';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type RiskLevel = 'low' | 'medium' | 'high';
type Difficulty = 'beginner' | 'intermediate' | 'advanced';

interface Scenario {
  id: string;
  category: string;
  difficulty: Difficulty;
  text: string;
  correctAnswer: RiskLevel;
  explanation: string;
  flags: string[];
}

interface TrainingProgress {
  completedScenarios: string[];
  correctAnswers: number;
  totalAttempts: number;
  streak: number;
  bestStreak: number;
  categoryStats: Record<string, { correct: number; total: number }>;
  unlockedAdvanced: boolean;
  lastPlayedAt: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ADVANCED_UNLOCK_THRESHOLD = 20;
const MASTERY_ACCURACY_THRESHOLD = 0.8;
const MASTERY_MIN_ATTEMPTS = 5;
const AUTO_ADVANCE_MS = 3000;

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const RISK_CONFIG: Record<RiskLevel, { label: string; textClass: string; bgClass: string; icon: string }> = {
  low: { label: 'Low Risk', textClass: 'risk-low', bgClass: 'risk-bg-low', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  medium: { label: 'Medium Risk', textClass: 'risk-medium', bgClass: 'risk-bg-medium', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z' },
  high: { label: 'High Risk', textClass: 'risk-high', bgClass: 'risk-bg-high', icon: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z' },
};

const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  'shipping-only': 'Shipping Scams',
  'deposit-pressure': 'Deposit Pressure',
  'fake-rescue': 'Fake Rescue',
  'urgency-scripts': 'Urgency Scripts',
  'inconsistent-location': 'Inconsistent Location',
  'payment-off-platform': 'Off-Platform Payment',
  'too-cheap-purebred': 'Suspiciously Cheap',
  'stolen-photos': 'Stolen Photos',
  'legitimate': 'Legitimate Listings',
  'mixed-signals': 'Mixed Signals',
};

// ---------------------------------------------------------------------------
// Helper: shuffle array (Fisher-Yates)
// ---------------------------------------------------------------------------

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StreakCelebration({ streak }: { streak: number }) {
  if (streak < 3) return null;

  const milestones = [3, 5, 10, 15, 20, 25, 30];
  const isMilestone = milestones.includes(streak);

  return (
    <div className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-500
      ${isMilestone
        ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-red-500/20 border-amber-500/40 animate-pulse-glow'
        : 'bg-amber-500/10 border-amber-500/20'
      }`}
    >
      <svg className="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
        <path d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" />
      </svg>
      <span className="text-amber-300 font-semibold text-sm">
        {isMilestone ? `${streak} Streak! Amazing!` : `${streak} Streak`}
      </span>
    </div>
  );
}

function CategoryMasteryBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold
                     bg-emerald-500/20 border border-emerald-500/30 text-emerald-300">
      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
      </svg>
      Mastered
    </span>
  );
}

function ProgressRing({ percentage, size = 64, strokeWidth = 5 }: { percentage: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="rgba(255,255,255,0.05)"
        strokeWidth={strokeWidth}
        fill="none"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="url(#progressGradient)"
        strokeWidth={strokeWidth}
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-1000 ease-out"
      />
      <defs>
        <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#14b8a6" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function TrainingPage() {
  const { addToast } = useToast();

  // ---- State ----
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const [activeDifficulty, setActiveDifficulty] = useState<Difficulty>('beginner');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<RiskLevel | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [shuffledScenarios, setShuffledScenarios] = useState<Scenario[]>([]);
  const [showStats, setShowStats] = useState(false);
  const [scenarioTransition, setScenarioTransition] = useState(false);

  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- Load progress from localStorage ----
  useEffect(() => {
    const saved = getTrainingProgress();
    setProgress(saved);
  }, []);

  // ---- Derive categories from scenarios ----
  const allCategories = useMemo(() => {
    const cats = new Set((scenarios as Scenario[]).map(s => s.category));
    return Array.from(cats).sort();
  }, []);

  // ---- Filter and shuffle scenarios when difficulty or category changes ----
  useEffect(() => {
    let filtered = (scenarios as Scenario[]).filter(s => s.difficulty === activeDifficulty);
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(s => s.category === categoryFilter);
    }
    setShuffledScenarios(shuffleArray(filtered));
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setShowResult(false);
  }, [activeDifficulty, categoryFilter]);

  // ---- Current scenario ----
  const currentScenario = shuffledScenarios[currentIndex] ?? null;
  const totalFiltered = shuffledScenarios.length;

  // ---- Accuracy computation ----
  const accuracy = useMemo(() => {
    if (!progress || progress.totalAttempts === 0) return 0;
    return Math.round((progress.correctAnswers / progress.totalAttempts) * 100);
  }, [progress]);

  const completedCount = progress?.completedScenarios.length ?? 0;
  const totalScenarios = (scenarios as Scenario[]).length;

  // ---- Check if advanced is unlocked ----
  const advancedUnlocked = useMemo(() => {
    if (!progress) return false;
    return progress.unlockedAdvanced || progress.correctAnswers >= ADVANCED_UNLOCK_THRESHOLD;
  }, [progress]);

  // ---- Category mastery helper ----
  const isCategoryMastered = useCallback((cat: string) => {
    if (!progress) return false;
    const stats = progress.categoryStats[cat];
    if (!stats || stats.total < MASTERY_MIN_ATTEMPTS) return false;
    return (stats.correct / stats.total) >= MASTERY_ACCURACY_THRESHOLD;
  }, [progress]);

  const getCategoryAccuracy = useCallback((cat: string) => {
    if (!progress) return 0;
    const stats = progress.categoryStats[cat];
    if (!stats || stats.total === 0) return 0;
    return Math.round((stats.correct / stats.total) * 100);
  }, [progress]);

  const getCategoryAttempts = useCallback((cat: string) => {
    if (!progress) return 0;
    const stats = progress.categoryStats[cat];
    return stats?.total ?? 0;
  }, [progress]);

  // ---- Handle answer selection ----
  const handleAnswer = useCallback((answer: RiskLevel) => {
    if (!currentScenario || showResult || !progress) return;

    const correct = answer === currentScenario.correctAnswer;
    setSelectedAnswer(answer);
    setIsCorrect(correct);
    setShowResult(true);

    // Build updated progress
    const newStreak = correct ? progress.streak + 1 : 0;
    const newBestStreak = Math.max(progress.bestStreak, newStreak);
    const newCorrect = progress.correctAnswers + (correct ? 1 : 0);
    const newAttempts = progress.totalAttempts + 1;

    const catStats = { ...progress.categoryStats };
    const cat = currentScenario.category;
    if (!catStats[cat]) catStats[cat] = { correct: 0, total: 0 };
    catStats[cat] = {
      correct: catStats[cat].correct + (correct ? 1 : 0),
      total: catStats[cat].total + 1,
    };

    const completedScenarios = progress.completedScenarios.includes(currentScenario.id)
      ? progress.completedScenarios
      : [...progress.completedScenarios, currentScenario.id];

    const shouldUnlockAdvanced = newCorrect >= ADVANCED_UNLOCK_THRESHOLD;

    const updatedProgress: TrainingProgress = {
      completedScenarios,
      correctAnswers: newCorrect,
      totalAttempts: newAttempts,
      streak: newStreak,
      bestStreak: newBestStreak,
      categoryStats: catStats,
      unlockedAdvanced: progress.unlockedAdvanced || shouldUnlockAdvanced,
      lastPlayedAt: Date.now(),
    };

    setProgress(updatedProgress);
    updateTrainingProgress(updatedProgress);

    // Toast feedback
    if (correct) {
      addToast('Correct! Great eye for scam signals.', 'success');
    } else {
      addToast(`Incorrect -- the correct answer was ${RISK_CONFIG[currentScenario.correctAnswer].label}.`, 'error');
    }

    // Streak milestones
    if (correct && [5, 10, 15, 20, 25, 30].includes(newStreak)) {
      setTimeout(() => addToast(`${newStreak} in a row! You are on fire!`, 'warning'), 500);
    }

    // Advanced unlock notification
    if (shouldUnlockAdvanced && !progress.unlockedAdvanced) {
      setTimeout(() => addToast('Advanced tier unlocked! You have proven your skills.', 'success'), 1000);
    }

    // Category mastery notification
    if (catStats[cat].total >= MASTERY_MIN_ATTEMPTS && (catStats[cat].correct / catStats[cat].total) >= MASTERY_ACCURACY_THRESHOLD) {
      const displayName = CATEGORY_DISPLAY_NAMES[cat] || cat;
      if (!isCategoryMastered(cat)) {
        setTimeout(() => addToast(`Category "${displayName}" mastered!`, 'success'), 1200);
      }
    }

    // Auto-advance after delay
    autoAdvanceRef.current = setTimeout(() => {
      advanceToNext();
    }, AUTO_ADVANCE_MS);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScenario, showResult, progress, addToast, isCategoryMastered]);

  // ---- Advance to next scenario ----
  const advanceToNext = useCallback(() => {
    if (autoAdvanceRef.current) {
      clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }

    setScenarioTransition(true);
    setTimeout(() => {
      if (currentIndex < totalFiltered - 1) {
        setCurrentIndex(prev => prev + 1);
      } else {
        // Reshuffle and restart
        setShuffledScenarios(prev => shuffleArray(prev));
        setCurrentIndex(0);
      }
      setSelectedAnswer(null);
      setShowResult(false);
      setScenarioTransition(false);
    }, 300);
  }, [currentIndex, totalFiltered]);

  // ---- Cleanup timeout on unmount ----
  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    };
  }, []);

  // ---- Difficulty tab change ----
  const handleDifficultyChange = (diff: Difficulty) => {
    if (diff === 'advanced' && !advancedUnlocked) return;
    setActiveDifficulty(diff);
  };

  // ---- Loading state ----
  if (!progress) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass-card p-12 text-center">
          <div className="w-8 h-8 border-2 border-purple-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading training module...</p>
        </div>
      </div>
    );
  }

  // ---- Render ----
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* ================================================================= */}
      {/* Header */}
      {/* ================================================================= */}
      <div className="text-center mb-8 animate-fade-in">
        <h1 className="text-3xl sm:text-4xl font-bold mb-2">
          <span className="gradient-text">Scam Signal</span> Training
        </h1>
        <p className="text-slate-400 max-w-2xl mx-auto">
          Sharpen your ability to detect pet adoption scams. Classify each scenario by risk level,
          build streaks, master categories, and unlock advanced challenges.
        </p>
      </div>

      {/* ================================================================= */}
      {/* Progress Dashboard */}
      {/* ================================================================= */}
      <div className="glass-card p-6 mb-8 animate-scale-in">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mb-6">
          {/* Accuracy ring */}
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-2">
              <ProgressRing percentage={accuracy} size={72} strokeWidth={6} />
              <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-white">
                {accuracy}%
              </span>
            </div>
            <span className="text-xs text-slate-400">Accuracy</span>
          </div>

          {/* Streak */}
          <div className="flex flex-col items-center text-center">
            <div className="text-3xl font-bold gradient-text mb-1">{progress.streak}</div>
            <span className="text-xs text-slate-400">Current Streak</span>
            <span className="text-[10px] text-slate-500 mt-0.5">Best: {progress.bestStreak}</span>
          </div>

          {/* Completed */}
          <div className="flex flex-col items-center text-center">
            <div className="text-3xl font-bold gradient-text mb-1">{completedCount}</div>
            <span className="text-xs text-slate-400">Completed</span>
            <span className="text-[10px] text-slate-500 mt-0.5">of {totalScenarios} scenarios</span>
          </div>

          {/* Total correct */}
          <div className="flex flex-col items-center text-center">
            <div className="text-3xl font-bold gradient-text mb-1">{progress.correctAnswers}</div>
            <span className="text-xs text-slate-400">Correct Answers</span>
            <span className="text-[10px] text-slate-500 mt-0.5">of {progress.totalAttempts} attempts</span>
          </div>
        </div>

        {/* Category mastery bars */}
        <div className="border-t border-white/5 pt-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-slate-300">Category Mastery</h3>
            <button
              onClick={() => setShowStats(!showStats)}
              className="text-xs text-purple-400 hover:text-purple-300 transition-colors"
            >
              {showStats ? 'Hide Details' : 'Show Details'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {allCategories.map(cat => {
              const acc = getCategoryAccuracy(cat);
              const attempts = getCategoryAttempts(cat);
              const mastered = isCategoryMastered(cat);
              const displayName = CATEGORY_DISPLAY_NAMES[cat] || cat;

              return (
                <div key={cat} className="group">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-300">{displayName}</span>
                      {mastered && <CategoryMasteryBadge />}
                    </div>
                    <span className="text-slate-500">
                      {attempts > 0 ? `${acc}%` : '--'}{showStats && attempts > 0 ? ` (${attempts})` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ease-out
                        ${mastered
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-gradient-to-r from-purple-500 to-teal-500'
                        }
                        ${acc > 0 ? 'progress-bar-glow' : ''}`}
                      style={{ width: `${acc}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Streak celebration */}
        {progress.streak >= 3 && (
          <div className="mt-4 flex justify-center">
            <StreakCelebration streak={progress.streak} />
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* Statistics Panel (collapsible) */}
      {/* ================================================================= */}
      {showStats && (
        <div className="glass-card p-6 mb-8 animate-scale-in">
          <h3 className="text-lg font-semibold gradient-text mb-4">Detailed Statistics</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left py-2 text-slate-400 font-medium">Category</th>
                  <th className="text-center py-2 text-slate-400 font-medium">Attempts</th>
                  <th className="text-center py-2 text-slate-400 font-medium">Correct</th>
                  <th className="text-center py-2 text-slate-400 font-medium">Accuracy</th>
                  <th className="text-center py-2 text-slate-400 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {allCategories.map(cat => {
                  const stats = progress.categoryStats[cat];
                  const attempts = stats?.total ?? 0;
                  const correct = stats?.correct ?? 0;
                  const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
                  const mastered = isCategoryMastered(cat);
                  const displayName = CATEGORY_DISPLAY_NAMES[cat] || cat;

                  return (
                    <tr key={cat} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                      <td className="py-2.5 text-slate-200">{displayName}</td>
                      <td className="py-2.5 text-center text-slate-400">{attempts}</td>
                      <td className="py-2.5 text-center text-slate-400">{correct}</td>
                      <td className="py-2.5 text-center">
                        <span className={acc >= 80 ? 'risk-low' : acc >= 50 ? 'risk-medium' : attempts > 0 ? 'risk-high' : 'text-slate-500'}>
                          {attempts > 0 ? `${acc}%` : '--'}
                        </span>
                      </td>
                      <td className="py-2.5 text-center">
                        {mastered ? (
                          <CategoryMasteryBadge />
                        ) : attempts >= MASTERY_MIN_ATTEMPTS ? (
                          <span className="text-xs text-slate-500">In progress</span>
                        ) : (
                          <span className="text-xs text-slate-600">
                            {attempts > 0 ? `${MASTERY_MIN_ATTEMPTS - attempts} more` : 'Not started'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* Difficulty Tabs + Category Filter */}
      {/* ================================================================= */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        {/* Difficulty tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          {(['beginner', 'intermediate', 'advanced'] as Difficulty[]).map(diff => {
            const isLocked = diff === 'advanced' && !advancedUnlocked;
            const isActive = activeDifficulty === diff;

            return (
              <button
                key={diff}
                onClick={() => handleDifficultyChange(diff)}
                disabled={isLocked}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200
                  ${isActive
                    ? 'bg-purple-500/20 text-purple-200 border border-purple-500/30 shadow-lg shadow-purple-500/10'
                    : isLocked
                      ? 'text-slate-600 cursor-not-allowed'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                title={isLocked ? `Unlock with ${ADVANCED_UNLOCK_THRESHOLD}+ correct answers (${progress.correctAnswers}/${ADVANCED_UNLOCK_THRESHOLD})` : ''}
              >
                <span className="flex items-center gap-1.5">
                  {DIFFICULTY_LABELS[diff]}
                  {isLocked && (
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  )}
                </span>
                {isLocked && (
                  <span className="absolute -top-2 -right-2 text-[9px] bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded-full">
                    {progress.correctAnswers}/{ADVANCED_UNLOCK_THRESHOLD}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Category filter */}
        <div className="relative">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="appearance-none bg-white/[0.03] border border-white/[0.06] text-slate-300
                       rounded-xl px-4 py-2 pr-10 text-sm cursor-pointer
                       hover:bg-white/[0.06] hover:border-purple-500/20 transition-all duration-200
                       focus:outline-none focus:ring-1 focus:ring-purple-500/30"
          >
            <option value="all">All Categories</option>
            {allCategories.map(cat => (
              <option key={cat} value={cat}>
                {CATEGORY_DISPLAY_NAMES[cat] || cat}
              </option>
            ))}
          </select>
          <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* ================================================================= */}
      {/* Scenario Card */}
      {/* ================================================================= */}
      {currentScenario ? (
        <div className={`transition-all duration-300 ${scenarioTransition ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'}`}>
          {/* Scenario info bar */}
          <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.06]">
                {CATEGORY_DISPLAY_NAMES[currentScenario.category] || currentScenario.category}
              </span>
              <span>
                {currentIndex + 1} / {totalFiltered}
              </span>
            </div>
            <span className="capitalize">{currentScenario.difficulty}</span>
          </div>

          {/* Listing text card */}
          <div className="glass-card p-6 sm:p-8 mb-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="shrink-0 w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20
                              flex items-center justify-center">
                <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Listing / DM Text</h3>
              </div>
            </div>

            <blockquote className="text-slate-200 leading-relaxed text-[15px] sm:text-base border-l-2 border-purple-500/30 pl-4 italic">
              {currentScenario.text}
            </blockquote>

            {/* Question prompt */}
            <div className="mt-6 text-center">
              <p className="text-sm text-slate-400 mb-4">
                What risk level would you assign to this scenario?
              </p>

              {/* Answer buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                {(['low', 'medium', 'high'] as RiskLevel[]).map(level => {
                  const config = RISK_CONFIG[level];
                  const isSelected = selectedAnswer === level;
                  const isCorrectAnswer = showResult && level === currentScenario.correctAnswer;
                  const isWrongAnswer = showResult && isSelected && !isCorrect;

                  return (
                    <button
                      key={level}
                      onClick={() => handleAnswer(level)}
                      disabled={showResult}
                      className={`relative w-full sm:w-auto px-6 py-3 rounded-xl font-medium text-sm
                        transition-all duration-300 border
                        ${showResult
                          ? isCorrectAnswer
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200 ring-2 ring-emerald-500/30 scale-105'
                            : isWrongAnswer
                              ? 'bg-red-500/20 border-red-500/40 text-red-300 opacity-70'
                              : 'bg-white/[0.02] border-white/[0.06] text-slate-500 opacity-50'
                          : `${config.bgClass} border hover:scale-105 hover:shadow-lg active:scale-100 cursor-pointer`
                        }
                      `}
                    >
                      <span className="flex items-center justify-center gap-2">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={config.icon} />
                        </svg>
                        {config.label}
                        {isCorrectAnswer && showResult && (
                          <svg className="w-4 h-4 text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                        {isWrongAnswer && (
                          <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                          </svg>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* Result / Explanation Panel */}
          {/* ================================================================= */}
          {showResult && (
            <div className={`animate-scale-in ${isCorrect ? 'risk-bg-low' : 'risk-bg-high'} border rounded-2xl p-6 mb-6`}>
              <div className="flex items-start gap-3 mb-4">
                <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center
                  ${isCorrect ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                  {isCorrect ? (
                    <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 className={`font-semibold text-lg ${isCorrect ? 'text-emerald-300' : 'text-red-300'}`}>
                    {isCorrect ? 'Correct!' : 'Not quite.'}
                  </h3>
                  <p className="text-sm text-slate-300 mt-0.5">
                    The correct answer is <span className={`font-semibold ${RISK_CONFIG[currentScenario.correctAnswer].textClass}`}>
                      {RISK_CONFIG[currentScenario.correctAnswer].label}
                    </span>
                  </p>
                </div>
              </div>

              {/* Explanation */}
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                {currentScenario.explanation}
              </p>

              {/* Flags */}
              <div className="mb-4">
                <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Key Signals Identified</h4>
                <div className="flex flex-wrap gap-2">
                  {currentScenario.flags.map((flag, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs
                                 bg-white/[0.05] border border-white/[0.08] text-slate-300
                                 animate-fade-in"
                      style={{ animationDelay: `${i * 80}ms` }}
                    >
                      <svg className="w-3 h-3 text-purple-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M3 6a3 3 0 013-3h10l-4 6 4 6H6a3 3 0 01-3-3V6z" clipRule="evenodd" />
                      </svg>
                      {flag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Next button */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Auto-advancing in a moment...</span>
                <button
                  onClick={advanceToNext}
                  className="btn-primary px-5 py-2 text-sm flex items-center gap-2"
                >
                  Next Scenario
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ================================================================= */
        /* Empty state */
        /* ================================================================= */
        <div className="glass-card p-12 text-center animate-fade-in">
          <svg className="w-16 h-16 mx-auto text-slate-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <h3 className="text-xl font-semibold text-slate-300 mb-2">No scenarios found</h3>
          <p className="text-slate-500 mb-6">
            No scenarios match the current filters. Try changing the difficulty or category filter.
          </p>
          <button
            onClick={() => { setCategoryFilter('all'); setActiveDifficulty('beginner'); }}
            className="btn-secondary text-sm"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* Bottom: Unlock progress for Advanced */}
      {/* ================================================================= */}
      {!advancedUnlocked && (
        <div className="glass-card p-4 mt-8 animate-fade-in">
          <div className="flex items-center gap-4">
            <svg className="w-8 h-8 text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-slate-300">Advanced Tier Unlock Progress</span>
                <span className="text-xs text-slate-500">{progress.correctAnswers} / {ADVANCED_UNLOCK_THRESHOLD} correct</span>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 to-teal-500 progress-bar-glow transition-all duration-700"
                  style={{ width: `${Math.min(100, (progress.correctAnswers / ADVANCED_UNLOCK_THRESHOLD) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
