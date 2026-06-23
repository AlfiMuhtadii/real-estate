"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getDashboardProjects } from "@/components/dashboard/dashboardApi";
import { ApiClientError } from "@/lib/api/client/http";

type SidebarLinkProps = {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
};

function SidebarLink({ href, label, icon, active, onClick }: SidebarLinkProps) {
  return (
    <Link
      href={href}
      {...(onClick ? { onClick } : {})}
      className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all ${
        active
          ? "bg-brand-gold/15 text-brand-gold shadow-[inset_0_0_8px_rgba(200,168,90,0.15)] border-l-2 border-brand-gold"
          : "text-brand-ivory/60 hover:bg-white/[0.03] hover:text-brand-ivory"
      }`}
    >
      <span className="text-lg">{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Dynamic user context from localStorage
  const [userEmail, setUserEmail] = useState("admin@gpatheluxury.example");
  const [userName, setUserName] = useState("Admin Demo");
  const [tenantName, setTenantName] = useState("Gpa The Luxury Demo");
  const [tenantSlug, setTenantSlug] = useState("gpa-the-luxury-demo");

  const isLoginPage = pathname === "/dashboard/login";

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: "💎" },
    { href: "/dashboard/projects", label: "Projects", icon: "🏢" },
    { href: "/dashboard/units", label: "Inventory", icon: "🔑" },
    { href: "/dashboard/leads", label: "Leads CRM", icon: "👥" },
    { href: "/dashboard/scene-builder", label: "Scene Builder", icon: "📐" },
  ];

  useEffect(() => {
    // Populate dynamic user info if available
    const savedEmail = localStorage.getItem("gpa_user_email");
    const savedName = localStorage.getItem("gpa_user_name");
    const savedTenantName = localStorage.getItem("gpa_tenant_name");
    const savedTenantSlug = localStorage.getItem("gpa_tenant_slug");
    if (savedEmail) setUserEmail(savedEmail);
    if (savedName) setUserName(savedName);
    if (savedTenantName) setTenantName(savedTenantName);
    if (savedTenantSlug) setTenantSlug(savedTenantSlug);

    if (isLoginPage) {
      setCheckingAuth(false);
      return;
    }

    let active = true;
    getDashboardProjects()
      .then(() => {
        if (active) setCheckingAuth(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace("/dashboard/login");
        } else {
          // If it's a network error or other issue, allow children components to render their own error states
          setCheckingAuth(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isLoginPage, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080b10] text-brand-ivory font-sans relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-brand-gold/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="flex flex-col items-center gap-4 z-10">
          <svg className="animate-spin h-8 w-8 text-brand-gold" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-xs uppercase tracking-[0.25em] text-brand-gold/60 animate-pulse">
            Verifying clearance...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#080b10] text-brand-ivory font-sans">
      {/* Dev Mode Banner (Topbar-wide Alert) */}
      <div className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between bg-amber-500/10 border-b border-amber-500/25 px-6 py-2.5 backdrop-blur-md pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
          <p className="text-xs font-medium text-amber-300">
            <strong>DEV NOTICE:</strong> Secure signed session active using <span className="underline font-semibold">{userEmail}</span>.
          </p>
        </div>
        <div className="hidden sm:block rounded border border-amber-500/25 bg-amber-500/5 px-2 py-0.5 text-[10px] font-mono text-amber-400">
          SIGNED_SESSION_ACTIVE
        </div>
      </div>

      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex fixed top-[43px] bottom-0 left-0 w-64 flex-col border-r border-white/5 bg-[#0b0e14] px-4 py-6">
        {/* Tenant Details */}
        <div className="mb-8 px-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-gold">
            Tenant Active
          </p>
          <h2 className="mt-1 text-sm font-semibold text-brand-ivory truncate">
            {tenantName}
          </h2>
          <p className="text-[10px] text-brand-ivory/40 truncate">slug: {tenantSlug}</p>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 space-y-1.5">
          {navItems.map((item) => (
            <SidebarLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))}
            />
          ))}
        </nav>

        {/* User Profile */}
        <div className="border-t border-white/5 pt-4 px-4 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gold text-brand-charcoal font-semibold text-sm shrink-0">
            {userName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-semibold text-brand-ivory truncate">{userName}</p>
            <p className="text-[10px] text-brand-ivory/40 truncate">{userEmail}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer (Overlay) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          {/* Overlay Backdrop */}
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          {/* Menu Drawer */}
          <div className="relative flex w-64 flex-col bg-[#0b0e14] border-r border-white/5 px-4 py-6 z-50 pt-[50px]">
            <div className="mb-8 px-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-gold">
                  Tenant
                </p>
                <h2 className="text-sm font-semibold text-brand-ivory truncate">{tenantName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="text-brand-ivory/60 hover:text-brand-ivory"
              >
                ✕
              </button>
            </div>
            <nav className="flex-1 space-y-1.5">
              {navItems.map((item) => (
                <SidebarLink
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  icon={item.icon}
                  active={pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))}
                  onClick={() => setMobileOpen(false)}
                />
              ))}
            </nav>
            <div className="border-t border-white/5 pt-4 px-4 flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gold text-brand-charcoal font-semibold text-sm shrink-0">
                {userName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-brand-ivory truncate">{userName}</p>
                <p className="text-[10px] text-brand-ivory/40 truncate">{userEmail}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="flex-1 min-w-0 md:pl-64 pt-[43px]">
        {/* Topbar for mobile & desktop navigation */}
        <header className="flex h-14 items-center justify-between border-b border-white/5 bg-[#080b10] px-6">
          <div className="flex items-center gap-4">
            {/* Hamburger for mobile */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="text-brand-ivory/80 hover:text-brand-ivory md:hidden"
              aria-label="Toggle Navigation"
            >
              ☰
            </button>
            <div className="text-xs text-brand-ivory/40">
              Role: <span className="font-semibold text-brand-gold">Owner</span> (Full Privileges)
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-medium text-brand-gold border border-brand-gold/20">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-gold animate-pulse" />
              Read-Only Mode
            </span>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="p-6 md:p-8 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
