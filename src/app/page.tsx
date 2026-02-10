import Link from 'next/link';

const steps = [
  {
    num: '01',
    title: 'Scan the Listing',
    desc: 'Paste any pet listing or DM text. Our engine analyzes it for known scam patterns and risk signals.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Start Protected Checkout',
    desc: 'Create a deal with meetup details and a partner verification location. Share the link with the seller.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Meet & Verify',
    desc: 'Meet at the partner location. Staff verifies ID, scans microchip, and confirms the handoff.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
      </svg>
    ),
  },
];

const stats = [
  { value: '10+', label: 'Scam Patterns Detected' },
  { value: '60+', label: 'Training Scenarios' },
  { value: '8', label: 'Partner Locations' },
  { value: '5-Step', label: 'Verification Protocol' },
];

export default function HomePage() {
  return (
    <div className="relative">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-purple-900/20 via-transparent to-transparent" />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl" />
        <div className="absolute top-40 right-1/4 w-72 h-72 bg-teal-600/10 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-28">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10
                            border border-purple-500/20 text-purple-300 text-sm mb-8 animate-fade-in">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Scam-resistant pet rehoming protocol
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
              <span className="gradient-text">Safe Rehome</span>
              <br />
              <span className="text-white">Checkout</span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
              Analyze pet listings for scam signals, create protected checkout deals with
              in-person verification, and rehome with confidence.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/app/scam-signal" className="btn-primary text-lg px-8 py-4 animate-pulse-glow">
                Try Scam Scanner Free
              </Link>
              <Link href="/app/training" className="btn-secondary text-lg px-8 py-4">
                Train Your Eye
              </Link>
            </div>

            <p className="text-xs text-slate-500 mt-4">No signup required. Start scanning immediately.</p>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="border-y border-white/5 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map(stat => (
              <div key={stat.label} className="text-center">
                <div className="text-2xl sm:text-3xl font-bold gradient-text">{stat.value}</div>
                <div className="text-sm text-slate-500 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              How <span className="gradient-text">AdoptVerify</span> Works
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              Three objective steps that reduce risk and create documented proof of a legitimate handoff.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {steps.map(step => (
              <div key={step.num} className="glass-card-hover p-8 group">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-xs font-mono text-purple-400/60">{step.num}</span>
                  <div className="text-purple-400 group-hover:text-teal-400 transition-colors">
                    {step.icon}
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">{step.title}</h3>
                <p className="text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-white/[0.01]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-6">
                Train Your <span className="gradient-text-warm">Scam Detection</span> Skills
              </h2>
              <p className="text-slate-400 mb-8 leading-relaxed">
                60+ real-world scenarios across 10 categories. Classify risk levels, build streaks,
                unlock advanced patterns, and master the art of spotting pet adoption scams.
              </p>
              <div className="space-y-4">
                {['Shipping-only scams', 'Deposit pressure tactics', 'Fake rescue organizations',
                  'Urgency manipulation', 'Payment off-platform tricks'].map(item => (
                  <div key={item} className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded-full bg-purple-500/20 flex items-center justify-center">
                      <svg className="w-3 h-3 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="text-slate-300">{item}</span>
                  </div>
                ))}
              </div>
              <Link href="/app/training" className="btn-primary inline-block mt-8">
                Start Training
              </Link>
            </div>
            <div className="glass-card p-8">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-400">Your Progress</span>
                  <span className="text-sm text-purple-300">Demo</span>
                </div>
                {['Shipping Scams', 'Deposit Pressure', 'Fake Rescue', 'Urgency Scripts', 'Legitimate'].map((cat, i) => (
                  <div key={cat}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-300">{cat}</span>
                      <span className="text-slate-500">{[85, 72, 60, 45, 90][i]}%</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full progress-bar-glow bg-gradient-to-r from-purple-500 to-teal-500"
                        style={{ width: `${[85, 72, 60, 45, 90][i]}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Partner locations teaser */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            <span className="gradient-text">Verification Partners</span> Nationwide
          </h2>
          <p className="text-slate-400 max-w-xl mx-auto mb-12">
            Meet at a trusted partner location for chip scanning, ID verification, and documented handoff.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {['Austin, TX', 'Portland, OR', 'Denver, CO', 'Chicago, IL',
              'Nashville, TN', 'Seattle, WA', 'Miami, FL', 'San Francisco, CA'].map(city => (
              <div key={city} className="glass-card-hover p-4 text-center">
                <div className="text-2xl mb-2">
                  <svg className="w-6 h-6 mx-auto text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <span className="text-sm text-slate-300">{city}</span>
              </div>
            ))}
          </div>
          <Link href="/app/deal/new" className="btn-primary inline-block mt-10">
            Start a Protected Deal
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-gradient-to-b from-transparent via-purple-950/20 to-transparent">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6">
            Ready to Rehome <span className="gradient-text">Safely</span>?
          </h2>
          <p className="text-slate-400 mb-8">
            No signup needed. Scan a listing in seconds and see if it passes the sniff test.
          </p>
          <Link href="/app/scam-signal" className="btn-primary text-lg px-10 py-4">
            Try Scam Scanner Now
          </Link>
        </div>
      </section>
    </div>
  );
}
