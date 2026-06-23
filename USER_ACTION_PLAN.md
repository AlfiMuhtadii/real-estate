# USER_ACTION_PLAN.md

Dokumen ini khusus untuk owner proyek.

## 1. Keputusan yang harus dikunci sebelum coding

Isi:

```txt
Nama produk: Gpa The Luxury
Target market utama: Menegeah Ke atas
Negara awal: Indonesia
Bahasa awal: Indonesia
Currency awal: Rupiah
MVP untuk 1 project demo atau multi-tenant langsung: Multi-Tenant
Backend: Next.js API Routes atau FastAPI: Next.js
ORM: Prisma atau Drizzle: Prisma
Auth: custom email/password atau Clerk/Auth.js:
Storage: local dulu atau S3-compatible: local dulu
WhatsApp: dummy adapter dulu atau Meta Cloud API langsung: Baileys
AI provider awal: OpenAI / Gemini / Anthropic / dummy: gemini
```

Rekomendasi awal:

```txt
Framework: Next.js + TypeScript
Database: PostgreSQL
ORM: Prisma
Queue: Redis + BullMQ
Storage MVP: local/S3-compatible abstraction
AI MVP: provider abstraction + dummy provider first
WhatsApp MVP: outbound log + dummy adapter first
WebGL: R3F + Drei + postprocessing + GSAP
Testing: Vitest/Jest + Playwright
```

## 2. Skill yang boleh diinstal

### Wajib/berguna

```txt
ui-ux-pro-max-skill
frontend-design if available
webapp-testing if available
```

### Jangan global dulu

Hindari:

```bash
uipro init --ai claude --global
```

Pakai local:

```bash
npm install -g uipro-cli
cd /path/to/project
uipro init --ai claude
uipro init --ai antigravity
```

Codex opsional:

```bash
uipro init --ai codex
```

## 3. Aturan penggunaan skill

Baca:

```txt
.context/SKILL_ROUTING.md
.context/SKILL_INSTALLATION_PLAN.md
.context/R3F_SKILL_STACK.md
```

Ringkas:

```txt
ui-ux-pro-max-skill untuk UI/UX saja.
R3F core pakai custom R3F skills.
Backend pakai Codex enterprise skills.
Agy pakai dashboard + E2E skills.
```

## 4. Asset yang harus dikumpulkan

### Properti demo

```txt
1 project properti demo
3 tipe unit
8 foto ruangan asli
1 master floorplan
1 siteplan
1 logo developer/proyek
1 color palette
1 brochure PDF contoh
```

### Visual showroom

```txt
architectural blueprint texture
floor grid texture
building outline reference
neon line reference
luxury dark background
gold/cyan glow palette
room gallery images
unit thumbnails
floorplan image
placeholder building wireframe concept
```

### Data dummy

```txt
nama project
lokasi
deskripsi pendek
deskripsi panjang
3 unit lengkap dengan harga
8 room
10 dummy leads
5 sales/admin users
3 WhatsApp templates
```

## 5. Urutan menjalankan AI agents

```txt
1. Codex membuat repo foundation, schema, API skeleton.
2. Claude membuat WebGL scene prototype memakai R3F skill stack.
3. Antigravity/Agy membuat dashboard shell + Scene Builder Lite UI.
4. Codex menyambungkan API + worker.
5. Claude menyambungkan scene ke API/data.
6. Antigravity/Agy menjalankan E2E dan browser QA.
```

## 6. Prompt pertama

Codex:

```txt
.agents/prompts/CODEX_INITIAL_FOUNDATION_PROMPT.md
```

Claude:

```txt
.agents/prompts/CLAUDE_R3F_SKILL_STACK_PROMPT.md
```

Antigravity/Agy:

```txt
.agents/prompts/AGY_UI_UX_PRO_MAX_PROMPT.md
```

## 7. Review setelah agent selesai

Cek:

```txt
File sesuai scope?
Docs diperbarui?
CURRENT_STATE diperbarui?
CHANGELOG_AI diperbarui?
Test dijalankan?
Tidak ada secret?
Tidak ada schema/API change diam-diam?
Skill yang dipakai sesuai routing?
```

## 8. MVP target

```txt
Admin bisa buat project/unit/room/media.
Admin bisa set scene config dan hotspot.
Public page menampilkan Blueprint Neon showroom.
Hotspot bisa buka gallery/unit panel.
Lead bisa submit request.
Lead event tercatat.
Worker dummy membuat AI lead summary/score.
Dashboard bisa melihat lead.
Docs selalu update.
```
