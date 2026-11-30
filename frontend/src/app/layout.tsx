import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'UrbanMind AI — Intelligent City Problem Prediction Platform',
  description:
    'Turning City Problems into Intelligent Solutions. Report urban issues, explore live city maps and forecast emerging problems with AI.',
  keywords: ['smart city', 'civic reporting', 'urban analytics', 'AI', 'predictive analytics'],
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        <AuthProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
