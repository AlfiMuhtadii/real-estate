"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getDashboardProjects, type DashboardProject } from "@/components/dashboard/dashboardApi";

export default function ProjectsListPage() {
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDashboardProjects()
      .then((data) => {
        if (cancelled) return;
        setProjects(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load projects.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
            System CMS
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-brand-ivory sm:text-3xl">
            Projects Portfolio
          </h1>
          <p className="mt-2 text-sm text-brand-ivory/60">
            View active and draft developments across your properties. Additions and edits require write context permissions.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-xl border border-white/5 bg-white/[0.02] p-6 h-32" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-red-300">
          <p className="font-semibold">Error Loading Projects</p>
          <p className="mt-1 opacity-80">{error}</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-12 text-center">
          <span className="text-3xl">🏢</span>
          <h3 className="mt-4 text-sm font-semibold text-brand-ivory">No projects found</h3>
          <p className="mt-1 text-xs text-brand-ivory/40">Seeded database records are missing or unmigrated.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {projects.map((project) => (
            <div
              key={project.id}
              className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md hover:border-brand-gold/30 hover:bg-white/[0.01] transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">🏢</span>
                    <h2 className="text-lg font-semibold text-brand-ivory">{project.name}</h2>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                      project.status === "PUBLISHED"
                        ? "bg-brand-teal/10 border-brand-teal/20 text-brand-teal"
                        : "bg-amber-500/10 border-amber-500/20 text-amber-500"
                    }`}>
                      {project.status}
                    </span>
                  </div>
                  <p className="text-xs text-brand-gold font-mono">{project.brandName} • slug: {project.slug}</p>
                  <p className="text-xs text-brand-ivory/70 line-clamp-2 max-w-3xl">
                    {project.shortDescription ?? project.longDescription ?? "No description available."}
                  </p>
                  <div className="flex items-center gap-6 text-[10px] text-brand-ivory/40 pt-1">
                    <span>📍 Location: <strong className="text-brand-ivory/60">{project.locationName || "Jakarta"}, {project.city || "Jakarta"}, {project.country || "ID"}</strong></span>
                    <span>💰 Currency: <strong className="text-brand-ivory/60">{project.currency || "IDR"}</strong></span>
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <Link
                    href={`/dashboard/projects/${project.id}`}
                    className="inline-flex items-center justify-center rounded-full border border-brand-gold/60 bg-transparent px-4 py-1.5 text-xs font-semibold text-brand-gold hover:bg-brand-gold/15 transition-colors"
                  >
                    Manage project
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
