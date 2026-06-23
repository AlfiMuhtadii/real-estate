"use client";

import React, { useEffect, useState } from "react";
import { getDashboardLeads, updateDashboardLeadStatus, type DashboardLead } from "@/components/dashboard/dashboardApi";
import { ApiClientError } from "@/lib/api/client/http";

export default function LeadsCRMPage() {
  const [leads, setLeads] = useState<DashboardLead[]>([]);
  const [filteredLeads, setFilteredLeads] = useState<DashboardLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filtering States
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [scoreFilter, setScoreFilter] = useState("ALL");

  // Inline Status Editing State
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState("NEW");
  const [statusReason, setStatusReason] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadLeads = (cancelled = false) => {
    getDashboardLeads()
      .then((data) => {
        if (cancelled) return;
        setLeads(data);
        setFilteredLeads(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load CRM leads.");
        setLoading(false);
      });
  };

  useEffect(() => {
    let cancelled = false;
    loadLeads(cancelled);
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply filters client-side
  useEffect(() => {
    let result = leads;
    
    if (statusFilter !== "ALL") {
      result = result.filter(lead => lead.status === statusFilter);
    }
    
    if (scoreFilter !== "ALL") {
      if (scoreFilter === "HIGH") {
        result = result.filter(lead => typeof lead.score === "number" && lead.score >= 80);
      } else if (scoreFilter === "MEDIUM") {
        result = result.filter(lead => typeof lead.score === "number" && lead.score >= 50 && lead.score < 80);
      } else if (scoreFilter === "LOW") {
        result = result.filter(lead => typeof lead.score === "number" && lead.score < 50);
      } else if (scoreFilter === "UNSCORED") {
        result = result.filter(lead => lead.score === null);
      }
    }
    
    setFilteredLeads(result);
  }, [statusFilter, scoreFilter, leads]);

  const handleStartEdit = (lead: DashboardLead) => {
    setEditingLeadId(lead.id);
    setNewStatus(lead.status);
    setStatusReason("");
    setEditError(null);
  };

  const handleSaveStatus = async (leadId: string) => {
    setEditLoading(true);
    setEditError(null);

    try {
      const updated = await updateDashboardLeadStatus(leadId, newStatus, statusReason);
      
      // Update local leads list
      setLeads(leads.map(l => l.id === leadId ? updated : l));
      setSuccessMessage(`Lead status updated to ${newStatus}.`);
      setEditingLeadId(null);
      setEditLoading(false);

      setTimeout(() => {
        setSuccessMessage(null);
      }, 4000);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setEditError(err.message);
      } else {
        setEditError("An unexpected error occurred while updating status.");
      }
      setEditLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
          Sales & CRM
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-brand-ivory sm:text-3xl">
          Leads CRM
        </h1>
        <p className="mt-2 text-sm text-brand-ivory/60">
          Inspect prospect details, WhatsApp contact permissions, and AI-concierge scoring summaries.
        </p>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-300">
          <p className="font-semibold flex items-center gap-1.5">
            <span>✓</span> {successMessage}
          </p>
        </div>
      )}

      {/* Filtering Actions Bar */}
      <div className="flex flex-wrap gap-4 items-center justify-between p-4 rounded-xl border border-white/5 bg-[#0b0e14]/30">
        <div className="flex flex-wrap gap-3">
          {/* Status Filter */}
          <div className="space-y-1">
            <label className="block text-[10px] uppercase font-semibold text-brand-ivory/40">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-white/10 bg-brand-ink px-3 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="VISIT_SCHEDULED">Visit Scheduled</option>
              <option value="NEGOTIATION">Negotiation</option>
              <option value="WON">Won</option>
              <option value="LOST">Lost</option>
            </select>
          </div>

          {/* Score Intent Filter */}
          <div className="space-y-1">
            <label className="block text-[10px] uppercase font-semibold text-brand-ivory/40">AI Intent Score</label>
            <select
              value={scoreFilter}
              onChange={(e) => setScoreFilter(e.target.value)}
              className="rounded-lg border border-white/10 bg-brand-ink px-3 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
            >
              <option value="ALL">All Scores</option>
              <option value="HIGH">High Intent (≥ 80%)</option>
              <option value="MEDIUM">Medium Intent (50% - 79%)</option>
              <option value="LOW">Low Intent (&lt; 50%)</option>
              <option value="UNSCORED">Unscored / Pending</option>
            </select>
          </div>
        </div>

        <div className="text-[10px] text-brand-ivory/40">
          Showing <span className="font-semibold text-brand-ivory">{filteredLeads.length}</span> of {leads.length} leads
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse rounded-xl border border-white/5 bg-white/[0.02] p-8 h-96" />
      ) : error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-red-300">
          <p className="font-semibold">Error Loading Leads</p>
          <p className="mt-1 opacity-80">{error}</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-12 text-center">
          <span className="text-3xl">👥</span>
          <h3 className="mt-4 text-sm font-semibold text-brand-ivory">No matching leads</h3>
          <p className="mt-1 text-xs text-brand-ivory/40">Try adjusting your filter options above.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredLeads.map((lead) => {
            const isHighIntent = typeof lead.score === "number" && lead.score >= 80;
            const isEditing = editingLeadId === lead.id;

            return (
              <div
                key={lead.id}
                className={`rounded-xl border p-6 shadow-md transition-all ${
                  isHighIntent
                    ? "border-brand-gold/30 bg-brand-gold/[0.02] hover:bg-brand-gold/[0.04]"
                    : "border-white/5 bg-[#0b0e14]/50 hover:bg-white/[0.01]"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  {/* Prospect details */}
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-base font-semibold text-brand-ivory">{lead.name}</h2>
                      
                      {/* Status Tag */}
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[9px] font-bold tracking-wide uppercase border ${
                        lead.status === "NEW"
                          ? "bg-brand-teal/10 border-brand-teal/20 text-brand-teal"
                          : lead.status === "QUALIFIED" || lead.status === "WON"
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : lead.status === "LOST"
                          ? "bg-red-500/10 border-red-500/20 text-red-400"
                          : "bg-brand-gold/10 border-brand-gold/20 text-brand-gold"
                      }`}>
                        {lead.status}
                      </span>

                      {/* Source Tag */}
                      <span className="inline-flex items-center rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-mono text-brand-ivory/50">
                        src: {lead.source}
                      </span>
                    </div>

                    {/* Contact Info Row */}
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-brand-ivory/60">
                      {lead.email && <span>✉️ {lead.email}</span>}
                      {lead.phone && <span>📞 {lead.phone}</span>}
                      <span className="text-[10px] text-brand-ivory/40">Registered: {new Date(lead.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit"
                      })}</span>
                    </div>

                    {/* AI Concierge Summary */}
                    {lead.summary ? (
                      <div className="mt-4 p-4 rounded-lg bg-white/[0.02] border border-white/5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-gold">AI Concierge Summary</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-brand-ivory/80">{lead.summary}</p>
                      </div>
                    ) : (
                      <p className="text-[10px] italic text-brand-ivory/30">AI lead synthesis summary is pending worker execution.</p>
                    )}

                    {/* Inline Status Editor Form */}
                    {isEditing ? (
                      <div className="mt-6 p-4 rounded-lg border border-brand-gold/20 bg-brand-gold/[0.01] space-y-4">
                        <p className="text-xs font-semibold text-brand-gold uppercase tracking-wider">
                          Update Lead Status: {lead.name}
                        </p>
                        
                        {editError && (
                          <p className="text-xs text-red-400 font-semibold">{editError}</p>
                        )}

                        <div className="flex flex-col sm:flex-row gap-4">
                          <div className="flex-1">
                            <label htmlFor={`status-select-${lead.id}`} className="block text-[9px] uppercase tracking-wider text-brand-ivory/40">
                              Status
                            </label>
                            <select
                              id={`status-select-${lead.id}`}
                              value={newStatus}
                              onChange={(e) => setNewStatus(e.target.value)}
                              className="mt-1 block w-full rounded border border-white/10 bg-brand-ink px-3 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                            >
                              <option value="NEW">NEW</option>
                              <option value="CONTACTED">CONTACTED</option>
                              <option value="QUALIFIED">QUALIFIED</option>
                              <option value="VISIT_SCHEDULED">VISIT_SCHEDULED</option>
                              <option value="NEGOTIATION">NEGOTIATION</option>
                              <option value="WON">WON</option>
                              <option value="LOST">LOST</option>
                            </select>
                          </div>
                          <div className="flex-[2]">
                            <label htmlFor={`reason-input-${lead.id}`} className="block text-[9px] uppercase tracking-wider text-brand-ivory/40">
                              Reason / Details
                            </label>
                            <input
                              id={`reason-input-${lead.id}`}
                              type="text"
                              value={statusReason}
                              onChange={(e) => setStatusReason(e.target.value)}
                              placeholder="e.g. Budget matched, scheduled on Saturday"
                              className="mt-1 block w-full rounded border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingLeadId(null)}
                            className="rounded border border-white/10 px-3 py-1 text-xs text-brand-ivory/60 hover:text-brand-ivory cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={editLoading}
                            onClick={() => handleSaveStatus(lead.id)}
                            className="rounded bg-brand-gold px-3.5 py-1 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 disabled:opacity-50 cursor-pointer"
                          >
                            {editLoading ? "Saving..." : "Save Status"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex justify-start">
                        <button
                          onClick={() => handleStartEdit(lead)}
                          className="rounded border border-brand-gold/15 bg-brand-gold/[0.02] hover:bg-brand-gold/10 px-3 py-1.5 text-xs font-semibold text-brand-gold transition-all active:scale-95 cursor-pointer"
                          data-testid={`edit-status-${lead.id}`}
                        >
                          ✎ Update Status
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Intent Score Badge */}
                  <div className="lg:text-right shrink-0 flex flex-col justify-between items-start lg:items-end gap-2">
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Buyer Intent</p>
                      <div className="flex items-center gap-2">
                        {lead.score !== null ? (
                          <>
                            <div className="w-20 bg-white/10 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${isHighIntent ? "bg-brand-gold animate-pulse" : "bg-brand-teal"}`}
                                style={{ width: `${lead.score}%` }}
                              />
                            </div>
                            <span className={`text-sm font-semibold font-mono ${isHighIntent ? "text-brand-gold" : "text-brand-teal"}`}>
                              {lead.score}%
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-brand-ivory/30">Calculating...</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
