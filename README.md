# Say Hello to a Black Hole

A real-time, browser-rendered Schwarzschild black hole simulation built with
Three.js and custom GLSL shaders. Feed it with your microphone and watch the
accretion disk grow; go quiet and real Hawking evaporation slowly boils the
horizon away — mass is a live tug-of-war, not a slider.

## Physics

- Per-pixel gravitational lensing with a thin, sharp photon ring
- Doppler beaming and gravitational redshift across the accretion disk
- Real Hawking mass-loss (`dM/dt = -ħc⁴ / 15360πG²M²`), glided against
  mic-driven accretion — no canned animation, no snapping
- Helical double-strand relativistic jets
- Milky Way band skybox plus a full enclosing night sky of stars and nebulae

## Run it

```bash
python3 src/main.py
```

Zero external dependencies — pure Python standard library serves one
self-contained page; Three.js loads from a CDN. Drag to orbit, scroll to
zoom, and allow microphone access when prompted.
