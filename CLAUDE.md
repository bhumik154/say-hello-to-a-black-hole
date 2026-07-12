# Say Hello to a Black Hole — Mic-Driven Kerr-ish Black Hole Simulation

## What this project is

A real-time, GPU-rendered black hole simulation in Python. Visually it
targets the classic Interstellar/Gargantua look: a near-edge-on view where
the accretion disk's light wraps both above and below the black sphere,
rendered in warm gold/amber/cream tones with wispy, fibrous gas streaks and
a soft bloom glow.

Physically, the black hole's mass is not a static slider — it's the live
output of two competing processes running every frame:

- **Accretion** — microphone input amplitude drives an accretion rate,
  growing and brightening the disk
- **Hawking evaporation** — with no input, the hole loses mass over time
  (dM/dt ∝ -1/M²); a time-acceleration mechanism and two presets let this
  normally-glacial process be shown honestly (see Physics Rules)

The only direct interaction is full 3D free-orbit camera control: click and
drag to swing around the black hole in any direction with the hole fixed as
the pivot point, scroll to zoom. No particle-dropping, no click-to-spawn
features — deliberately cut for scope.

This is a hackathon build. Optimize for a stunning, working demo over
research-grade accuracy. Where physics and time budget conflict, follow the
honesty rules below (say what's simplified) rather than either faking silently
or burning hours on rigor nobody in the audience can verify.

---

## Tech stack

- Python 3.12
- `moderngl` + `moderngl-window` — GPU context, window/input, drives a GLSL
  fragment shader
- `sounddevice` — mic input capture
- `numpy` — CPU-side math, procedural texture generation
- GLSL fragment shader — per-pixel null-geodesic raymarching, disk shading,
  all rendering
- No Taichi, no PyQt/Dear PyGui dashboards, no pyqtgraph. Keep the runtime
  dependency surface small — one render pipeline, one control loop.

---

## Physics honesty rules (non-negotiable, keep these plainly true)

1. **Spin/charge are visually approximated, not solved.** True Kerr-Newman
   geometry is out of scope. Fake the visual signature (photon-sphere shape,
   ring asymmetry) with tuned shader parameters instead of the real metric.
   State this plainly as one line in the HUD.
2. **Terminology: "evaporation," not "collapse."** Collapse means matter
   falling in to form a black hole — the opposite of what's being shown.
3. **Two mass-range presets only, framed honestly:**
   - **Supermassive preset**: do NOT accelerate time to fake real-time
     evaporation. Compute and display the true evaporation timescale on the
     HUD (~10^67+ years, scaled to mass). The honest, absurd number *is* the
     demo moment.
   - **Primordial micro-black-hole preset**: evaporation is naturally fast
     (seconds to minutes) at this mass — no timescale cheating needed. Label
     on-screen that rendering is in "toy units" for visibility (a real
     micro-BH horizon is far smaller than an atom).
4. **Mic calibration stays simple.** Short "stay quiet" countdown at startup
   records an ambient noise floor; one threshold multiplier decides what
   counts as "feeding." No settings UI.
5. **Core raymarched lensing, redshift, and Doppler beaming are real
   physics running every frame** — not a canned animation, not a
   screen-space post-process trick. This is the one piece of rigor that
   isn't optional, because it's the entire visual payoff.

---

## Architecture

```
Python (orchestration layer)
  - window/input, free-orbit camera (drag to orbit, scroll to zoom,
    hole always centered as pivot — no click-to-spawn interaction)
  - mic input (sounddevice → calibrated amplitude)
  - dM/dt integration loop (accretion vs. evaporation, glided not snapped)
  - audio engine: lock-free glide-to-target tone tied to Hawking temperature
  - HUD rendering: minimal monospace instrument-panel overlay
  - ModernGL context: compiles + drives the fragment shader, updates M and
    live uniforms every frame
        ↓
GLSL fragment shader (per-pixel, GPU)
  - raymarches null geodesics through the current mass/geometry each frame
  - samples the accretion disk: curl-noise-advected fibrous turbulence,
    Planckian blackbody color, Doppler beaming, gravitational redshift
  - thin, sharp photon ring at the shadow boundary
  - procedural spiral-galaxy skybox (bulge + log-spiral arms + dust lanes),
    baked once as a texture, not regenerated per frame
  - outputs final pixel color; bloom handled as a second pass (bright-pass
    extract → blur → composite) since this is the one structural addition
    beyond a single-pass shader
```

**Mass update loop (every frame):**
```
mic_amplitude = get_calibrated_mic_level()
target_accretion = accretion_rate(mic_amplitude)
current_accretion = glide(current_accretion, target_accretion, dt)  # no snapping

Mdot_in  = current_accretion
Mdot_out = hawking_rate(M)          # ∝ 1/M²
M += (Mdot_in - Mdot_out) * dt * time_accel_factor

recompute r_s, r_photon, r_isco from updated M
trigger ripple/event-flourish on: feeding-resumes-after-silence, full evaporation
```

**Audio loop (mirrors Chirp's lock-free glide pattern):**
```
target_freq = f(hawking_temperature(M))   # hotter (smaller) hole = higher tone
target_amp  = f(current_accretion)
# per-sample in the audio callback thread, not per-frame:
cur_freq += alpha * (target_freq - cur_freq)
cur_amp  += alpha * (target_amp  - cur_amp)
```

---

## Visual tuning targets (getting to the Interstellar look)

Starting point is a doc-style raymarcher (adaptive step size, accumulated
disk color, distance-to-photon-sphere glow term). Push it toward the
reference image with these specific changes:

- **Camera default**: low inclination above the disk plane (~5–15°), not
  top-down. This is what makes the secondary wrapped disk image visible
  above and below the horizon.
- **Tighter integration near the photon sphere**: reduce step size in the
  1.5–3×Rs band specifically, extend max steps modestly, so rays that wrap
  nearly 180° around actually resolve instead of overshooting.
- **Sharper photon ring**: steepen the falloff exponent on the
  distance-to-photon-sphere glow term (cube it, not square it) for a thin
  crisp line rather than a soft halo.
- **Warm color bias**: push the blackbody mapping toward amber/cream/white,
  dial down blueshift mix strength so the approaching side reads bright and
  white-hot rather than visibly blue.
- **Fibrous, not blobby, turbulence**: ridged/anisotropic noise (invert and
  fold the noise value, stretch sampling coordinates along the flow
  direction) instead of isotropic fbm blobs.
- **One large-scale, slow-drifting asymmetric wisp layer** breaking
  rotational symmetry — a low-frequency noise octave with a much longer
  time constant than the rest of the turbulence.
- **Bloom pass**: bright-pass extract + gaussian blur + additive composite
  on top of the single-pass raymarch output. This is the one place it's
  worth a second render pass.

---

## What's explicitly cut from scope

- Click-to-spawn test particles / spaghettification on approach — replaced
  entirely by free-orbit camera as the sole interaction
- True Kerr-Newman metric solving
- Precise Schwinger/superradiance decay formulas — if spin/charge visuals
  return later, use tuned decay constants, not derived physics, and say so
  in a code comment
- Any dashboard/telemetry UI beyond the minimal HUD (no PyQt/Dear PyGui
  control panels, no strain-plot graphs, no fake SNR meters)
- WASD free-fly camera — orbit + zoom only
- Intentional naked-singularity / "break the clamp" demo mode
- Cinematic auto-orbit idle mode (only if everything else is done early)

---

## File structure

```
say-hello-to-a-black-hole/
├── src/
│   ├── main.py
│   ├── camera.py              # free-orbit only: drag to orbit, scroll to zoom
│   ├── audio.py                # mic capture + calibration + lock-free glide engine
│   ├── physics/
│   │   ├── schwarzschild.py    # horizons, photon sphere, ISCO
│   │   ├── evolution.py        # dM/dt accretion vs. evaporation loop, glide logic
│   │   └── constants.py        # mass presets, evaporation timescale calc
│   ├── render/
│   │   ├── shaders/
│   │   │   ├── blackhole.frag  # raymarch + disk + galaxy skybox sampling
│   │   │   ├── blackhole.vert
│   │   │   ├── bloom_extract.frag
│   │   │   └── bloom_composite.frag
│   │   └── galaxy_texture.py   # bakes the procedural spiral-galaxy skybox once
│   └── ui/
│       └── hud.py              # minimal monospace instrument-panel overlay
├── assets/                     # generated textures cached here (galaxy skybox, etc.)
├── requirements.txt
└── README.md
```

---

## Phased build order

Verify each phase visually before moving to the next. Don't touch the
mic/evaporation loop until static rendering and the disk look are solid —
that's where all the "wow" lives and it needs the most iteration time.

1. **Environment**: moderngl + moderngl-window + sounddevice smoke test.
   GPU context renders a triangle, mic prints live amplitude.
2. **Static lensing + procedural galaxy skybox**: fixed mass, correct
   geodesic bending, spiral-galaxy background baked as a texture.
3. **Accretion disk v1**: curl-noise fibrous turbulence, Planckian color,
   Doppler beaming, gravitational redshift. Static mass. Iterate here
   against the visual tuning targets above until it reads as the reference
   image, low camera angle, warm tones, sharp thin photon ring.
4. **Bloom pass**: bright-pass extract, blur, composite.
5. **Free-orbit camera**: drag to orbit around the fixed hole, scroll zoom.
6. **Mic-driven accretion + Hawking evaporation loop**: mass-only dM/dt,
   glided not snapped. Verify HUD readouts (M, evaporation timescale,
   time-accel factor) are stable.
7. **Audio engine**: lock-free glide tone tied to Hawking temperature, plus
   the event-flourish ripple on feeding-resumes and full-evaporation.
8. **Mass-range presets**: supermassive and primordial-micro, correct HUD
   behavior per the honesty rules.
9. **Polish (only if time remains)**: HUD disclaimer line refinement,
   idle cinematic auto-orbit.

---

## Design direction

Full-bleed render as the entire UI. Minimal monospace HUD in one corner,
physics-instrument-panel styling, no chrome, no sliders on screen. Near-black
(not pure black) background. Warm gold/amber/cream as the dominant palette,
the only genuinely saturated color in frame. The evaporation-timescale
readout is the single best "we understand the physics" moment — make sure
it's legible and let the absurd real number speak for itself in the
supermassive preset.
