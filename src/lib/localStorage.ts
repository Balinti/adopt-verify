// localStorage helpers for anonymous-first data persistence

export interface ScanResult {
  id: string;
  text: string;
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  flags: Array<{ id: string; title: string; severity: string }>;
  timestamp: number;
}

export interface TrainingProgress {
  completedScenarios: string[];
  correctAnswers: number;
  totalAttempts: number;
  streak: number;
  bestStreak: number;
  categoryStats: Record<string, { correct: number; total: number }>;
  unlockedAdvanced: boolean;
  lastPlayedAt: number;
}

export interface DealDraft {
  id: string;
  amount: number;
  petDescription: string;
  sellerContact: string;
  meetupLocation: string;
  meetupWindow: string;
  partnerId?: string;
  status: 'draft' | 'created' | 'seller_agreed' | 'id_verified' | 'meetup_verified' | 'chip_captured' | 'complete' | 'cancelled';
  paymentStatus?: 'none' | 'paid' | 'refunded';
  paymentSessionId?: string;
  verificationCode?: string;
  chipNumber?: string;
  verifierNotes?: string;
  uid?: string;
  createdAt: number;
  updatedAt: number;
  events?: Array<{ type: string; timestamp: number; details?: string }>;
}

const KEYS = {
  scans: 'av_scans',
  training: 'av_training_progress',
  deals: 'av_deals',
  migrated: 'av_migrated',
  adminMode: 'av_admin_mode',
};

function getItem<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return defaultValue;
    return JSON.parse(stored);
  } catch {
    return defaultValue;
  }
}

function setItem(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

// Scans
export function getScans(): ScanResult[] {
  return getItem<ScanResult[]>(KEYS.scans, []);
}

export function addScan(scan: ScanResult): void {
  const scans = getScans();
  scans.unshift(scan);
  if (scans.length > 50) scans.pop();
  setItem(KEYS.scans, scans);
}

// Training Progress
export function getTrainingProgress(): TrainingProgress {
  return getItem<TrainingProgress>(KEYS.training, {
    completedScenarios: [],
    correctAnswers: 0,
    totalAttempts: 0,
    streak: 0,
    bestStreak: 0,
    categoryStats: {},
    unlockedAdvanced: false,
    lastPlayedAt: 0,
  });
}

export function updateTrainingProgress(update: Partial<TrainingProgress>): void {
  const current = getTrainingProgress();
  setItem(KEYS.training, { ...current, ...update });
}

// Deals
export function getDeals(): DealDraft[] {
  return getItem<DealDraft[]>(KEYS.deals, []);
}

export function addDeal(deal: DealDraft): void {
  const deals = getDeals();
  deals.unshift(deal);
  setItem(KEYS.deals, deals);
}

export function updateDeal(dealId: string, update: Partial<DealDraft>): void {
  const deals = getDeals();
  const index = deals.findIndex(d => d.id === dealId);
  if (index >= 0) {
    deals[index] = { ...deals[index], ...update, updatedAt: Date.now() };
    setItem(KEYS.deals, deals);
  }
}

export function getDealById(dealId: string): DealDraft | null {
  const deals = getDeals();
  return deals.find(d => d.id === dealId) || null;
}

// Admin mode
export function isAdminMode(): boolean {
  return getItem<boolean>(KEYS.adminMode, false);
}

export function setAdminMode(enabled: boolean): void {
  setItem(KEYS.adminMode, enabled);
}

// Migration check
export function isMigrated(): boolean {
  return getItem<boolean>(KEYS.migrated, false);
}
