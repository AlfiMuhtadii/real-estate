# SKILL_SETUP_JOBS.md

## SKILL-0001 — Local Skill Installation

Owner: Human

Goal:
Install only necessary external skills locally.

Recommended:

```bash
npm install -g uipro-cli
cd /path/to/project
uipro init --ai claude
uipro init --ai antigravity
```

Optional:

```bash
uipro init --ai codex
```

Do not global install at first.

---

## SKILL-0002 — Verify Skill Routing

Owner: Human + Agents

Goal:
Confirm all agents follow `.context/SKILL_ROUTING.md`.

Checklist:

```txt
ui-ux-pro-max-skill not used for backend.
ui-ux-pro-max-skill not used for R3F core.
R3F tasks read R3F_SKILL_STACK.
Codex tasks read backend skills.
Agy tasks read dashboard/QA skills.
```

---

## SKILL-0003 — Custom Skill Refinement

Owner: Claude / Codex / Agy

Goal:
Improve custom `SKILL.md` files based on actual project needs after first implementation.

Rule:
Do not over-optimize skills before code exists.
