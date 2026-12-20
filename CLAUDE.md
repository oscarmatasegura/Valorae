# CLAUDE.md — VeriCap (Claude Code Pointer)

`AGENTS.md` is the **single source of truth** for this repository. Follow it strictly.

## Quick Boot (Token-Efficient)
1. Read `AGENTS.md`, `.agents/STATE.md`, `.agents/TASKS.md`, and the **top entry** of `.agents/HANDOFF.md`.
2. Check `.agents/ROLES.md` to confirm file ownership before editing alongside Antigravity or other agents.
3. Claim your task in `.agents/TASKS.md` as `IN_PROGRESS (claude)`.

## Before Finishing
1. Run `.\node_modules\.bin\tsc.cmd --noEmit`, `.\node_modules\.bin\eslint.cmd .`, and `.\node_modules\.bin\vitest.cmd run` (PowerShell 5.1, no `&&`).
2. Update `.agents/TASKS.md` (`DONE` / `REVIEW` / `BLOCKED`) and `.agents/STATE.md` (`< 80` lines).
3. Prepend a concise entry (max 6 lines) to `.agents/HANDOFF.md` keeping only the 5 latest entries.
4. Keep Spanish UI, Dark Mode default, strict `null ≠ 0`, and pure `decimal.js` math.
