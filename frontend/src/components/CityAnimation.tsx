'use client';

import { useEffect, useState } from 'react';
import { Activity, MapPin, Sparkles, TrendingUp } from 'lucide-react';
import { CATEGORIES } from '@/lib/constants';

const bars = [38, 52, 44, 68, 57, 82, 71, 94, 79, 100, 88, 96];

export function CityAnimation() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setStep((value) => (value + 1) % bars.length), 1400);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="absolute inset-0 -z-10 rounded-full bg-cyan-500/20 blur-[90px]" />
      <div className="glass overflow-hidden rounded-3xl p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/20">
              <Activity className="h-4 w-4 text-cyan-300" />
            </span>
            <div>
              <p className="text-xs font-semibold">Live city signal</p>
              <p className="text-[10px] text-cyan-200/70">Synthetic demonstration stream</p>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> LIVE
          </span>
        </div>

        <div className="mt-5 flex h-44 items-end gap-2">
          {bars.map((height, index) => (
            <div key={index} className="flex flex-1 flex-col items-center gap-2">
              <div
                className={`w-full rounded-t-md transition-all duration-700 ${
                  index === step ? 'bg-gradient-to-t from-cyan-500 to-cyan-200' : 'bg-white/15'
                }`}
                style={{ height: `${height * 0.62}%` }}
              />
              <span className="text-[9px] text-white/40">{['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][index]}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { icon: MapPin, label: 'Hotspots', value: '12' },
            { icon: Sparkles, label: 'AI insights', value: '8' },
            { icon: TrendingUp, label: 'Forecast', value: '+18%' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <item.icon className="h-4 w-4 text-cyan-300" />
              <p className="mt-2 text-lg font-bold text-white">{item.value}</p>
              <p className="text-[10px] text-white/50">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute -left-6 top-24 hidden animate-float rounded-xl border border-white/10 bg-navy-900/90 px-3 py-2 text-xs text-white shadow-xl sm:block">
        <p className="font-semibold text-cyan-300">Cluster detected</p>
        <p className="text-white/60">North Ridge · 7 reports</p>
      </div>
      <div className="absolute -right-4 bottom-16 hidden animate-float rounded-xl border border-white/10 bg-navy-900/90 px-3 py-2 text-xs text-white shadow-xl [animation-delay:1.5s] sm:block">
        <p className="font-semibold text-emerald-300">Verified</p>
        <p className="text-white/60">Drainage issue resolved</p>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {CATEGORIES.slice(0, 6).map((category, index) => (
          <span
            key={category.key}
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white/80 transition-opacity"
            style={{ backgroundColor: `${category.color}${index === step % 6 ? 'cc' : '44'}` }}
          >
            {category.label.split(' ')[0]}
          </span>
        ))}
      </div>
    </div>
  );
}
