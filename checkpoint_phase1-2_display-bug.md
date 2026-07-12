# Session Checkpoint — Say Hello to a Black Hole

**Checkpoint date:** end of session covering Phase 1 → Phase 2 (in progress)

---

## Status summary

| Phase | Status | Notes |
|---|---|---|
| 1 — Environment smoke test | ✅ Functionally done | Triangle render + mic amplitude both confirmed working. Render/display routing bug present but not yet understood at the time. |
| 2 — Static lensing + galaxy skybox | 🔶 In progress | Shader logic implemented (real per-pixel geodesic raymarch, no disk/photon ring/glow — correctly scoped). Blocked on the same display bug, now actively being fixed. |
| 3–9 | Not started | |

---

## The display/GPU-routing bug — full history

**Symptom progression:**
1. **Phase 1:** Triangle rendered, but flickered and appeared to be split
   across the wrong physical display.
2. Diagnosed (in conversation with Claude, not yet Claude Code) as a
   hybrid-GPU laptop wiring issue: the external monitor port is wired
   directly to the RTX 5070 Ti (discrete), while the laptop's own screen
   and Windows desktop compositor run on integrated graphics.
3. Tried: setting the venv's `python.exe` to "High performance" (discrete
   GPU) in Windows Graphics settings. Result: triangle became visible on
   external display (stable-ish), but **nothing appeared on the laptop's
   own screen at all** — a regression from "flickering" to "absent."
4. **Phase 1 was still called functionally done** at this point because
   the external display confirmed the render pipeline itself works, and
   at the time the plan was demo-on-external-monitor. That plan has since
   changed (see below).
5. **Phase 2:** Same bug resurfaced — nothing on laptop screen, rapidly
   flashing render on external display. This time the issue was actually
   reported to Claude Code (it had never been told before this point).

**Root cause identified by Claude Code (Phase 2 investigation):**
The app was constructing a `pyglet.window.Window` and a
`moderngl.create_context()` **independently** rather than as a properly
bound window/context pair. On a hybrid-GPU machine this can leave the
render surface detached from the window's actual presentation surface,
with unstable/undefined swap behavior — consistent with both symptoms
(blank on one display, flashing on the other).

**Fix applied (not yet verified on laptop screen):**
Switched to explicit `pyglet.gl.Config` (3.3 core-ish, depth 24, double
buffer, forward compatible) passed into the window constructor alongside
`vsync=True`, then created the ModernGL context via
`moderngl.create_context(require=330, standalone=False)` so it binds to
that window's own surface rather than a detached standalone context.
Window explicitly positioned at `(100, 100)`, `fullscreen=False`.

**Status at end of session:** Fix is written and the process launches
without errors, but **not yet visually confirmed on the laptop's own
screen**. Claude Code explicitly flagged it cannot verify this itself —
this is the first thing to check next session.

---

## Why this matters going forward

- **This project has no live demo — it's a recorded-video submission.**
  Confirmed mid-session. This raises the priority of the display fix: it's
  no longer "nice to have," since the final video will presumably be
  captured on whichever display is actually working reliably.
- **Laptop-only work starts soon** (no external monitor available). Every
  phase from here needs to be visually verifiable on the laptop's own
  screen, or iteration on Phase 3 (the most visually important phase) will
  be effectively blind.
- The Phase 1 "success" declaration in retrospect was premature — it was
  based on the render existing *somewhere*, not on the render being
  correctly targeted. Worth remembering as a pattern: Claude Code cannot
  see your screen, so "process ran without errors" and "editor diagnostics
  clean" are necessary but not sufficient signals for anything visual.
  Explicit visual confirmation from you is required before a phase is
  actually marked done.

---

## Immediate next steps (start of next session)

1. **Run Phase 2 on laptop screen alone** (external monitor unplugged if
   possible, to force the real test) and confirm:
   - Does the render now appear on the laptop's own display?
   - Is it stable (no flashing) on whichever display it appears on?
2. If still broken: Claude Code's own next proposed step was forcing the
   window onto the primary display surface explicitly via the Windows-side
   window handling path — worth trying if the current fix doesn't fully
   resolve it.
3. Once display is confirmed stable and correct: verify Phase 2's actual
   content — real geodesic bending visible, galaxy skybox baked and
   showing behind the hole, event horizon shadow present, **no disk/photon
   ring/glow** (that's Phase 3, stay disciplined about the boundary).
4. Only after Phase 2 is visually confirmed correct → move to Phase 3
   (accretion disk), which is where the bulk of remaining visual-quality
   iteration time should go per CLAUDE.md.

---

## Process note for next session

Claude Code cannot see the display bug (or any visual output) unless it's
explicitly described — it has no visibility into what renders on screen,
only into whether code runs without exceptions. Two display-bug episodes
this session (Phase 1 and Phase 2) both went unreported to Claude Code
until directly told, and Claude Code's own status reports both times
declared success based purely on clean process execution. Going forward:
report visual symptoms explicitly and immediately rather than letting
Claude Code's "no errors" status stand in for "looks right" — the two are
unrelated for anything shader/display-related.
