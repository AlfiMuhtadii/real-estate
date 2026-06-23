"use client";

import { useEffect, useRef, useState } from "react";
import { OverlayShell } from "@/components/showroom/overlays/OverlayShell";
import { fetchGalleryDetail } from "@/lib/api/client/galleries";
import type { GalleryItemDto, MediaVariantDto, PublicGalleryDetailDto } from "@/lib/api/client/types";
import type { RuntimeHotspot } from "@/lib/scene/types";

type GalleryOverlayProps = {
  slug: string;
  hotspot: RuntimeHotspot;
  onClose: () => void;
  onRequestViewing: () => void;
};

type FetchState =
  | { status: "loading" }
  | { status: "done"; gallery: PublicGalleryDetailDto }
  | { status: "error"; message: string }
  | { status: "no-id" };

function pickImageUrl(item: GalleryItemDto): string {
  const webp = item.media.variants.find((v: MediaVariantDto) => v.mimeType?.includes("webp"));
  if (webp) return webp.url;
  const avif = item.media.variants.find((v: MediaVariantDto) => v.mimeType?.includes("avif"));
  if (avif) return avif.url;
  const small = item.media.variants.reduce<MediaVariantDto | null>((best, v) => {
    if (!best) return v;
    const bestDiff = Math.abs((best.width ?? 9999) - 600);
    const vDiff = Math.abs((v.width ?? 9999) - 600);
    return vDiff < bestDiff ? v : best;
  }, null);
  return small?.url ?? item.media.url;
}

function GalleryImageContent({
  item,
  imgRef,
  loaded,
  broken,
  onLoad,
  onError,
}: {
  item: GalleryItemDto;
  imgRef?: React.RefObject<HTMLImageElement | null>;
  loaded: boolean;
  broken: boolean;
  onLoad: () => void;
  onError: () => void;
}) {
  const src = pickImageUrl(item);
  const alt = item.media.altText ?? item.title ?? item.caption ?? "";

  if (broken) {
    return (
      <div
        className="aspect-[4/3] w-full rounded-md border border-brand-ivory/10"
        style={{
          background: "linear-gradient(135deg, rgba(95,227,255,0.08), rgba(200,168,90,0.06))",
        }}
        aria-label={alt || "Gallery image"}
      />
    );
  }

  return (
    <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-brand-ivory/10 bg-[#0c1018]">
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={onLoad}
        onError={onError}
        className={`h-full w-full object-cover motion-safe:transition-opacity motion-safe:duration-700 ${loaded ? "opacity-100" : "motion-safe:opacity-0"}`}
      />
    </div>
  );
}

function GridImage({ item, index, onSelect }: { item: GalleryItemDto; index: number; onSelect: (i: number) => void }) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      className="group w-full text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-gold/60 rounded-md"
      aria-label={`Open image ${index + 1} full size`}
    >
      <div className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.02] origin-center">
        <GalleryImageContent
          item={item}
          imgRef={imgRef}
          loaded={loaded}
          broken={broken}
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
        />
      </div>
      {(item.title || item.caption) && (
        <p className="mt-1 text-xs text-brand-ivory/45 line-clamp-1 px-0.5">
          {item.title ?? item.caption}
        </p>
      )}
    </button>
  );
}

function LightboxImage({ item }: { item: GalleryItemDto }) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const src = pickImageUrl(item);
  const alt = item.media.altText ?? item.title ?? item.caption ?? "";

  useEffect(() => {
    setBroken(false);
    setLoaded(false);
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  if (broken) {
    return (
      <div
        className="w-full aspect-[4/3] rounded-lg border border-brand-ivory/10"
        style={{
          background: "linear-gradient(135deg, rgba(95,227,255,0.08), rgba(200,168,90,0.06))",
        }}
        aria-label={alt || "Gallery image"}
      />
    );
  }

  return (
    <div className="relative w-full">
      {!loaded && (
        <div
          className="aspect-[4/3] w-full motion-safe:animate-pulse rounded-lg border border-brand-ivory/10"
          style={{
            background: "linear-gradient(135deg, rgba(95,227,255,0.06), rgba(200,168,90,0.04))",
          }}
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setBroken(true)}
        className={`w-full h-auto rounded-lg motion-safe:transition-opacity motion-safe:duration-500 ${loaded ? "opacity-100" : "absolute inset-0 opacity-0"}`}
      />
    </div>
  );
}

function Lightbox({
  items,
  selectedIndex,
  onSelect,
  onClose,
}: {
  items: GalleryItemDto[];
  selectedIndex: number;
  onSelect: (i: number) => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const item = items[selectedIndex] ?? items[0]!;
  const total = items.length;

  // Scroll panel to show lightbox and focus it on first mount
  useEffect(() => {
    containerRef.current?.scrollIntoView({ block: "start" });
    containerRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Intercept before OverlayShell's bubble-phase window listener
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft") {
        onSelect(selectedIndex > 0 ? selectedIndex - 1 : total - 1);
      } else if (e.key === "ArrowRight") {
        onSelect(selectedIndex < total - 1 ? selectedIndex + 1 : 0);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [selectedIndex, total, onSelect, onClose]);

  return (
    <div
      ref={containerRef}
      className="flex flex-col outline-none"
      tabIndex={-1}
      role="region"
      aria-label="Gallery lightbox"
    >
      {/* Header */}
      <div className="flex items-center justify-between py-3 border-b border-brand-ivory/10">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 text-xs text-brand-ivory/55 hover:text-brand-ivory/90 motion-safe:transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-gold/60 rounded px-1 py-0.5"
        >
          ← All photos
        </button>
        <span className="text-xs text-brand-ivory/35">
          {selectedIndex + 1} / {total}
        </span>
      </div>

      {/* Image */}
      <div className="py-4">
        <LightboxImage key={item.id} item={item} />
      </div>

      {/* Caption */}
      {(item.title || item.caption) && (
        <div className="pb-3">
          {item.title && (
            <p className="text-sm font-medium text-brand-ivory/90">{item.title}</p>
          )}
          {item.caption && (
            <p className="mt-0.5 text-xs leading-5 text-brand-ivory/55">{item.caption}</p>
          )}
        </div>
      )}

      {/* Navigation */}
      {total > 1 && (
        <div className="flex justify-between pt-2 pb-1 border-t border-brand-ivory/10">
          <button
            type="button"
            onClick={() => onSelect(selectedIndex > 0 ? selectedIndex - 1 : total - 1)}
            aria-label="Previous image"
            className="text-xs text-brand-ivory/55 hover:text-brand-ivory/90 motion-safe:transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-gold/60 rounded px-2 py-1.5"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => onSelect(selectedIndex < total - 1 ? selectedIndex + 1 : 0)}
            aria-label="Next image"
            className="text-xs text-brand-ivory/55 hover:text-brand-ivory/90 motion-safe:transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-gold/60 rounded px-2 py-1.5"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 gap-3" aria-busy="true" aria-label="Loading gallery">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[4/3] motion-safe:animate-pulse rounded-md border border-brand-ivory/10"
          style={{
            background: "linear-gradient(135deg, rgba(95,227,255,0.06), rgba(200,168,90,0.04))",
          }}
        />
      ))}
    </div>
  );
}

const PLACEHOLDER_GRID = Array.from({ length: 4 }).map((_, i) => (
  <div
    key={i}
    className="aspect-[4/3] rounded-md border border-brand-ivory/10"
    style={{
      background: "linear-gradient(135deg, rgba(95,227,255,0.08), rgba(200,168,90,0.06))",
    }}
  />
));

export function GalleryOverlay({ slug, hotspot, onClose, onRequestViewing }: GalleryOverlayProps) {
  const [state, setState] = useState<FetchState>(
    hotspot.galleryId ? { status: "loading" } : { status: "no-id" },
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!hotspot.galleryId) {
      setState({ status: "no-id" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    fetchGalleryDetail(slug, hotspot.galleryId)
      .then((gallery) => {
        if (!cancelled) setState({ status: "done", gallery });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: err instanceof Error ? err.message : "Gallery unavailable.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug, hotspot.galleryId]);

  // Close lightbox when overlay closes
  const handleClose = () => {
    setSelectedIndex(null);
    onClose();
  };

  return (
    <OverlayShell eyebrow="Gallery" title={hotspot.label} onClose={handleClose}>
      {state.status === "loading" && <SkeletonGrid />}

      {state.status === "error" && (
        <div className="space-y-4">
          <p className="text-sm leading-6 text-brand-ivory/55">
            This gallery is temporarily unavailable.
          </p>
          <div className="grid grid-cols-2 gap-3">{PLACEHOLDER_GRID}</div>
        </div>
      )}

      {state.status === "no-id" && (
        <div>
          <div className="grid grid-cols-2 gap-3">{PLACEHOLDER_GRID}</div>
          <p className="mt-5 text-sm leading-6 text-brand-ivory/70">
            High-resolution imagery for this space is curated exclusively for
            qualified guests during a private consultation.
          </p>
        </div>
      )}

      {state.status === "done" && (
        <div className="space-y-4">
          {selectedIndex !== null ? (
            <Lightbox
              items={state.gallery.items}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
              onClose={() => setSelectedIndex(null)}
            />
          ) : (
            <>
              {state.gallery.description ? (
                <p className="text-sm leading-6 text-brand-ivory/70">{state.gallery.description}</p>
              ) : null}
              {state.gallery.items.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {state.gallery.items.map((item, index) => (
                    <GridImage key={item.id} item={item} index={index} onSelect={setSelectedIndex} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">{PLACEHOLDER_GRID}</div>
              )}
              {state.gallery.items.length > 0 && (
                <p className="text-xs text-brand-ivory/35">
                  {state.gallery.items.length}{" "}
                  {state.gallery.items.length === 1 ? "image" : "images"} · {state.gallery.title}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {selectedIndex === null && (
        <button
          type="button"
          onClick={onRequestViewing}
          className="mt-7 w-full rounded-full bg-brand-gold px-6 py-3 text-sm font-semibold text-brand-charcoal transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ivory"
        >
          Request a private viewing
        </button>
      )}
    </OverlayShell>
  );
}
