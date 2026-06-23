# SKILL_ROUTING.md

## Purpose

This file defines when each skill may be used.

Do not let one skill control the whole project.

Skills are helpers. Project context docs, task scope, allowed files, and forbidden files always win.

---

# External Skill: ui-ux-pro-max-skill

Source:

```txt
nextlevelbuilder/ui-ux-pro-max-skill
```

## Primary Owner

```txt
Claude
Antigravity/Agy
```

## Use Only For

```txt
dashboard UI
landing page UI
private digital sales room
Scene Builder Lite admin UI
lead dashboard
CRM interface
form UX
responsive UI polish
typography/color/layout recommendation
R3F overlay panels only
```

## Do Not Use For

```txt
Prisma schema
API contract
worker queue
AI governance
WhatsApp integration
R3F camera math
Three.js scene architecture
shader logic
postprocessing optimization
database migration
RBAC/security logic
tenant isolation
audit logic
data privacy logic
```

## Allowed Directories for ui-ux-pro-max-skill

```txt
src/components/dashboard/**
src/components/ui/**
src/app/dashboard/**
src/app/(marketing)/**
src/components/sales-room/**
src/components/scene-builder/**
src/components/showroom/overlays/**
```

## Directory Rule

For `src/components/ui/**`, this skill may change:

```txt
visual style
layout
spacing
typography
color
responsive behavior
accessibility attributes
```

It must not change:

```txt
domain logic
API contracts
auth logic
RBAC behavior
data mutation behavior
business rules
```

## Forbidden Directories for ui-ux-pro-max-skill

```txt
prisma/**
src/server/**
src/lib/db/**
src/lib/auth/**
src/lib/rbac/**
src/workers/**
src/components/showroom/r3f/**
src/components/scene/webgl/**
```

---

# External Skill: frontend-design

## Primary Owner

```txt
Claude
```

## Secondary Owner

```txt
Antigravity/Agy only for dashboard UI polish
```

## Use For

```txt
distinctive frontend design
public landing UI
premium dashboard UI
private sales room UI
AI concierge panel UI
R3F overlay UI
empty states
CTA sections
responsive component polish
```

## Do Not Use For

```txt
backend
database schema
API contracts
worker queue
AI governance
RBAC
tenant isolation
R3F core logic
camera math
shader logic
```

## Allowed Directories

```txt
src/components/ui/**
src/components/dashboard/**
src/components/sales-room/**
src/components/scene-builder/**
src/components/showroom/overlays/**
src/app/(marketing)/**
src/app/dashboard/**
```

## Forbidden Directories

```txt
prisma/**
src/server/**
src/lib/db/**
src/lib/auth/**
src/lib/rbac/**
src/workers/**
src/components/showroom/r3f/**
src/components/scene/webgl/**
```

---

# External Skill: webapp-testing

## Primary Owner

```txt
Antigravity/Agy
```

## Secondary Owner

```txt
Claude only when testing UI it just changed
```

## Use For

```txt
Playwright browser QA
local web app testing
screenshot inspection
console error inspection
dashboard smoke test
showroom interaction test
mobile viewport QA
form submission QA
visual regression notes
```

## May Edit

Only if the task explicitly allows it:

```txt
tests/e2e/**
playwright.config.*
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
.checklists/**
```

## Should Not Edit By Default

```txt
src/**
prisma/**
src/server/**
src/workers/**
```

## Do Not Use For

```txt
schema design
backend logic implementation
worker queue implementation
AI governance
database migration
RBAC implementation
security policy design
```

## Important Rule

`webapp-testing` may report backend/API failures discovered during browser testing, but it must not patch backend code unless the task explicitly allows backend changes.

---

# R3F / WebGL Skill Stack

## Primary Owner

```txt
Claude
```

## Use For

```txt
R3F canvas
Three.js scene
camera choreography
hotspot 3D placement
shader/glow
bloom/postprocessing
WebGL performance
device fallback
reduced motion fallback
```

## Skills

```txt
r3f-blueprint-showroom-skill
threejs-neon-shader-skill
gsap-camera-choreography-skill
webgl-performance-audit-skill
luxury-overlay-ui-skill
```

## Allowed Directories

```txt
src/components/showroom/r3f/**
src/components/scene/webgl/**
src/components/showroom/overlays/**
src/lib/scene/**
src/stores/scene/**
.context/WEBGL_SCENE_ARCHITECTURE.md
.context/WEBGL_PERFORMANCE_BUDGET.md
.context/R3F_SKILL_STACK.md
```

## Forbidden Directories

```txt
prisma/**
src/server/**
src/lib/db/**
src/lib/auth/**
src/lib/rbac/**
src/workers/**
```

## Note

`luxury-overlay-ui-skill` may work with `ui-ux-pro-max-skill` or `frontend-design`, but only for HTML/UI overlay elements above the canvas.

---

# Backend / Enterprise Skill Stack

## Primary Owner

```txt
Codex
```

## Use For

```txt
database schema
API contracts
workers
tenant isolation
RBAC
audit logs
privacy consent
AI job governance
WhatsApp provider abstraction
approval/versioning
asset pipeline governance
```

## Skills

```txt
enterprise-backend-foundation-skill
prisma-enterprise-schema-skill
schema-api-contract-skill
api-contract-guardian-skill
ai-worker-governance-skill
ai-concierge-guardrail-skill
sales-copilot-skill
rbac-tenant-security-skill
privacy-consent-skill
audit-log-discipline-skill
whatsapp-message-compliance-skill
approval-versioning-skill
asset-pipeline-governance-skill
```

## Allowed Directories

```txt
prisma/**
src/server/**
src/lib/db/**
src/lib/auth/**
src/lib/rbac/**
src/workers/**
src/server/jobs/**
src/server/integrations/**
.context/ENTERPRISE_SCHEMA.md
.context/API_CONTRACT.md
.context/AI_WORKER_FLOW.md
.context/AI_GOVERNANCE.md
.context/ENTERPRISE_SECURITY_BASELINE.md
.context/DATA_PRIVACY_AND_CONSENT.md
.context/RBAC_PERMISSION_MATRIX.md
```

## Forbidden Directories By Default

```txt
src/components/showroom/r3f/**
src/components/scene/webgl/**
src/components/dashboard/**
src/components/ui/**
```

## Important Rule

Backend skills must not change UI files unless the task explicitly includes frontend integration.

---

# Dashboard / QA Skill Stack

## Primary Owner

```txt
Antigravity/Agy
```

## Use For

```txt
dashboard UI
Scene Builder Lite UI
CRM dashboard
browser QA
Playwright E2E
visual QA
accessibility review
private sales room UI
sales intelligence dashboard
```

## Skills

```txt
ui-ux-pro-max-skill
frontend-design if installed
webapp-testing if installed
dashboard-e2e-qa-skill
scene-builder-lite-ui-skill
enterprise-dashboard-layout-skill
sales-intelligence-dashboard-skill
private-sales-room-ui-skill
visual-regression-qa-skill
accessibility-review-skill
playwright-e2e-skill
```

## Allowed Directories

```txt
src/app/dashboard/**
src/components/dashboard/**
src/components/ui/**
src/components/scene-builder/**
src/components/sales-room/**
tests/e2e/**
playwright.config.*
.checklists/**
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
```

## Forbidden Directories

```txt
prisma/**
src/server/**
src/lib/db/**
src/lib/auth/**
src/lib/rbac/**
src/workers/**
src/components/showroom/r3f/**
src/components/scene/webgl/**
```

---

# Skill Priority Rule

If multiple skills conflict:

```txt
Project context docs win.
Architecture docs win.
Security docs win.
Schema/API docs win.
Task scope wins.
Allowed/forbidden files win.
Human instruction wins.
```

Skill cannot override:

```txt
.context/PROJECT_BRIEF.md
.context/ARCHITECTURE.md
.context/SKILL_ROUTING.md
.context/R3F_SKILL_STACK.md
.context/ENTERPRISE_SCHEMA.md
.context/API_CONTRACT.md
.context/AI_GOVERNANCE.md
.context/WEBGL_SCENE_ARCHITECTURE.md
.context/WEBGL_PERFORMANCE_BUDGET.md
.context/ENTERPRISE_SECURITY_BASELINE.md
.context/DATA_PRIVACY_AND_CONSENT.md
.context/RBAC_PERMISSION_MATRIX.md
```

---

# Violation Rule

If an agent wants to use a skill outside its allowed scope:

```txt
Stop.
Explain why the skill is needed.
Ask for explicit human approval.
Record the decision in .context/DECISION_LOG.md.
```

---

# Default Agent Mapping

```txt
Codex
→ backend, schema, API, worker, security, AI governance

Claude
→ R3F, WebGL, camera, shader, frontend design, luxury overlays

Antigravity/Agy
→ dashboard UI, browser QA, Playwright E2E, Scene Builder Lite UI
```
