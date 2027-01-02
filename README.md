# Say Hello to a Black Hole

A black hole in your browser that you feed with your voice. Make noise and it
grows. Go quiet and Hawking radiation slowly boils it away, until it is gone
and a new one forms.

**Live:** https://say-hello-to-a-black-hole.vercel.app

| To | Do this |
|---|---|
| Feed it | Make noise, hold the button, or hold the space bar |
| Look around | Drag, or use the arrow keys |
| Move closer or away | Scroll, pinch, or press + and - |

The microphone is optional. Only its loudness is used, and the site's security
policy stops the page from opening connections to any server, so the sound
stays on your device.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests, including the physics against the reference |
| `npm run test:e2e` | Browser tests. Needs Chrome, and `npm run build` first |
| `npm run test:gpu` | Runs the shaders on the graphics chip and checks their numbers against the reference. Needs Chrome and a build |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run build` | Production build in `dist/` |
| `npm run reference` | Recompute the physics reference. Needs Python and `validation/requirements.txt` |

## What is real and what is not, for now

- **Evaporation is real.** Mass follows `dM/dt = -ħc⁴ / (15360πG²M²)`, solved
  exactly at each step. The starting hole weighs 800,000 kg, which lasts
  43 seconds with no speeding up. The formula is the textbook one, for a hole
  that gives off only light.
- **The picture is still an approximation.** Light bending is a screen effect
  and the disk colours are hand tuned. A real ray tracer is being built to
  replace them. Its physics is already in `src/physics`, tested, and not yet
  drawn.
- **The jets and the feeding rate are artistic.**

## Layout

```
src/physics/   formulas and the light path integrator, no graphics code
src/app/       the life of the hole, time steps, camera distance
src/audio/     microphone, loudness, telling a voice from the room
src/render/    Three.js scene and shaders
src/ui/        intro, controls, readout, help, fallback screens
validation/    independent high-precision reference (Python, mpmath)
tests/         unit tests and browser tests
```
