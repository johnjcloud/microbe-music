# Microbe Music

A Just Intonation (JI) microtonal scale studio and ClojureScript-powered generative music engine built with Next.js, shadow-cljs, and Web Audio.

## Features
- **ClojureScript JI Scale Engine (`cljs/src/microbe/ji/`):** Exact `BigInt` rational arithmetic, Tenney height consonance scoring, automatic consonant chord discovery, and three scale derivation modes (**Generator Stack with MOS detection**, **Seeded Harmonic Lattice**, and **Harmonic Series Slice**).
- **Famous Ratio-Derived Scales:** Defaults to **Pythagorean Diatonic (`3:2`)**, alongside 10 curated historical & microtonal scales (Ptolemy's Intense Diatonic, Septimal Blues, Overtone Spectral, Subharmonic Undertone, Partch Subminor, Archytas Supermajor, Bohlen–Pierce 3:1 Tritave, Tridecimal Neutral, etc.) plus arbitrary `p:q` custom ratios.
- **ClojureScript Generative Engine (`cljs/src/microbe/gen/`):** Leipzig-inspired functional combinators driving four consonance-aware styles (**Drone/Ambient**, **Minimalist**, **Microtonal EDM**, and **IDM/Polyrhythmic**) with live tempo, density, harmonic tension, and deterministic seeds.
- **Scale Explorer & Expanded Timbres:** SVG pitch ring, playable pads + computer keyboard (`A–L`, `Q–Y`), live-illuminated **Pairwise Interval Matrix & Wolf Detector** and **Ratio Table**, plus 7 Tone options (**Sine**, **Triangle**, **Sawtooth**, **Square**, **Plucked String**, **E-Piano**, and **Sethares Scale-Matched Spectral**).
- **DAW & Audio Export:** Spec-compliant **Scala (`.scl`)**, **Keyboard Mapping (`.kbm`)**, **Ableton Live 12 (`.ascl`)**, **AnaMark (`.tun`)**, and faster-than-real-time 16-bit stereo **WAV** audio rendering.

## Development

```bash
npm install
npm run cljs:test     # Run ClojureScript unit tests (cljs.test on Node)
npm run dev           # Local Next.js dev server (webpack)
npm run build         # Full ClojureScript release + static Next.js export -> out/
npm run build:web     # Static Next.js export using committed CLJS bundle (Node only)
npm run preview       # Serve out/ locally on http://localhost:3000
```

See [DEPLOY.md](./DEPLOY.md) for deploying to `microbemusic.coyne.cloud` on GCP + Nginx.
