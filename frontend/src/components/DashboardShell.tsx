'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity, BarChart3, Bell, ClipboardList, FileText, Info, LayoutDashboard,
  MapPinned, PlusCircle, ScrollText, ShieldCheck, Users,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface DashboardShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

interface NavLink {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

export function DashboardShell({ title, subtitle, actions, children }: DashboardShellProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  const isAdmin = user?.role === 'admin';
  const overviewHref = isAdmin ? '/admin' : '/dashboard';

  const sections: Array<{ label: string; links: NavLink[] }> = [
    {
      label: 'Workspace',
      links: [
        { href: overviewHref, label: isAdmin ? 'Admin overview' : 'My overview', icon: LayoutDashboard },
        { href: '/report', label: 'Report an issue', icon: PlusCircle },
        { href: '/map', label: 'City map', icon: MapPinned },
        { href: '/analytics', label: 'Analytics', icon: BarChart3 },
      ],
    },
    {
      label: isAdmin ? 'Administration' : 'My activity',
      links: isAdmin
        ? [
            { href: '/admin#reports', label: 'Review queue', icon: ClipboardList },
            { href: '/admin#recurring', label: 'Recurring issues', icon: Activity },
            { href: '/admin#users', label: 'User management', icon: Users },
            { href: '/admin#audit', label: 'Audit log', icon: ScrollText },
          ]
        : [
            { href: '/dashboard#reports', label: 'My reports', icon: FileText },
            { href: '/dashboard#updates', label: 'Notifications', icon: Bell },
            { href: '/dashboard#profile', label: 'Profile settings', icon: ShieldCheck },
          ],
    },
  ];

  const allLinks = sections.flatMap((section) => section.links);
  const isActive = (href: string) => href.split('#')[0] === pathname && !href.includes('#');

  return (
    <>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">
                {isAdmin ? 'Authority workspace' : 'Citizen workspace'}
              </p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">{title}</h1>
              {subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-600">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        </div>
      </div>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label="Dashboard navigation">
          <nav className="sticky top-24 space-y-6">
            {sections.map((section) => (
              <div key={section.label}>
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  {section.label}
                </p>
                <div className="space-y-1">
                  {section.links.map((link) => {
                    const active = isActive(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          active
                            ? 'bg-navy-900 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-white hover:text-navy-900'
                        }`}
                      >
                        <link.icon className="h-4 w-4 shrink-0" />
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-xs leading-relaxed text-cyan-900">
              <Info className="h-5 w-5 text-cyan-600" />
              <p className="mt-2 font-semibold">Data transparency</p>
              <p className="mt-1 text-cyan-800/80">Synthetic records are labelled “Demo data” throughout the platform.</p>
            </div>
          </nav>
        </aside>

        <div className="min-w-0">
          <nav className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Dashboard quick navigation">
            {allLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${
                  isActive(link.href) ? 'bg-navy-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          {children}
        </div>
      </div>
    </>
  );
}
