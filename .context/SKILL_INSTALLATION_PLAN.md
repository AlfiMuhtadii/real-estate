# SKILL_INSTALLATION_PLAN.md

## Rule

Do not install all skills globally.

Prefer local project install or project-contained custom skills.

## External Skills

### ui-ux-pro-max-skill

Recommended use:

```txt
Claude: yes, for UI/UX only
Antigravity/Agy: yes, for dashboard/UI/QA
Codex: optional, only for UI tasks
```

Safe install approach:

```bash
npm install -g uipro-cli
cd /path/to/project
uipro init --ai claude
uipro init --ai antigravity
```

Optional for Codex UI tasks:

```bash
uipro init --ai codex
```

Avoid initially:

```bash
uipro init --ai claude --global
```

Reason:

```txt
Global install can make UI/UX skill influence unrelated backend/R3F tasks.
```

## Anthropic Official Skills Worth Considering

Recommended if available in your environment:

```txt
frontend-design
webapp-testing
web-artifacts-builder
mcp-builder
document/PDF/DOCX/XLSX skills
```

Use cases:

```txt
frontend-design: distinctive production-grade UI
webapp-testing: Playwright/browser QA
web-artifacts-builder: prototype complex React/Tailwind/shadcn UI
mcp-builder: external API/MCP integration later
document skills: brochure/proposal/report/export
```

## Custom Project Skills

Custom skills are included in this package under:

```txt
.skills/
```

These are project-specific and should be treated as the primary skill source for this product.
