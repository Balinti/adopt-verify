import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import { ToastProvider } from '@/components/Toast';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AdoptVerify - Safe Rehome Checkout',
  description: 'Scam-resistant pet adoption verification. Analyze listings for risk signals and use protected checkout for safe rehoming.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-slate-950 text-slate-100 antialiased`}>
        <ToastProvider>
          <Header />
          <main className="min-h-[calc(100vh-4rem)]">
            {children}
          </main>
          <footer className="border-t border-white/5 py-8 px-4">
            <div className="max-w-7xl mx-auto text-center text-sm text-slate-500">
              <p className="mb-2">AdoptVerify helps reduce risk in pet rehoming transactions.</p>
              <p className="text-xs text-slate-600">
                Disclaimer: AdoptVerify is not a guarantee of pet health, ownership, or transaction safety.
                Verification captures attendance, ID status, and microchip data. Not a legal or financial service.
                Payment features use a protected checkout protocol (MVP simulation, not escrow).
              </p>
            </div>
          </footer>
        </ToastProvider>
      </body>
    </html>
  );
}
