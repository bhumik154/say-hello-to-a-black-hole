# Say Hello to a Black Hole

A black hole in your browser that you feed with your voice. Make noise and it
grows. Go quiet and Hawking radiation slowly boils it away. You see its last
moments in slow motion, and then how long it lived and what you gave it.

**Live:** https://say-hello-to-a-black-hole.vercel.app

| To | Do this |
|---|---|
| Feed it | Make noise, hold the button, or hold the space bar |
| Look around | Drag, or use the arrow keys |
| Move closer or away | Scroll, pinch, or press + and - |
| Pause, or run time 10 or 60 times faster | Open Explore |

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

## What is real and what is not

**Calculated**

- **The bent light.** For every pixel, the graphics chip follows a ray of light
  backwards through the curved space around a black hole that does not spin.
  The shadow, the thin ring, the far side of the disk arching over the top and
  the distorted stars all come out of that. Nothing is painted on.
- **The bright and dim sides.** Gas coming towards you looks brighter and bluer,
  gas going away dimmer and redder. Gravity and orbital speed are both included.
- **The colours across the disk.** A thin disk's temperature at each distance,
  turned into visible colour with the Planck spectrum and the eye's response.
- **The disk lighting up when fed.** Four times the gas makes it about 1.4 times
  as hot, the law for a steady thin disk.
- **Evaporation.** Mass follows `dM/dt = -ħc⁴ / (15360πG²M²)`, solved exactly at
  each step. The starting hole weighs 800,000 kg, which lasts 43 seconds with no
  speeding up. The formula is the textbook one, for a hole that gives off only
  light. Only the last second and a half is shown slower than it would happen.
- **The summary.** How long it lived by its own clock, and the energy it gave off:
  everything it ever held, times the speed of light squared.

The shaders are checked on the graphics chip itself against an independent
high-precision reference in `validation/`.

**Simplified**

- The disk is flat and has no thickness. The hole does not spin.
- Light is treated as if it crossed the disk instantly.
- Starlight is not brightened by the camera's own place near the hole.

**Artistic**

- How hot the disk looks overall, in gold or white. The real gas would shine in
  gamma rays.
- The flash at the end. A real hole this small would end in a burst of gamma
  rays.
- The jets, the streaks in the gas, the glow, the stars, how fast the disk seems
  to turn, and how much a voice feeds the hole.

## Layout

```
src/physics/   formulas and the light path integrator, no graphics code
src/app/       the life of the hole, the speed of time, camera distance
src/audio/     microphone, loudness, telling a voice from the room
src/render/    Three.js scene and shaders
src/ui/        intro, controls, readout, help, fallback screens
validation/    independent high-precision reference (Python, mpmath)
tests/         unit tests and browser tests
```
