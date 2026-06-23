"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { loginToDashboard } from "@/components/dashboard/dashboardApi";
import { ApiClientError } from "@/lib/api/client/http";

export default function DashboardLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenantSlug, setTenantSlug] = useState("gpa-the-luxury-demo");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await loginToDashboard({
        email,
        password,
        tenantSlug: tenantSlug || null,
      });
      if (res?.session?.csrfToken) {
        localStorage.setItem("gpa_csrf_token", res.session.csrfToken);
      }
      router.push("/dashboard");
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
      setLoading(false);
    }
  };

  const handleAutofill = () => {
    setEmail("admin@gpatheluxury.example");
    setPassword("DemoAdmin123!");
    setTenantSlug("gpa-the-luxury-demo");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080b10] px-4 font-sans text-brand-ivory relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brand-gold/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 left-1/4 w-[300px] h-[300px] bg-brand-teal/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md space-y-8 z-10 animate-fade-in">
        {/* Logo/Brand Header */}
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-brand-gold">
            Gpa The Luxury
          </p>
          <h1 className="mt-3 text-3xl font-light uppercase tracking-wider text-brand-ivory sm:text-4xl font-serif">
            Operations Desk
          </h1>
          <p className="mt-2 text-xs text-brand-ivory/40">
            Sign in to access tenant property and CRM intelligence.
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-white/5 bg-[#0b0e14]/65 p-8 shadow-2xl backdrop-blur-md">
          {error && (
            <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300 flex items-start gap-2.5">
              <span className="text-sm leading-none mt-0.5">⚠️</span>
              <div className="flex-1">
                <p className="font-semibold">Authentication failed</p>
                <p className="mt-1 opacity-80">{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/60">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gpatheluxury.example"
                className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-brand-ivory placeholder-brand-ivory/20 shadow-sm focus:border-brand-gold focus:outline-none focus:ring-1 focus:ring-brand-gold transition-colors duration-200"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/60">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-brand-ivory placeholder-brand-ivory/20 shadow-sm focus:border-brand-gold focus:outline-none focus:ring-1 focus:ring-brand-gold transition-colors duration-200"
              />
            </div>

            <div>
              <label htmlFor="tenantSlug" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/60">
                Tenant Slug (Optional)
              </label>
              <input
                id="tenantSlug"
                name="tenantSlug"
                type="text"
                value={tenantSlug}
                onChange={(e) => setTenantSlug(e.target.value)}
                placeholder="gpa-the-luxury-demo"
                className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-brand-ivory placeholder-brand-ivory/20 shadow-sm focus:border-brand-gold focus:outline-none focus:ring-1 focus:ring-brand-gold transition-colors duration-200"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-brand-charcoal bg-brand-gold hover:bg-brand-gold/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#080b10] focus:ring-brand-gold disabled:opacity-50 transition-all duration-200 cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-brand-charcoal" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Securing session...
                </span>
              ) : (
                "Authorize Access"
              )}
            </button>
          </form>

          {/* Dev credentials auto-fill helper */}
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-8 border-t border-white/5 pt-6 text-center">
              <p className="text-[10px] uppercase tracking-wider text-brand-ivory/30">
                Developer Quick Entry
              </p>
              <button
                type="button"
                onClick={handleAutofill}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-brand-gold/10 px-3.5 py-1.5 text-[10px] font-semibold text-brand-gold border border-brand-gold/25 hover:bg-brand-gold/20 hover:border-brand-gold/45 active:scale-95 transition-all cursor-pointer"
              >
                ✨ Autofill Seed Admin
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
