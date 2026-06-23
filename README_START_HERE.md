# Enterprise Luxury Real Estate AI-Interactive Platform — Starter Context Pack v2

Tanggal: 2026-06-20

Versi ini memperbarui paket awal agar sesuai dengan keputusan terbaru:

- `ui-ux-pro-max-skill` dari `nextlevelbuilder/ui-ux-pro-max-skill` dimasukkan sebagai recommended external skill.
- Skill routing ditambahkan agar UI/UX skill tidak dipakai untuk backend, schema, worker, atau WebGL core.
- R3F/WebGL punya skill stack sendiri.
- Agent mapping diperjelas untuk Codex, Claude, dan Antigravity/Agy.
- Custom skills tambahan ditambahkan untuk enterprise, luxury, AI governance, testing, security, asset pipeline, dan R3F.

Definisi produk:

```txt
Luxury Real Estate Sales Operating System
```

Definisi teknis:

```txt
Multi-tenant enterprise platform for immersive property presentation,
AI-assisted lead intelligence, concierge sales workflow,
and controlled luxury real estate digital operations.
```

Baca urutan ini:

1. `USER_ACTION_PLAN.md`
2. `.context/PROJECT_BRIEF.md`
3. `.context/SKILL_ROUTING.md`
4. `.context/R3F_SKILL_STACK.md`
5. `.context/ARCHITECTURE.md`
6. `.context/AI_HANDOFF_PROTOCOL.md`
7. `.context/TASK_BOARD.md`
8. `.skills/README_SKILLS_AND_ADDONS.md`
9. `.agents/prompts/`

Aturan utama:

```txt
ui-ux-pro-max-skill = UI/UX enhancer
R3F custom skills = WebGL engine / scene / camera / shader
Codex skills = backend/schema/API/worker
Agy skills = dashboard/UI/E2E/browser QA
```
