import Link from 'next/link';

interface LogoProps {
  compact?: boolean;
  light?: boolean;
  href?: string;
}

export function LogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="UrbanMind AI logo">
      <defs>
        <linearGradient id="um-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0f2b4c" />
        </linearGradient>
      </defs>
      <path
        d="M24 2 43 13v22L24 46 5 35V13L24 2Z"
        fill="url(#um-gradient)"
        stroke="#22d3ee"
        strokeWidth="1.5"
      />
      <path
        d="M13 31V19l11-7 11 7v12l-11 7-11-7Z"
        fill="none"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth="1.6"
      />
      <path d="M18 27l4-6 4 4 4-7" fill="none" stroke="#67e8f9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18" cy="27" r="2.6" fill="#fff" />
      <circle cx="26" cy="25" r="2.6" fill="#fff" />
      <circle cx="30" cy="18" r="2.6" fill="#22d3ee" />
      <path d="M24 2v10M43 13l-9 5M5 13l9 5M24 46V36" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
    </svg>
  );
}

export function Logo({ compact = false, light = false, href = '/' }: LogoProps) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="UrbanMind AI home">
      <LogoMark className="h-9 w-9 transition-transform duration-300 group-hover:scale-105" />
      {!compact && (
        <span className="leading-tight">
          <span className={`block text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
            UrbanMind <span className="text-cyan-500">AI</span>
          </span>
          <span className={`block text-[10px] font-semibold uppercase tracking-[0.18em] ${light ? 'text-cyan-300/80' : 'text-slate-500'}`}>
            Intelligent Cities
          </span>
        </span>
      )}
    </Link>
  );
}
