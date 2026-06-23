"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getDashboardProject,
  updateDashboardProject,
  getDashboardGalleries,
  createDashboardGallery,
  updateDashboardGallery,
  deleteDashboardGallery,
  getDashboardMedia,
  updateDashboardMedia,
  attachGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
  reorderGalleryItems,
  type DashboardProject,
  type DashboardGalleryDto,
  type DashboardMediaAssetDto,
} from "@/components/dashboard/dashboardApi";
import { ApiClientError } from "@/lib/api/client/http";

function getSecureMediaUrl(media: { id: string; url: string; provider?: string }) {
  if (media.url.startsWith("/uploads/local/")) {
    return `/api/dashboard/media/${media.id}/file`;
  }
  return media.url;
}

type TabId = "general" | "galleries" | "media";

export default function ProjectDetailsPage() {
  const params = useParams();
  const idRaw = Array.isArray(params["id"]) ? params["id"][0] : params["id"];
  const id = idRaw || "";

  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [project, setProject] = useState<DashboardProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Global success/error alerts
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // ==========================================
  // TAB 1: General Settings state
  // ==========================================
  const [isEditing, setIsEditing] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [shortDescription, setShortDescription] = useState("");
  const [longDescription, setLongDescription] = useState("");
  const [locationName, setLocationName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Indonesia");
  const [currency, setCurrency] = useState("IDR");
  const [brandName, setBrandName] = useState("");

  // ==========================================
  // TAB 2: Galleries state
  // ==========================================
  const [galleries, setGalleries] = useState<DashboardGalleryDto[]>([]);
  const [galleriesLoading, setGalleriesLoading] = useState(false);
  const [galleriesError, setGalleriesError] = useState<string | null>(null);

  // Gallery create/edit form state
  const [showGalleryForm, setShowGalleryForm] = useState(false);
  const [editingGallery, setEditingGallery] = useState<DashboardGalleryDto | null>(null);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [gallerySlug, setGallerySlug] = useState("");
  const [galleryDescription, setGalleryDescription] = useState("");
  const [gallerySaving, setGallerySaving] = useState(false);

  // Managing items drawer/sub-view state
  const [managingGallery, setManagingGallery] = useState<DashboardGalleryDto | null>(null);
  const [updatingItemIds, setUpdatingItemIds] = useState<Record<string, boolean>>({});

  // ==========================================
  // TAB 3: Media Library state
  // ==========================================
  const [media, setMedia] = useState<DashboardMediaAssetDto[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Media edit metadata state
  const [editingMedia, setEditingMedia] = useState<DashboardMediaAssetDto | null>(null);
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaAltText, setMediaAltText] = useState("");
  const [mediaVisibility, setMediaVisibility] = useState<"public" | "private">("private");
  const [mediaSaving, setMediaSaving] = useState(false);

  // Uploading state
  const [uploadLoading, setUploadLoading] = useState(false);

  // ==========================================
  // Data Fetching
  // ==========================================
  const loadProject = (projectId: string, cancelled = false) => {
    getDashboardProject(projectId)
      .then((data) => {
        if (cancelled) return;
        setProject(data);
        // Initialize form fields
        setName(data.name);
        setSlug(data.slug);
        setStatus(data.status);
        setShortDescription(data.shortDescription || "");
        setLongDescription(data.longDescription || "");
        setLocationName(data.locationName || "");
        setCity(data.city || "");
        setCountry(data.country || "Indonesia");
        setCurrency(data.currency || "IDR");
        setBrandName(data.brandName || "");
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load project details.");
        setLoading(false);
      });
  };

  const loadGalleries = async () => {
    if (!id) return;
    setGalleriesLoading(true);
    setGalleriesError(null);
    try {
      const data = await getDashboardGalleries(id);
      setGalleries(data);
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to load project galleries.");
    } finally {
      setGalleriesLoading(false);
    }
  };

  const loadMedia = async () => {
    if (!id) return;
    setMediaLoading(true);
    setMediaError(null);
    try {
      const data = await getDashboardMedia(id);
      setMedia(data);
    } catch (err: any) {
      setMediaError(err.message || "Failed to load media assets.");
    } finally {
      setMediaLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    loadProject(id, cancelled);

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (activeTab === "galleries") {
      loadGalleries();
      loadMedia(); // loaded so they are available to attach to galleries
    } else if (activeTab === "media") {
      loadMedia();
    }
  }, [activeTab, id]);

  // Alert dismiss helper
  const triggerSuccessAlert = (message: string) => {
    setSuccessMessage(message);
    setTimeout(() => {
      setSuccessMessage(null);
    }, 4000);
  };

  // ==========================================
  // TAB 1 Handlers (Project Settings)
  // ==========================================
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    setEditLoading(true);
    setEditError(null);

    try {
      const updated = await updateDashboardProject(id, {
        name,
        slug,
        status,
        shortDescription: shortDescription || null,
        longDescription: longDescription || null,
        locationName: locationName || null,
        city: city || null,
        country,
        currency,
        brandName: brandName || null,
      });

      setProject(updated);
      triggerSuccessAlert("Project updated successfully.");
      setIsEditing(false);
      setEditLoading(false);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setEditError(err.message);
      } else {
        setEditError("An unexpected error occurred while saving.");
      }
      setEditLoading(false);
    }
  };

  const handleCancel = () => {
    if (project) {
      setName(project.name);
      setSlug(project.slug);
      setStatus(project.status);
      setShortDescription(project.shortDescription || "");
      setLongDescription(project.longDescription || "");
      setLocationName(project.locationName || "");
      setCity(project.city || "");
      setCountry(project.country || "Indonesia");
      setCurrency(project.currency || "IDR");
      setBrandName(project.brandName || "");
    }
    setIsEditing(false);
    setEditError(null);
  };

  // ==========================================
  // TAB 2 Handlers (Galleries CRUD)
  // ==========================================
  const handleGalleryTitleChange = (val: string) => {
    setGalleryTitle(val);
    if (!editingGallery) {
      const parsedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
      setGallerySlug(parsedSlug);
    }
  };

  const handleOpenCreateGallery = () => {
    setEditingGallery(null);
    setGalleryTitle("");
    setGallerySlug("");
    setGalleryDescription("");
    setGalleriesError(null);
    setShowGalleryForm(true);
  };

  const handleOpenEditGallery = (g: DashboardGalleryDto) => {
    setEditingGallery(g);
    setGalleryTitle(g.title);
    setGallerySlug(g.slug);
    setGalleryDescription(g.description || "");
    setGalleriesError(null);
    setShowGalleryForm(true);
  };

  const handleGallerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGallerySaving(true);
    setGalleriesError(null);

    try {
      if (editingGallery) {
        const updated = await updateDashboardGallery(editingGallery.id, {
          title: galleryTitle,
          slug: gallerySlug,
          description: galleryDescription || null,
        });
        setGalleries(galleries.map((g) => (g.id === updated.id ? updated : g)));
        triggerSuccessAlert("Gallery details updated successfully.");
      } else {
        const created = await createDashboardGallery({
          projectId: id,
          title: galleryTitle,
          slug: gallerySlug,
          description: galleryDescription || null,
        });
        setGalleries([created, ...galleries]);
        triggerSuccessAlert("Gallery created successfully.");
      }
      setShowGalleryForm(false);
      setEditingGallery(null);
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to save gallery.");
    } finally {
      setGallerySaving(false);
    }
  };

  const handleGalleryDelete = async (galleryId: string) => {
    if (!confirm("Are you sure you want to delete this gallery? This action cannot be undone.")) return;
    setGalleriesError(null);
    try {
      await deleteDashboardGallery(galleryId);
      setGalleries(galleries.filter((g) => g.id !== galleryId));
      triggerSuccessAlert("Gallery deleted successfully.");
      if (managingGallery?.id === galleryId) {
        setManagingGallery(null);
      }
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to delete gallery. Make sure it is not referenced by scene hotspots.");
    }
  };

  // ==========================================
  // Gallery Items Handlers (Attachment & Reorder)
  // ==========================================
  const handleAttachItem = async (mediaAssetId: string) => {
    if (!managingGallery) return;
    setGalleriesError(null);
    setUpdatingItemIds((prev) => ({ ...prev, [mediaAssetId]: true }));
    try {
      const newItem = await attachGalleryItem(managingGallery.id, {
        mediaAssetId,
        title: "",
        caption: "",
        sortOrder: managingGallery.items.length,
      });

      const updatedItems = [...managingGallery.items, newItem];
      const updatedGallery = { ...managingGallery, items: updatedItems };

      setManagingGallery(updatedGallery);
      setGalleries(galleries.map((g) => (g.id === updatedGallery.id ? updatedGallery : g)));
      triggerSuccessAlert("Item attached to gallery.");
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to attach item.");
    } finally {
      setUpdatingItemIds((prev) => ({ ...prev, [mediaAssetId]: false }));
    }
  };

  const handleDetachItem = async (itemId: string) => {
    if (!managingGallery) return;
    setGalleriesError(null);
    setUpdatingItemIds((prev) => ({ ...prev, [itemId]: true }));
    try {
      await deleteGalleryItem(managingGallery.id, itemId);
      const updatedItems = managingGallery.items.filter((it) => it.id !== itemId);
      const updatedGallery = { ...managingGallery, items: updatedItems };

      setManagingGallery(updatedGallery);
      setGalleries(galleries.map((g) => (g.id === updatedGallery.id ? updatedGallery : g)));
      triggerSuccessAlert("Item detached from gallery.");
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to detach item.");
    } finally {
      setUpdatingItemIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const handleMoveItem = async (index: number, direction: "up" | "down") => {
    if (!managingGallery) return;
    const items = [...managingGallery.items];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || index >= items.length || targetIndex < 0 || targetIndex >= items.length) return;

    const temp = items[index];
    const targetItem = items[targetIndex];
    if (!temp || !targetItem) return;

    items[index] = targetItem;
    items[targetIndex] = temp;

    const orderedIds = items.map((item) => item.id);
    setGalleriesError(null);
    try {
      const updatedGallery = await reorderGalleryItems(managingGallery.id, orderedIds);
      setManagingGallery(updatedGallery);
      setGalleries(galleries.map((g) => (g.id === updatedGallery.id ? updatedGallery : g)));
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to reorder gallery items.");
    }
  };

  const handleUpdateItemText = async (itemId: string, itemTitle: string, itemCaption: string) => {
    if (!managingGallery) return;
    setGalleriesError(null);
    try {
      const updatedItem = await updateGalleryItem(managingGallery.id, itemId, {
        title: itemTitle || null,
        caption: itemCaption || null,
      });

      const updatedItems = managingGallery.items.map((it) =>
        it.id === itemId ? { ...it, title: updatedItem.title, caption: updatedItem.caption } : it
      );
      const updatedGallery = { ...managingGallery, items: updatedItems };

      setManagingGallery(updatedGallery);
      setGalleries(galleries.map((g) => (g.id === updatedGallery.id ? updatedGallery : g)));
      triggerSuccessAlert("Item title/caption saved.");
    } catch (err: any) {
      setGalleriesError(err.message || "Failed to update item information.");
    }
  };

  // ==========================================
  // TAB 3 Handlers (Media metadata / upload)
  // ==========================================
  const handleOpenEditMedia = (m: DashboardMediaAssetDto) => {
    setEditingMedia(m);
    setMediaTitle(m.title || "");
    setMediaAltText(m.altText || "");
    const vis = (m.metadata && typeof m.metadata === "object" && "visibility" in m.metadata)
      ? ((m.metadata as any).visibility === "public" ? "public" : "private")
      : "private";
    setMediaVisibility(vis);
    setMediaError(null);
  };

  const handleMediaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMedia) return;
    setMediaSaving(true);
    setMediaError(null);

    try {
      const existingMetadata = (editingMedia.metadata && typeof editingMedia.metadata === "object")
        ? (editingMedia.metadata as Record<string, any>)
        : {};
      const updated = await updateDashboardMedia(editingMedia.id, {
        title: mediaTitle || null,
        altText: mediaAltText || null,
        metadata: {
          ...existingMetadata,
          visibility: mediaVisibility,
        },
      });
      setMedia(media.map((m) => (m.id === updated.id ? updated : m)));
      setEditingMedia(null);
      triggerSuccessAlert("Media asset metadata saved.");
    } catch (err: any) {
      setMediaError(err.message || "Failed to update media details.");
    } finally {
      setMediaSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file) return;

    setUploadLoading(true);
    setMediaError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("projectId", id);
    formData.append("title", (file.name ? file.name.split(".")[0] : "upload") || "upload");
    formData.append("altText", `Media file ${file.name || ""}`);

    const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";

    try {
      const response = await fetch("/api/dashboard/media", {
        method: "POST",
        headers: {
          "x-csrf-token": csrfToken,
        },
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || "Upload rejected by server.");
      }

      const resJson = await response.json();
      if (resJson?.data?.media) {
        setMedia([resJson.data.media, ...media]);
      }
      triggerSuccessAlert("Media uploaded successfully.");
    } catch (err: any) {
      setMediaError(err.message || "Upload failed.");
    } finally {
      setUploadLoading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
          <Link href="/dashboard/projects" className="hover:text-brand-ivory transition-colors">
            Projects
          </Link>
          <span>/</span>
          <span className="text-brand-ivory/50">Details</span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold text-brand-ivory sm:text-3xl">
          {loading ? "Loading details..." : project?.name || "Project Details"}
        </h1>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-300 transition-all duration-300">
          <p className="font-semibold flex items-center gap-1.5">
            <span>✓</span> {successMessage}
          </p>
        </div>
      )}

      {loading ? (
        <div className="animate-pulse rounded-xl border border-white/5 bg-white/[0.02] p-8 h-96" />
      ) : error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-red-300">
          <p className="font-semibold">Error Loading Project</p>
          <p className="mt-1 opacity-80">{error}</p>
          <Link
            href="/dashboard/projects"
            className="mt-4 inline-block text-xs font-semibold text-brand-gold hover:underline"
          >
            ← Back to projects
          </Link>
        </div>
      ) : project ? (
        <div className="space-y-6">
          {/* Tabs Workspace */}
          <div className="border-b border-white/5">
            <div className="flex gap-6">
              <button
                onClick={() => setActiveTab("general")}
                className={`pb-4 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
                  activeTab === "general"
                    ? "border-brand-gold text-brand-gold"
                    : "border-transparent text-brand-ivory/60 hover:text-brand-ivory"
                }`}
                data-testid="tab-general"
              >
                General Settings
              </button>
              <button
                onClick={() => setActiveTab("galleries")}
                className={`pb-4 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
                  activeTab === "galleries"
                    ? "border-brand-gold text-brand-gold"
                    : "border-transparent text-brand-ivory/60 hover:text-brand-ivory"
                }`}
                data-testid="tab-galleries"
              >
                Galleries
              </button>
              <button
                onClick={() => setActiveTab("media")}
                className={`pb-4 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
                  activeTab === "media"
                    ? "border-brand-gold text-brand-gold"
                    : "border-transparent text-brand-ivory/60 hover:text-brand-ivory"
                }`}
                data-testid="tab-media"
              >
                Media Library
              </button>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* TAB 1: General Settings View */}
          {/* ========================================================================= */}
          {activeTab === "general" && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-6">
                {isEditing ? (
                  <form onSubmit={handleSave} className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md space-y-6">
                    <h2 className="text-sm font-semibold text-brand-gold uppercase tracking-wider">
                      Edit Project Settings
                    </h2>

                    {editError && (
                      <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300">
                        <p className="font-semibold">Failed to save project</p>
                        <p className="mt-1 opacity-85">{editError}</p>
                      </div>
                    )}

                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <label htmlFor="projectName" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Project Name
                        </label>
                        <input
                          id="projectName"
                          name="name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="projectSlug" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Slug
                        </label>
                        <input
                          id="projectSlug"
                          name="slug"
                          type="text"
                          required
                          value={slug}
                          onChange={(e) => setSlug(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label htmlFor="projectStatus" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Status
                        </label>
                        <select
                          id="projectStatus"
                          name="status"
                          value={status}
                          onChange={(e) => setStatus(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-brand-ink px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="PUBLISHED">PUBLISHED</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="brandName" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Brand Name
                        </label>
                        <input
                          id="brandName"
                          name="brandName"
                          type="text"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="border-t border-white/5 pt-6 grid gap-6 sm:grid-cols-3">
                      <div>
                        <label htmlFor="locationName" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Location
                        </label>
                        <input
                          id="locationName"
                          name="locationName"
                          type="text"
                          value={locationName}
                          onChange={(e) => setLocationName(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="city" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          City
                        </label>
                        <input
                          id="city"
                          name="city"
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="country" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Country
                        </label>
                        <input
                          id="country"
                          name="country"
                          type="text"
                          required
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="currency" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Currency
                        </label>
                        <input
                          id="currency"
                          name="currency"
                          type="text"
                          required
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="border-t border-white/5 pt-6 space-y-4">
                      <div>
                        <label htmlFor="shortDescription" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Short Description
                        </label>
                        <textarea
                          id="shortDescription"
                          name="shortDescription"
                          rows={2}
                          value={shortDescription}
                          onChange={(e) => setShortDescription(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                        />
                      </div>

                      <div>
                        <label htmlFor="longDescription" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                          Long Description
                        </label>
                        <textarea
                          id="longDescription"
                          name="longDescription"
                          rows={6}
                          value={longDescription}
                          onChange={(e) => setLongDescription(e.target.value)}
                          className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                        />
                      </div>
                    </div>

                    <div className="border-t border-white/5 pt-6 flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-brand-ivory/60 hover:bg-white/[0.02] hover:text-brand-ivory transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={editLoading}
                        className="rounded-lg bg-brand-gold px-5 py-2 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 disabled:opacity-50 transition-all cursor-pointer"
                      >
                        {editLoading ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md relative">
                      <div className="flex justify-between items-center border-b border-white/5 pb-4">
                        <h2 className="text-sm font-semibold text-brand-gold uppercase tracking-wider">Description</h2>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase border ${
                          project.status === "PUBLISHED"
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                            : "bg-amber-500/10 border-amber-500/20 text-amber-400"
                        }`}>
                          {project.status}
                        </span>
                      </div>
                      <p className="mt-4 text-sm leading-7 text-brand-ivory/80 whitespace-pre-line">
                        {project.longDescription || project.shortDescription || "No detailed description provided."}
                      </p>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                      <div className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md">
                        <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">Geography</h3>
                        <dl className="mt-4 space-y-3 text-xs leading-relaxed text-brand-ivory/70">
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <dt>Location</dt>
                            <dd className="font-semibold text-brand-ivory">{project.locationName || "—"}</dd>
                          </div>
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <dt>City</dt>
                            <dd className="font-semibold text-brand-ivory">{project.city || "—"}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt>Country</dt>
                            <dd className="font-semibold text-brand-ivory">{project.country || "—"}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md">
                        <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">Branding & Finance</h3>
                        <dl className="mt-4 space-y-3 text-xs leading-relaxed text-brand-ivory/70">
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <dt>Brand Name</dt>
                            <dd className="font-semibold text-brand-ivory">{project.brandName || "—"}</dd>
                          </div>
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <dt>Slug</dt>
                            <dd className="font-mono text-brand-ivory/80">{project.slug}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt>Currency</dt>
                            <dd className="font-semibold text-brand-ivory">{project.currency || "IDR"}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Sidebar trigger */}
              <div className="space-y-6">
                {!isEditing && (
                  <div className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md">
                    <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">
                      Project Actions
                    </h3>
                    <button
                      onClick={() => setIsEditing(true)}
                      className="mt-4 flex w-full items-center justify-center rounded-lg bg-brand-gold px-4 py-2.5 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 transition-all cursor-pointer animate-none"
                      data-testid="edit-project-button"
                    >
                      ✎ Edit Project Details
                    </button>
                  </div>
                )}

                <div>
                  <Link
                    href="/dashboard/projects"
                    className="flex w-full items-center justify-center rounded-lg border border-white/10 px-4 py-2.5 text-xs font-semibold text-brand-ivory/70 hover:bg-white/[0.03] hover:text-brand-ivory transition-all"
                  >
                    ← Return to Projects
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: Galleries Admin Panel */}
          {/* ========================================================================= */}
          {activeTab === "galleries" && (
            <div className="space-y-6">
              {galleriesError && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300" data-testid="gallery-error">
                  <p className="font-semibold">Gallery operation failed</p>
                  <p className="mt-1 opacity-80">{galleriesError}</p>
                </div>
              )}

              {/* Header and Toggle */}
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-semibold text-brand-ivory">Project Galleries</h2>
                  <p className="text-xs text-brand-ivory/50 mt-1">
                    Manage galleries to be referenced in 3D interactive hotspots.
                  </p>
                </div>
                {!showGalleryForm && !managingGallery && (
                  <button
                    onClick={handleOpenCreateGallery}
                    className="rounded-lg bg-brand-gold px-4 py-2 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 transition-all cursor-pointer"
                    data-testid="create-gallery-button"
                  >
                    + Create Gallery
                  </button>
                )}
              </div>

              {/* Create/Edit Form */}
              {showGalleryForm && (
                <form onSubmit={handleGallerySubmit} className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-6 shadow-md space-y-4 max-w-xl" data-testid="gallery-form">
                  <h3 className="text-sm font-semibold text-brand-gold uppercase tracking-wider">
                    {editingGallery ? "Edit Gallery Details" : "Create New Gallery"}
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="galleryTitle" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                        Gallery Title
                      </label>
                      <input
                        id="galleryTitle"
                        type="text"
                        required
                        value={galleryTitle}
                        onChange={(e) => handleGalleryTitleChange(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        data-testid="gallery-title-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gallerySlug" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                        Slug (unique identifier)
                      </label>
                      <input
                        id="gallerySlug"
                        type="text"
                        required
                        value={gallerySlug}
                        onChange={(e) => setGallerySlug(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-mono"
                        data-testid="gallery-slug-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="galleryDescription" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Description
                    </label>
                    <textarea
                      id="galleryDescription"
                      rows={3}
                      value={galleryDescription}
                      onChange={(e) => setGalleryDescription(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                    />
                  </div>

                  <div className="flex gap-2 justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => setShowGalleryForm(false)}
                      className="rounded-lg border border-white/10 px-3.5 py-1.5 text-xs text-brand-ivory/60 hover:bg-white/[0.02]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={gallerySaving}
                      className="rounded-lg bg-brand-gold px-4.5 py-1.5 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 disabled:opacity-50"
                      data-testid="save-gallery-button"
                    >
                      {gallerySaving ? "Saving..." : "Save Gallery"}
                    </button>
                  </div>
                </form>
              )}

              {/* Sub-view: Manage Gallery Items Drawer */}
              {managingGallery && (
                <div className="border border-white/10 rounded-xl bg-[#0b0e14]/70 p-6 shadow-2xl space-y-6" data-testid="items-drawer">
                  <div className="flex justify-between items-start border-b border-white/5 pb-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-brand-gold">
                        Editing Items for Gallery:
                      </div>
                      <h3 className="text-lg font-semibold text-brand-ivory mt-1">{managingGallery.title}</h3>
                    </div>
                    <button
                      onClick={() => setManagingGallery(null)}
                      className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-brand-ivory/60 hover:bg-white/[0.02] hover:text-brand-ivory"
                      data-testid="close-drawer-button"
                    >
                      Close Items Editor
                    </button>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-2">
                    {/* Active Attachments */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-brand-gold">
                        Attached Items ({managingGallery.items.length})
                      </h4>

                      {managingGallery.items.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-brand-ivory/40">
                          No media attached to this gallery yet. Attach from the library on the right.
                        </div>
                      ) : (
                        <div className="space-y-3" data-testid="attached-items-list">
                          {managingGallery.items.map((item, index) => {
                            const mime = item.mediaAsset.mimeType || "";
                            return (
                              <div
                                key={item.id}
                                className="flex gap-4 p-3 rounded-lg border border-white/5 bg-[#141822]/85 shadow-md items-center justify-between"
                                data-testid={`attached-item-${index}`}
                              >
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  {/* Thumbnail */}
                                  <div className="h-12 w-12 rounded bg-black/40 overflow-hidden flex-shrink-0 border border-white/5 relative">
                                    {mime.startsWith("image/") ? (
                                      <img
                                        src={getSecureMediaUrl(item.mediaAsset)}
                                        alt={item.mediaAsset.altText || ""}
                                        className="object-cover h-full w-full"
                                      />
                                    ) : (
                                      <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-brand-gold">
                                        FILE
                                      </div>
                                    )}
                                  </div>
                                  {/* Details and inputs */}
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="text-[10px] font-mono text-brand-ivory/40 truncate">
                                      {mime}
                                    </div>
                                    <input
                                      type="text"
                                      placeholder="Override Title"
                                      defaultValue={item.title || ""}
                                      onBlur={(e) => handleUpdateItemText(item.id, e.target.value, item.caption || "")}
                                      className="block w-full bg-white/[0.02] border border-white/10 rounded px-2 py-0.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                                      data-testid={`item-title-input-${index}`}
                                    />
                                    <input
                                      type="text"
                                      placeholder="Add Caption"
                                      defaultValue={item.caption || ""}
                                      onBlur={(e) => handleUpdateItemText(item.id, item.title || "", e.target.value)}
                                      className="block w-full bg-white/[0.02] border border-white/10 rounded px-2 py-0.5 text-[10px] text-brand-ivory/70 focus:border-brand-gold focus:outline-none"
                                      data-testid={`item-caption-input-${index}`}
                                    />
                                  </div>
                                </div>

                                {/* Ordering & Actions */}
                                <div className="flex items-center gap-2">
                                  <div className="flex flex-col gap-1">
                                    <button
                                      onClick={() => handleMoveItem(index, "up")}
                                      disabled={index === 0}
                                      className="p-1 rounded bg-white/5 hover:bg-brand-gold/15 text-brand-ivory/80 disabled:opacity-30 disabled:hover:bg-white/5 cursor-pointer text-xs"
                                      title="Move Up"
                                      data-testid={`move-up-${index}`}
                                    >
                                      ▲
                                    </button>
                                    <button
                                      onClick={() => handleMoveItem(index, "down")}
                                      disabled={index === managingGallery.items.length - 1}
                                      className="p-1 rounded bg-white/5 hover:bg-brand-gold/15 text-brand-ivory/80 disabled:opacity-30 disabled:hover:bg-white/5 cursor-pointer text-xs"
                                      title="Move Down"
                                      data-testid={`move-down-${index}`}
                                    >
                                      ▼
                                    </button>
                                  </div>
                                  <button
                                    onClick={() => handleDetachItem(item.id)}
                                    disabled={updatingItemIds[item.id]}
                                    className="px-2.5 py-1.5 rounded bg-red-950/20 border border-red-500/20 text-[10px] font-semibold text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50 cursor-pointer"
                                    data-testid={`detach-button-${index}`}
                                  >
                                    Detach
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Media Assets Selector Library */}
                    <div className="space-y-4 border-l border-white/5 pl-6 lg:border-l">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-brand-gold">
                        Available Media Assets
                      </h4>

                      {media.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-brand-ivory/40">
                          No media assets found. Upload some in the Media Library tab.
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:overflow-y-auto sm:max-h-[400px] pr-2" data-testid="available-media-list">
                          {media.map((mAsset) => {
                            const isAttached = managingGallery.items.some((it) => it.mediaAssetId === mAsset.id);
                            const mime = mAsset.mimeType || "";
                            return (
                              <div
                                key={mAsset.id}
                                className={`flex flex-col sm:flex-row sm:items-center justify-between p-2.5 gap-2 rounded-lg border transition-all ${
                                  isAttached ? "border-emerald-500/10 bg-emerald-950/5 opacity-55" : "border-white/5 bg-[#141822]/45 hover:border-white/10"
                                }`}
                              >
                                <div className="flex items-center gap-3 w-full sm:flex-1 min-w-0">
                                  <div className="h-10 w-10 bg-black/35 rounded overflow-hidden flex-shrink-0 border border-white/5">
                                    {mime.startsWith("image/") ? (
                                      <img src={getSecureMediaUrl(mAsset)} alt="" className="object-cover h-full w-full" />
                                    ) : (
                                      <div className="h-full w-full flex items-center justify-center text-[8px] font-bold text-brand-gold">
                                        FILE
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold text-brand-ivory truncate">
                                      {mAsset.title || "Untitled Asset"}
                                    </div>
                                    <div className="text-[9px] text-brand-ivory/40 truncate">{mime}</div>
                                  </div>
                                </div>
                                <button
                                  onClick={() => handleAttachItem(mAsset.id)}
                                  disabled={isAttached || updatingItemIds[mAsset.id]}
                                  className={`w-full sm:w-auto text-center px-2.5 py-1.5 sm:py-1 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                    isAttached
                                      ? "bg-emerald-950/20 text-emerald-400 border border-emerald-500/20"
                                      : "bg-brand-gold text-brand-charcoal hover:bg-brand-gold/90"
                                  }`}
                                  data-testid={`attach-media-${mAsset.id}`}
                                >
                                  {isAttached ? "Attached" : "Attach"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Galleries List */}
              {galleriesLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2].map((n) => (
                    <div key={n} className="animate-pulse h-40 rounded-xl bg-white/[0.02] border border-white/5" />
                  ))}
                </div>
              ) : galleries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/5 bg-[#0b0e14]/20 p-12 text-center">
                  <h3 className="text-sm font-semibold text-brand-ivory">No galleries created yet</h3>
                  <p className="mt-2 text-xs text-brand-ivory/50">
                    Create galleries to organize and present image portfolios.
                  </p>
                  <button
                    onClick={handleOpenCreateGallery}
                    className="mt-4 rounded-lg bg-brand-gold px-4 py-2 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 transition-all cursor-pointer"
                  >
                    + Create First Gallery
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="galleries-list">
                  {galleries.map((gallery) => (
                    <div
                      key={gallery.id}
                      className="rounded-xl border border-white/5 bg-[#0b0e14]/50 p-5 shadow-md flex flex-col justify-between hover:border-white/10 transition-all"
                      data-testid={`gallery-card-${gallery.slug}`}
                    >
                      <div>
                        <div className="flex justify-between items-start">
                          <h3 className="text-sm font-bold text-brand-ivory truncate pr-2">{gallery.title}</h3>
                          <span className="text-[9px] font-bold uppercase tracking-wider text-brand-gold/80 bg-brand-gold/10 px-2 py-0.5 rounded border border-brand-gold/10">
                            {gallery.items.length} {gallery.items.length === 1 ? "item" : "items"}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-brand-ivory/40 mt-1 truncate">/{gallery.slug}</p>
                        <p className="mt-3 text-xs leading-relaxed text-brand-ivory/60 line-clamp-2 h-8">
                          {gallery.description || "No description provided."}
                        </p>
                      </div>

                      <div className="border-t border-white/5 mt-4 pt-4 flex justify-between gap-2">
                        <button
                          onClick={() => setManagingGallery(gallery)}
                          className="flex-1 rounded-lg border border-brand-gold/20 hover:border-brand-gold px-2 py-1.5 text-[10px] font-semibold text-brand-gold bg-brand-gold/5 transition-all text-center cursor-pointer"
                          data-testid={`manage-gallery-items-${gallery.slug}`}
                        >
                          Manage Items
                        </button>
                        <button
                          onClick={() => handleOpenEditGallery(gallery)}
                          className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] text-brand-ivory/70 hover:bg-white/[0.02]"
                          data-testid={`edit-gallery-${gallery.slug}`}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleGalleryDelete(gallery.id)}
                          className="rounded-lg border border-red-500/10 px-2.5 py-1.5 text-[10px] text-red-400 hover:bg-red-500/5 hover:border-red-500/20"
                          data-testid={`delete-gallery-${gallery.slug}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: Media Library View */}
          {/* ========================================================================= */}
          {activeTab === "media" && (
            <div className="space-y-6">
              {mediaError && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300">
                  <p className="font-semibold">Media Operation Error</p>
                  <p className="mt-1 opacity-80">{mediaError}</p>
                </div>
              )}

              {/* Top upload bar */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-[#0b0e14]/30 p-4 border border-white/5 rounded-xl shadow-inner">
                <div>
                  <h2 className="text-sm font-semibold text-brand-ivory">Asset Uploader</h2>
                  <p className="text-[10px] text-brand-ivory/40 mt-0.5">
                    Drag and drop or click to upload PNG, JPEG, or WebP up to 10MB.
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="media-file-input"
                    className={`inline-flex items-center justify-center rounded-lg bg-brand-gold px-4 py-2 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 transition-all cursor-pointer ${
                      uploadLoading ? "opacity-50 cursor-wait" : ""
                    }`}
                  >
                    {uploadLoading ? "Uploading..." : "+ Upload File"}
                  </label>
                  <input
                    id="media-file-input"
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    disabled={uploadLoading}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Edit metadata panel (if active) */}
              {editingMedia && (
                <form onSubmit={handleMediaSubmit} className="rounded-xl border border-brand-gold/20 bg-[#0b0e14]/70 p-6 shadow-xl max-w-md space-y-4" data-testid="media-metadata-form">
                  <div>
                    <h3 className="text-sm font-bold text-brand-gold">Edit Media Metadata</h3>
                    <p className="text-[10px] text-brand-ivory/40 mt-1 font-mono truncate">{getSecureMediaUrl(editingMedia)}</p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label htmlFor="mediaTitleInput" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                        Asset Title
                      </label>
                      <input
                        id="mediaTitleInput"
                        type="text"
                        required
                        value={mediaTitle}
                        onChange={(e) => setMediaTitle(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        data-testid="media-title-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="mediaAltTextInput" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                        Alt Text (SEO/Accessibility)
                      </label>
                      <input
                        id="mediaAltTextInput"
                        type="text"
                        required
                        value={mediaAltText}
                        onChange={(e) => setMediaAltText(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        data-testid="media-alt-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="mediaVisibilitySelect" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                        Visibility
                      </label>
                      <select
                        id="mediaVisibilitySelect"
                        value={mediaVisibility}
                        onChange={(e) => setMediaVisibility(e.target.value as "public" | "private")}
                        className="mt-1.5 block w-full rounded-lg border border-white/10 bg-brand-charcoal px-3.5 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-sans"
                        data-testid="media-visibility-select"
                      >
                        <option value="private" className="bg-brand-charcoal text-brand-ivory">Private (Authenticated Only)</option>
                        <option value="public" className="bg-brand-charcoal text-brand-ivory">Public (Showroom & Website)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingMedia(null)}
                      className="rounded-lg border border-white/10 px-3.5 py-1.5 text-xs text-brand-ivory/60 hover:bg-white/[0.02]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={mediaSaving}
                      className="rounded-lg bg-brand-gold px-4 py-1.5 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 disabled:opacity-50"
                      data-testid="save-media-metadata-button"
                    >
                      {mediaSaving ? "Saving..." : "Save Metadata"}
                    </button>
                  </div>
                </form>
              )}

              {/* Assets Grid */}
              {mediaLoading ? (
                <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="animate-pulse h-40 rounded-xl bg-white/[0.02] border border-white/5" />
                  ))}
                </div>
              ) : media.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/5 bg-[#0b0e14]/20 p-12 text-center">
                  <h3 className="text-sm font-semibold text-brand-ivory">Your Media Library is empty</h3>
                  <p className="mt-2 text-xs text-brand-ivory/50">
                    Upload images to present real-estate showrooms and unit designs.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" data-testid="media-assets-grid">
                  {media.map((asset) => {
                    const mime = asset.mimeType || "";
                    const size = asset.sizeBytes || 0;
                    return (
                      <div
                        key={asset.id}
                        onClick={() => handleOpenEditMedia(asset)}
                        className="group rounded-xl border border-white/5 bg-[#0b0e14]/50 overflow-hidden shadow hover:border-brand-gold/45 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
                        data-testid={`media-card-${asset.id}`}
                      >
                        {/* Image Viewer */}
                        <div className="aspect-video w-full bg-black/40 overflow-hidden relative border-b border-white/5">
                          {mime.startsWith("image/") ? (
                            <img
                              src={getSecureMediaUrl(asset)}
                              alt={asset.altText || ""}
                              className="object-cover h-full w-full group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-xs font-semibold text-brand-gold bg-brand-ink/45">
                              FILE
                            </div>
                          )}
                          {/* Visibility badge */}
                          <div className="absolute top-2 left-2 z-10">
                            {((asset.metadata as any)?.visibility === "public") ? (
                              <span 
                                className="rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-sans"
                                data-testid={`media-visibility-badge-${asset.id}`}
                              >
                                Public
                              </span>
                            ) : (
                              <span 
                                className="rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider bg-white/5 text-white/40 border border-white/10 font-sans"
                                data-testid={`media-visibility-badge-${asset.id}`}
                              >
                                Private
                              </span>
                            )}
                          </div>
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-[10px] font-bold text-brand-gold uppercase tracking-wider">
                              Edit Metadata
                            </span>
                          </div>
                        </div>

                        {/* Info */}
                        <div className="p-3 space-y-1">
                          <div className="text-xs font-bold text-brand-ivory truncate group-hover:text-brand-gold transition-colors">
                            {asset.title || "Untitled"}
                          </div>
                          <div className="flex justify-between items-center text-[8px] text-brand-ivory/40 font-mono">
                            <span>{mime ? (mime.split("/")[1] || "").toUpperCase() : "RAW"}</span>
                            <span>{(size / 1024).toFixed(0)} KB</span>
                          </div>
                          {asset.altText && (
                            <div className="text-[9px] text-brand-ivory/50 truncate italic mt-1">
                              Alt: "{asset.altText}"
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
