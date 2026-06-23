"use client";

import React, { useEffect, useState } from "react";
import { 
  getDashboardProjects, 
  getDashboardScene, 
  getDashboardUnits,
  createDashboardHotspot,
  updateDashboardHotspot,
  deleteDashboardHotspot,
  type DashboardProject, 
  type DashboardScenePayload, 
  type DashboardSceneHotspot,
  type DashboardUnit
} from "@/components/dashboard/dashboardApi";

export default function SceneBuilderPage() {
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [scenePayload, setScenePayload] = useState<DashboardScenePayload | null>(null);
  
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingScene, setLoadingScene] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Selected Hotspot for property panel inspection
  const [selectedHotspot, setSelectedHotspot] = useState<DashboardSceneHotspot | null>(null);

  // Form draft state
  const [draftHotspot, setDraftHotspot] = useState<Partial<DashboardSceneHotspot> | null>(null);

  // Mode: creating a new hotspot
  const [isCreating, setIsCreating] = useState(false);

  // List of units for dropdown binding
  const [units, setUnits] = useState<DashboardUnit[]>([]);

  // Mutation feedback states
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Filter out soft-deleted hotspots from UI listings
  const visibleHotspots = scenePayload
    ? scenePayload.hotspots.filter((h) => h.isActive !== false)
    : [];

  // Load initial projects list
  useEffect(() => {
    let cancelled = false;
    getDashboardProjects()
      .then((data) => {
        if (cancelled) return;
        setProjects(data);
        setLoadingProjects(false);
        if (data.length > 0 && data[0]) {
          setSelectedProjectId(data[0].id);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load projects portfolio.");
        setLoadingProjects(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch scene payload and units when selected project changes
  useEffect(() => {
    if (!selectedProjectId) return;
    let cancelled = false;
    setLoadingScene(true);
    setScenePayload(null);
    setSelectedHotspot(null);
    setDraftHotspot(null);
    setIsCreating(false);
    setSuccessMessage(null);
    setFormError(null);
    
    getDashboardScene(selectedProjectId)
      .then((data) => {
        if (cancelled) return;
        setScenePayload(data);
        setLoadingScene(false);
        if (data.hotspots.length > 0 && data.hotspots[0]) {
          setSelectedHotspot(data.hotspots[0]);
          setDraftHotspot(data.hotspots[0]);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load scene payload.");
        setLoadingScene(false);
      });

    getDashboardUnits(selectedProjectId)
      .then((data) => {
        if (cancelled) return;
        setUnits(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId]);

  // Helper to extract numeric values safely from coordinate fields
  const getPositionValue = (pos: any, axis: "x" | "y" | "z"): number => {
    if (Array.isArray(pos)) {
      if (axis === "x") return pos[0] ?? 0;
      if (axis === "y") return pos[1] ?? 0;
      return pos[2] ?? 0;
    }
    return pos?.[axis] ?? 0;
  };

  const handlePositionChange = (axis: "x" | "y" | "z", val: string) => {
    const num = parseFloat(val);
    const resolvedNum = isNaN(num) ? 0 : num;
    setDraftHotspot((prev) => {
      if (!prev) return null;
      const currentPos = prev.position || [0, 0, 0];
      let newPos: [number, number, number];
      if (Array.isArray(currentPos)) {
        const x = axis === "x" ? resolvedNum : (currentPos[0] ?? 0);
        const y = axis === "y" ? resolvedNum : (currentPos[1] ?? 0);
        const z = axis === "z" ? resolvedNum : (currentPos[2] ?? 0);
        newPos = [x, y, z];
      } else {
        const x = axis === "x" ? resolvedNum : (currentPos.x ?? 0);
        const y = axis === "y" ? resolvedNum : (currentPos.y ?? 0);
        const z = axis === "z" ? resolvedNum : (currentPos.z ?? 0);
        newPos = [x, y, z];
      }
      return { ...prev, position: newPos };
    });
  };

  // Toggle adding new hotspot
  const handleAddNewHotspot = () => {
    setFormError(null);
    setSuccessMessage(null);
    setIsCreating(true);
    setSelectedHotspot(null);
    setDraftHotspot({
      label: "New Hotspot",
      kind: "INFO",
      position: [0, 0, 0],
      payload: {},
      sortOrder: 0,
      roomId: "",
      unitId: "",
      galleryId: "",
      isActive: true,
    });
  };

  // Cancel create/edit action
  const handleCancel = () => {
    setFormError(null);
    setSuccessMessage(null);
    setIsCreating(false);
    if (scenePayload && scenePayload.hotspots.length > 0) {
      const firstHotspot = scenePayload.hotspots[0];
      if (firstHotspot) {
        setSelectedHotspot(firstHotspot);
        setDraftHotspot(firstHotspot);
      }
    } else {
      setSelectedHotspot(null);
      setDraftHotspot(null);
    }
  };

  // Save (Create or Update Hotspot)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftHotspot) return;
    if (!draftHotspot.label?.trim()) {
      setFormError("Hotspot label is required.");
      return;
    }

    setSaving(true);
    setFormError(null);
    setSuccessMessage(null);

    try {
      const pos = draftHotspot.position || [0, 0, 0];
      const x = getPositionValue(pos, "x");
      const y = getPositionValue(pos, "y");
      const z = getPositionValue(pos, "z");

      const payload = {
        label: draftHotspot.label,
        kind: draftHotspot.kind,
        position: [x, y, z], // Send as array as expected by parser validation
        roomId: draftHotspot.roomId || null,
        unitId: draftHotspot.unitId || null,
        galleryId: draftHotspot.galleryId || null,
        payload: draftHotspot.payload || {},
        sortOrder: Number(draftHotspot.sortOrder ?? 0),
        isActive: draftHotspot.isActive !== false,
      };

      if (isCreating) {
        if (!selectedProjectId) throw new Error("No project selected.");
        
        const response = await createDashboardHotspot({
          ...payload,
          projectId: selectedProjectId,
          sceneConfigId: scenePayload?.scene?.id || null,
        });

        if (scenePayload) {
          setScenePayload({
            ...scenePayload,
            hotspots: [...scenePayload.hotspots, response],
          });
        }

        setSelectedHotspot(response);
        setDraftHotspot(response);
        setIsCreating(false);
        setSuccessMessage("Hotspot created successfully.");
      } else {
        if (!selectedHotspot?.id) throw new Error("No hotspot selected.");
        
        const response = await updateDashboardHotspot(selectedHotspot.id, payload);

        if (scenePayload) {
          setScenePayload({
            ...scenePayload,
            hotspots: scenePayload.hotspots.map((h) => h.id === response.id ? response : h),
          });
        }

        setSelectedHotspot(response);
        setDraftHotspot(response);
        setSuccessMessage("Hotspot updated successfully.");
      }

      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to save hotspot settings.");
    } finally {
      setSaving(false);
    }
  };

  // Delete Hotspot
  const handleDelete = async () => {
    if (!selectedHotspot?.id) return;
    if (!window.confirm("Are you sure you want to delete this hotspot?")) return;

    setSaving(true);
    setFormError(null);
    setSuccessMessage(null);

    try {
      await deleteDashboardHotspot(selectedHotspot.id);

      if (scenePayload) {
        const updatedHotspots = scenePayload.hotspots.filter((h) => h.id !== selectedHotspot.id);
        setScenePayload({
          ...scenePayload,
          hotspots: updatedHotspots,
        });

        const firstHotspot = updatedHotspots[0];
        if (firstHotspot) {
          setSelectedHotspot(firstHotspot);
          setDraftHotspot(firstHotspot);
        } else {
          setSelectedHotspot(null);
          setDraftHotspot(null);
        }
      }

      setSuccessMessage("Hotspot deleted successfully.");
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to delete hotspot.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header section with Project Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
            Showroom Engine
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-brand-ivory sm:text-3xl">
            Scene Builder Lite
          </h1>
        </div>

        {/* Project Selector dropdown */}
        {!loadingProjects && projects.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-brand-ivory/50">Active Context:</span>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0b0e14]/80 px-3 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Editor Active Notice */}
      <div className="rounded-xl border border-brand-teal/20 bg-brand-teal/5 p-4 text-xs text-brand-teal flex items-center gap-2">
        <span className="text-base">⚡</span>
        <p>
          <strong>Editor Mode Active:</strong> You can create, update coordinates, change kinds, assign unit bindings, and soft-delete hotspots in real-time.
        </p>
      </div>

      {/* Main feedback banners */}
      {successMessage && (
        <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-xs text-green-300">
          ✓ {successMessage}
        </div>
      )}
      {formError && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
          ⚠️ {formError}
        </div>
      )}

      {loadingProjects || loadingScene ? (
        <div className="animate-pulse rounded-xl border border-white/5 bg-white/[0.02] p-8 h-[600px]" />
      ) : error && !scenePayload ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-red-300">
          <p className="font-semibold">Error Loading Scene Payload</p>
          <p className="mt-1 opacity-80">{error}</p>
        </div>
      ) : scenePayload ? (
        <div className="space-y-6">
          {/* Main Scene Builder Split Layout */}
          <div className="grid gap-6 lg:grid-cols-4">
            
            {/* Left Panel: Hotspots & Objects Tree (1 Col) */}
            <div className="lg:col-span-1 flex flex-col rounded-xl border border-white/5 bg-[#0b0e14]/50 overflow-hidden h-[480px]">
              <div className="border-b border-white/5 bg-white/[0.02] px-4 py-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">Hotspots List</h3>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {visibleHotspots.map((hotspot) => (
                  <button
                    key={hotspot.id}
                    onClick={() => {
                      setIsCreating(false);
                      setSelectedHotspot(hotspot);
                      setDraftHotspot(hotspot);
                      setFormError(null);
                      setSuccessMessage(null);
                    }}
                    className={`w-full text-left rounded-lg px-3 py-2.5 text-xs transition-all flex items-center justify-between ${
                      selectedHotspot?.id === hotspot.id && !isCreating
                        ? "bg-brand-gold/15 text-brand-gold border border-brand-gold/30 font-semibold"
                        : "text-brand-ivory/60 hover:bg-white/[0.02] hover:text-brand-ivory"
                    }`}
                    data-testid={`hotspot-item-${hotspot.label}`}
                  >
                    <span>📍 {hotspot.label}</span>
                    <span className="text-[10px] opacity-50 uppercase tracking-wide font-mono">{hotspot.kind}</span>
                  </button>
                ))}
                {visibleHotspots.length === 0 && (
                  <p className="text-xs text-brand-ivory/40 p-4 italic">No hotspots registered in this scene.</p>
                )}
              </div>
              <div className="p-3 border-t border-white/5 bg-white/[0.01]">
                <button
                  onClick={handleAddNewHotspot}
                  className="w-full rounded-lg border border-dashed border-white/10 hover:border-brand-gold/40 py-2 text-center text-xs text-brand-gold/80 hover:text-brand-gold font-medium transition-all"
                  data-testid="add-hotspot-button"
                >
                  ➕ Add Hotspot
                </button>
              </div>
            </div>

            {/* Center Panel: Vector Blueprint Preview Viewport (2 Cols) */}
            <div className="lg:col-span-2 rounded-xl border border-white/5 bg-[#07090e] p-6 flex flex-col justify-between h-[480px] relative overflow-hidden">
              {/* Architectural Grid Line Overlays */}
              <div className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage: "radial-gradient(circle, #c8a85a 1px, transparent 1px), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
                  backgroundSize: "20px 20px, 40px 40px, 40px 40px"
                }}
              />
              
              {/* Header inside viewport */}
              <div className="flex items-center justify-between z-10">
                <span className="inline-flex items-center gap-1 rounded bg-[#0b0e14] border border-white/10 px-2 py-0.5 text-[9px] font-mono text-brand-ivory/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-teal" />
                  PREVIEW CANVAS
                </span>
                <span className="text-[10px] font-mono text-brand-gold/60 uppercase">Preset: {scenePayload.scene.style}</span>
              </div>

              {/* Curated visual Vector Wireframe Building Mock */}
              <div className="flex-1 flex flex-col items-center justify-center z-10 relative">
                {/* SVG representing a luxury architectural line drawing */}
                <svg width="240" height="180" viewBox="0 0 240 180" className="opacity-40">
                  {/* Grid floor projection lines */}
                  <line x1="20" y1="160" x2="220" y2="160" stroke="#c8a85a" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="160" x2="80" y2="100" stroke="#c8a85a" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="220" y1="160" x2="160" y2="100" stroke="#c8a85a" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="80" y1="100" x2="160" y2="100" stroke="#c8a85a" strokeWidth="1" strokeDasharray="3,3" />
                  
                  {/* Building wireframe boxes */}
                  <rect x="70" y="40" width="100" height="90" fill="none" stroke="#2b8c8c" strokeWidth="1.5" />
                  <rect x="90" y="20" width="60" height="110" fill="none" stroke="#2b8c8c" strokeWidth="1" />
                  
                  {/* Neon accent diagonal lines */}
                  <line x1="70" y1="40" x2="90" y2="20" stroke="#c8a85a" strokeWidth="1" />
                  <line x1="170" y1="40" x2="150" y2="20" stroke="#c8a85a" strokeWidth="1" />
                </svg>

                {/* Simulated Projected Hotspot Overlay Dots */}
                {visibleHotspots.map((hotspot) => {
                  const isSelected = selectedHotspot?.id === hotspot.id && !isCreating;
                  const pos = hotspot.position;
                  const x = getPositionValue(pos, "x");
                  const y = getPositionValue(pos, "y");
                  const mappedX = 120 + x * 20;
                  const mappedY = 90 - y * 20;
                  
                  return (
                    <button
                      key={hotspot.id}
                      onClick={() => {
                        setIsCreating(false);
                        setSelectedHotspot(hotspot);
                        setDraftHotspot(hotspot);
                        setFormError(null);
                        setSuccessMessage(null);
                      }}
                      style={{ left: `${mappedX}px`, top: `${mappedY}px` }}
                      className={`absolute h-4 w-4 rounded-full border flex items-center justify-center z-20 transition-all ${
                        isSelected
                          ? "bg-brand-gold border-brand-gold shadow-[0_0_12px_#c8a85a] scale-125"
                          : "bg-[#0b0e14]/80 border-[#2b8c8c] hover:border-brand-gold hover:scale-110"
                      }`}
                      title={hotspot.label}
                      data-testid={`canvas-hotspot-${hotspot.label}`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    </button>
                  );
                })}

                {/* Pulsating active ring for previewing draft coordinates */}
                {draftHotspot && (
                  (() => {
                    const pos = draftHotspot.position;
                    const x = getPositionValue(pos, "x");
                    const y = getPositionValue(pos, "y");
                    const mappedX = 120 + x * 20;
                    const mappedY = 90 - y * 20;

                    return (
                      <div
                        style={{ left: `${mappedX}px`, top: `${mappedY}px` }}
                        className="absolute h-6 w-6 -translate-x-1 -translate-y-1 rounded-full border-2 border-brand-teal bg-brand-teal/20 flex items-center justify-center z-30 pointer-events-none animate-pulse"
                      >
                        <span className="h-2 w-2 rounded-full bg-brand-teal" />
                      </div>
                    );
                  })()
                )}
              </div>

              {/* Viewport bottom coordinates label */}
              <div className="flex items-center justify-between text-[10px] text-brand-ivory/40 font-mono z-10">
                <span>DPR: Capped</span>
                <span>Coordinates: R3F Canvas Local Orthogonal</span>
              </div>
            </div>

            {/* Right Panel: Properties Panel Form (1 Col) */}
            <div className="lg:col-span-1 flex flex-col rounded-xl border border-white/5 bg-[#0b0e14]/50 overflow-hidden h-[480px]">
              <div className="border-b border-white/5 bg-white/[0.02] px-4 py-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">
                  {isCreating ? "Add Hotspot" : "Properties"}
                </h3>
                {isCreating && (
                  <span className="rounded bg-brand-gold/10 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wide text-brand-gold font-bold">
                    New
                  </span>
                )}
              </div>
              
              <div className="flex-1 p-4 overflow-y-auto">
                {draftHotspot ? (
                  <form onSubmit={handleSave} className="space-y-4">
                    {/* Hotspot Label */}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Hotspot Label</label>
                      <input
                        type="text"
                        name="label"
                        required
                        maxLength={160}
                        value={draftHotspot.label || ""}
                        onChange={(e) => setDraftHotspot({ ...draftHotspot, label: e.target.value })}
                        className="mt-1.5 w-full rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        placeholder="e.g. Grand Living"
                      />
                    </div>

                    {/* Hotspot Kind */}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Activation Kind</label>
                      <select
                        name="kind"
                        value={draftHotspot.kind || "INFO"}
                        onChange={(e) => setDraftHotspot({ ...draftHotspot, kind: e.target.value })}
                        className="mt-1.5 w-full rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-mono"
                      >
                        <option value="INFO" className="bg-[#0b0e14]">INFO (Info panel)</option>
                        <option value="UNIT" className="bg-[#0b0e14]">UNIT (Unit panel)</option>
                        <option value="GALLERY" className="bg-[#0b0e14]">GALLERY (Photo/Media panel)</option>
                      </select>
                    </div>

                    {/* Coordinates x, y, z */}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40 font-mono">3D Position (X, Y, Z)</label>
                      <div className="mt-1.5 grid grid-cols-3 gap-2 font-mono text-xs">
                        <div>
                          <span className="text-[9px] text-brand-gold/60 block mb-0.5">X</span>
                          <input
                            type="number"
                            name="x"
                            step="0.1"
                            value={getPositionValue(draftHotspot.position, "x")}
                            onChange={(e) => handlePositionChange("x", e.target.value)}
                            className="w-full text-center rounded border border-white/10 bg-white/[0.03] py-1 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-brand-gold/60 block mb-0.5">Y</span>
                          <input
                            type="number"
                            name="y"
                            step="0.1"
                            value={getPositionValue(draftHotspot.position, "y")}
                            onChange={(e) => handlePositionChange("y", e.target.value)}
                            className="w-full text-center rounded border border-white/10 bg-white/[0.03] py-1 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-brand-gold/60 block mb-0.5">Z</span>
                          <input
                            type="number"
                            name="z"
                            step="0.1"
                            value={getPositionValue(draftHotspot.position, "z")}
                            onChange={(e) => handlePositionChange("z", e.target.value)}
                            className="w-full text-center rounded border border-white/10 bg-white/[0.03] py-1 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Unit Binding Selection (Condition: kind === 'UNIT') */}
                    {draftHotspot.kind === "UNIT" && (
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Unit Binding</label>
                        <select
                          name="unitId"
                          value={draftHotspot.unitId || ""}
                          onChange={(e) => setDraftHotspot({ ...draftHotspot, unitId: e.target.value || null })}
                          className="mt-1.5 w-full rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                        >
                          <option value="" className="bg-[#0b0e14]">-- Select Unit --</option>
                          {units.map((u) => (
                            <option key={u.id} value={u.id} className="bg-[#0b0e14]">
                              {u.code} - {u.name} ({u.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Room Binding Selection */}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Room Binding (Optional)</label>
                      <select
                        name="roomId"
                        value={draftHotspot.roomId || ""}
                        onChange={(e) => setDraftHotspot({ ...draftHotspot, roomId: e.target.value || null })}
                        className="mt-1.5 w-full rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                      >
                        <option value="" className="bg-[#0b0e14]">-- No Room Binding --</option>
                        <option value="10000000-0000-4000-8000-000000000801" className="bg-[#0b0e14]">Arrival Lobby</option>
                        <option value="10000000-0000-4000-8000-000000000802" className="bg-[#0b0e14]">Grand Living</option>
                        <option value="10000000-0000-4000-8000-000000000803" className="bg-[#0b0e14]">Chef Kitchen</option>
                        <option value="10000000-0000-4000-8000-000000000804" className="bg-[#0b0e14]">Primary Suite</option>
                        <option value="10000000-0000-4000-8000-000000000805" className="bg-[#0b0e14]">Ensuite Bath</option>
                        <option value="10000000-0000-4000-8000-000000000806" className="bg-[#0b0e14]">Sky Balcony</option>
                        <option value="10000000-0000-4000-8000-000000000807" className="bg-[#0b0e14]">Private Office</option>
                        <option value="10000000-0000-4000-8000-000000000808" className="bg-[#0b0e14]">Pool Deck</option>
                      </select>
                    </div>

                    {/* Gallery Binding Selection */}
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/40">Gallery Binding (Optional)</label>
                      <select
                        name="galleryId"
                        value={draftHotspot.galleryId || ""}
                        onChange={(e) => setDraftHotspot({ ...draftHotspot, galleryId: e.target.value || null })}
                        className="mt-1.5 w-full rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                      >
                        <option value="" className="bg-[#0b0e14]">-- No Gallery Binding --</option>
                        <option value="10000000-0000-4000-8000-000000001201" className="bg-[#0b0e14]">Showroom Gallery</option>
                      </select>
                    </div>

                    {/* Action buttons */}
                    <div className="pt-2 flex flex-col gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full rounded bg-brand-gold px-4 py-2 text-xs font-semibold text-[#080b10] hover:bg-brand-gold-light transition-all disabled:opacity-50"
                        data-testid="save-hotspot-button"
                      >
                        {saving ? "Saving..." : isCreating ? "Create Hotspot" : "Save Changes"}
                      </button>
                      
                      {isCreating ? (
                        <button
                          type="button"
                          onClick={handleCancel}
                          className="w-full rounded border border-white/10 hover:bg-white/[0.02] py-2 text-xs text-brand-ivory font-medium transition-all"
                          data-testid="cancel-hotspot-button"
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleDelete}
                          disabled={saving}
                          className="w-full rounded border border-red-500/30 hover:bg-red-500/10 py-2 text-xs text-red-300 font-medium transition-all"
                          data-testid="delete-hotspot-button"
                        >
                          Delete Hotspot
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-brand-ivory/40 italic">Select a hotspot on the left or viewport to view properties.</p>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Panel: Camera Path Timeline Summary */}
          <div className="rounded-xl border border-white/5 bg-[#0b0e14]/50 overflow-hidden">
            <div className="border-b border-white/5 bg-white/[0.02] px-6 py-4">
              <h3 className="text-xs font-semibold text-brand-gold uppercase tracking-wider">Camera Paths Timeline Summary</h3>
            </div>
            <div className="p-6">
              {scenePayload.cameraPaths.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-3">
                  {scenePayload.cameraPaths.map((path) => (
                    <div key={path.id} className="p-4 rounded-xl border border-white/5 bg-[#07090e] space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold text-brand-ivory">{path.name}</h4>
                        <span className="font-mono text-[9px] text-brand-gold/60">key: {path.key}</span>
                      </div>
                      <p className="text-[10px] text-brand-ivory/55">
                        Transition nodes registered: <span className="font-semibold text-brand-teal">{path.path?.length || 0} nodes</span>
                      </p>
                      
                      {/* Timeline Node Flow Visualization */}
                      <div className="flex items-center gap-2 pt-2 text-[8px] font-mono text-brand-ivory/40 overflow-x-auto">
                        {path.path && path.path.map((_node: any, idx: number) => (
                          <React.Fragment key={idx}>
                            {idx > 0 && <span>➜</span>}
                            <span className="rounded bg-white/[0.02] border border-white/10 px-1 py-0.5">Node {idx+1}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-brand-ivory/40 italic">No camera paths registered in this scene config.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
