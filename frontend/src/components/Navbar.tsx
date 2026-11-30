'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { LayoutDashboard, LogOut, MapPin, Menu, User as UserIcon, X } from 'lucide-react';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '@/lib/auth';

const links = [
  { href: '/', label: 'Home' },
  { href: '/report', label: 'Report Issue' },
  { href: '/map', label: 'City Map' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/about', label: 'About' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  const dashboardHref = user?.role === 'admin' ? '/admin' : '/dashboard';

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur-lg">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {loading ? (
            <div className="h-9 w-40 animate-pulse rounded-xl bg-slate-100" />
          ) : user ? (
            <>
              <NotificationBell />
              <Link href={dashboardHref} className="btn-outline !px-3 !py-2">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              <div className="relative">
                <button
                  onClick={() => setMenu((value) => !value)}
                  className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-navy-800 hover:bg-slate-100"
                  aria-haspopup="menu"
                  aria-expanded={menu}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                    {user.full_name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate">{user.full_name.split(' ')[0]}</span>
                </button>
                {menu && (
                  <div className="absolute right-0 top-12 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-card" role="menu">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-navy-900">{user.full_name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Link href="/dashboard" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" onClick={() => setMenu(false)}>
                      <UserIcon className="h-4 w-4" /> My profile
                    </Link>
                    <Link href="/map" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" onClick={() => setMenu(false)}>
                      <MapPin className="h-4 w-4" /> City map
                    </Link>
                    <button
                      onClick={() => { void logout(); setMenu(false); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-outline !px-4 !py-2">Login</Link>
              <Link href="/register" className="btn-primary !px-4 !py-2">Register</Link>
            </>
          )}
        </div>

        <button
          className="rounded-lg p-2 text-navy-900 lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav className="grid gap-1" aria-label="Mobile navigation">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium ${pathname === link.href ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              {user ? (
                <>
                  <Link href={dashboardHref} onClick={() => setOpen(false)} className="btn-outline">Dashboard</Link>
                  <button onClick={() => { void logout(); setOpen(false); }} className="btn-primary">Sign out</button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setOpen(false)} className="btn-outline">Login</Link>
                  <Link href="/register" onClick={() => setOpen(false)} className="btn-primary">Register</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
