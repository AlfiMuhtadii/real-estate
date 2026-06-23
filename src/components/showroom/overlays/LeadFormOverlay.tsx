"use client";

import { useState, type FormEvent } from "react";
import { OverlayShell } from "@/components/showroom/overlays/OverlayShell";
import { ApiClientError, postLead } from "@/lib/api/client";
import type { LeadCreateInput } from "@/lib/api/client";
import type { RuntimeHotspot } from "@/lib/scene/types";

const INPUT_CLASS =
  "w-full rounded-md border border-brand-ivory/15 bg-white/[0.03] px-3 py-2 text-sm text-brand-ivory placeholder:text-brand-ivory/30 focus:border-brand-gold/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-gold";

type LeadFormOverlayProps = {
  slug: string;
  hotspot: RuntimeHotspot | null;
  visitorSessionId: string | null;
  onClose: () => void;
  onSubmitted: () => void;
};

type SubmitState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success" }
  | { kind: "error"; message: string };

export function LeadFormOverlay({
  slug,
  hotspot,
  visitorSessionId,
  onClose,
  onSubmitted,
}: LeadFormOverlayProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [state, setState] = useState<SubmitState>({ kind: "idle" });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() && !phone.trim()) {
      setState({ kind: "error", message: "Please share an email or phone so we can reach you." });
      return;
    }

    setState({ kind: "submitting" });

    const interestedUnitIds = hotspot?.unitId ? [hotspot.unitId] : [];
    const input: LeadCreateInput = {
      name: name.trim() || "Private guest",
      email: email.trim() || null,
      phone: phone.trim() || null,
      message: message.trim() || null,
      consents: {
        marketingWhatsapp: marketingConsent,
        personalization: true,
      },
      context: {
        ...(visitorSessionId ? { visitorSessionId } : {}),
        ...(hotspot ? { lastHotspotId: hotspot.id } : {}),
        interestedUnitIds,
      },
    };

    try {
      await postLead(slug, input);
      setState({ kind: "success" });
      onSubmitted();
    } catch (error) {
      const messageText =
        error instanceof ApiClientError
          ? error.message
          : "Something went wrong. Please try again.";
      setState({ kind: "error", message: messageText });
    }
  }

  if (state.kind === "success") {
    return (
      <OverlayShell eyebrow="Confirmed" title="Thank you" onClose={onClose}>
        <p className="text-sm leading-6 text-brand-ivory/75">
          A member of our team will reach out personally to arrange your private
          viewing. We look forward to welcoming you.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-7 w-full rounded-full border border-brand-ivory/25 px-6 py-3 text-sm font-medium text-brand-ivory transition-colors hover:border-brand-ivory/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
        >
          Return to the showroom
        </button>
      </OverlayShell>
    );
  }

  const submitting = state.kind === "submitting";

  return (
    <OverlayShell eyebrow="Private viewing" title="Request an invitation" onClose={onClose}>
      <p className="text-sm leading-6 text-brand-ivory/65">
        Share your details and we will arrange a discreet, personalized viewing
        of {hotspot ? hotspot.label : "the residence"}.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <Field label="Name">
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            className={INPUT_CLASS}
            placeholder="Your name"
          />
        </Field>
        <Field label="Email">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            className={INPUT_CLASS}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Phone">
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            className={INPUT_CLASS}
            placeholder="+62…"
          />
        </Field>
        <Field label="Message">
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={3}
            className={`${INPUT_CLASS} resize-none`}
            placeholder="Anything you would like us to know"
          />
        </Field>

        <label className="flex items-start gap-3 text-xs leading-5 text-brand-ivory/60">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(event) => setMarketingConsent(event.target.checked)}
            className="mt-0.5"
          />
          <span>
            I agree to be contacted on WhatsApp with relevant updates about this
            residence.
          </span>
        </label>

        {state.kind === "error" ? (
          <p className="text-sm text-red-300" role="alert">
            {state.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-brand-gold px-6 py-3 text-sm font-semibold text-brand-charcoal transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ivory"
        >
          {submitting ? "Sending…" : "Request private viewing"}
        </button>
      </form>
    </OverlayShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-brand-ivory/50">
        {label}
      </span>
      {children}
    </label>
  );
}
