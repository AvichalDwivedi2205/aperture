"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { C, R } from "@/lib/design-tokens";
import { Icon } from "@/components/ui";
import { AuthControls } from "@/components/AuthControls";

type NavEntry = { section: string } | { key: string; href: string; label: string; icon: string };

const navItems: NavEntry[] = [
  { section: 'RECRUIT' },
  { key: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'grid' },
  { key: 'roles', href: '/roles', label: 'Roles', icon: 'briefcase' },
  { key: 'create-role', href: '/roles/new', label: 'New Role', icon: 'plus' },
  { key: 'compare', href: '/compare', label: 'Compare Finalists', icon: 'bar-chart' },
  { section: 'SYSTEM' },
  { key: 'audit', href: '/audit', label: 'Audit Log', icon: 'list' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div style={{
      width: 232, flexShrink: 0, display: 'flex', flexDirection: 'column',
      background: C.surface, borderRight: `1px solid ${C.border}`,
    }}>
      <div style={{ padding: '20px 18px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: R.md, background: C.primary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>A</span>
        </div>
        <span style={{ fontSize: 16, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>Aperture</span>
      </div>

      <nav style={{ flex: 1, padding: '4px 10px', display: 'flex', flexDirection: 'column', gap: 1 }}>
        {navItems.map((item, i) => {
          if ('section' in item) {
            return (
              <div key={i} style={{ fontSize: 11, fontWeight: 600, color: C.textTer, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '16px 8px 6px' }}>
                {item.section}
              </div>
            );
          }
          const isActive = item.href === '/dashboard'
            ? pathname === '/dashboard'
            : item.href === '/roles/new'
              ? pathname === '/roles/new'
              : item.href === '/roles'
                ? pathname === '/roles' || (pathname.startsWith('/roles/') && pathname !== '/roles/new')
                : pathname.startsWith(item.href);
          return (
            <SidebarItem key={item.key} href={item.href} icon={item.icon} label={item.label} active={isActive} />
          );
        })}
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 16px', borderTop: `1px solid ${C.border}` }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>Account</div>
          <div style={{ fontSize: 11, color: C.textTer, marginTop: 2 }}>Profile and sign out</div>
        </div>
        <AuthControls />
      </div>
    </div>
  );
}

function SidebarItem({ href, icon, label, active }: { href: string; icon: string; label: string; active: boolean }) {
  const [hov, setHov] = useState(false);
  return (
    <Link
      href={href}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: R.md,
        textDecoration: 'none', width: '100%',
        fontSize: 13.5, fontWeight: active ? 600 : 400,
        background: active ? C.primary + '10' : hov ? C.bg : 'transparent',
        color: active ? C.primary : hov ? C.text : C.textSec,
        transition: 'all 0.12s',
      }}
    >
      <Icon name={icon} size={18} color={active ? C.primary : C.textTer} />
      {label}
    </Link>
  );
}
