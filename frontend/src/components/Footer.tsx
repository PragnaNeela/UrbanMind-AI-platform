import Link from 'next/link';
import { Github, Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-300">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
              Turning City Problems into Intelligent Solutions. A demonstration smart-city intelligence
              platform for citizen reporting, AI-assisted analysis and proactive city management.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-400" /> Synthetic demonstration environment
            </div>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Platform</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/report" className="hover:text-cyan-400">Report an issue</Link></li>
              <li><Link href="/map" className="hover:text-cyan-400">City map</Link></li>
              <li><Link href="/analytics" className="hover:text-cyan-400">Analytics & forecasts</Link></li>
              <li><Link href="/dashboard" className="hover:text-cyan-400">Citizen dashboard</Link></li>
              <li><Link href="/admin" className="hover:text-cyan-400">Authority console</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Resources</h3>
            <ul className="space-y-2.5 text-sm">
              <li><a href="http://localhost:8000/docs" target="_blank" rel="noreferrer" className="hover:text-cyan-400">API documentation</a></li>
              <li><Link href="/about" className="hover:text-cyan-400">How it works</Link></li>
              <li><Link href="/about#privacy" className="hover:text-cyan-400">Privacy & data</Link></li>
              <li><Link href="/about#ai" className="hover:text-cyan-400">AI transparency</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Contact</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 text-cyan-400" /> Sample City Municipal Office, Demo Address</li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-cyan-400" /> hello@urbanmind.demo</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-cyan-400" /> +91 00000 00000</li>
              <li className="flex items-center gap-2"><Github className="h-4 w-4 text-cyan-400" /> UrbanMind AI open architecture</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} UrbanMind AI. Built as a demonstration product.</p>
          <p>Sample city data shown is synthetic and clearly labelled. Forecasts are estimates, not verified events.</p>
        </div>
      </div>
    </footer>
  );
}
