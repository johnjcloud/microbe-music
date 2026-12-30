# Microbe Music — Design Stylebook (v1.1)
## Aesthetic Direction: *Acoustic Microscopy Lab*

---

## 1. The Model User ("The Acoustic Naturalist")

Who reaches for a Just Intonation microtonal scale engine?

- **Profile:** Experimental composers, electronic producers, sound designers, synth builders, and mathematically curious musicians—the person who appreciates Teenage Engineering, Monome Norns, Criterion Collection typography, Harry Partch's *Genesis of a Music*, William Sethares's *Tuning, Timbre, Spectrum, Scale*, Brian Eno, Steve Reich, and Aphex Twin.
- **Cognitive State:** Working in microtonality is already information-dense (integer ratios, cents, prime limits, Tenney heights, wolf intervals). The user needs **calm, deep-focus clarity**, not visual clamor.
- **Aesthetic Repellers:** Generic dark-blue/purple "AI SaaS" templates (`#080a0f` + electric cyan glow + generic rounded cards). To a serious musician, SaaS neon reads as *prototype*, not *instrument*.
- **Aesthetic Attractors:** Tactile instrumentality, historical & scientific reverence, honest materials, crisp tabular typography, and visuals that *encode real acoustic phenomena* rather than decorate around them.

---

## 2. Theoretical Foundation

| Source | Core Principle | Application to Microbe Music v1.1 |
| :--- | :--- | :--- |
| **Marty Neumeier** (*The Brand Gap*, *Zag*) | *"When everybody zigs, zag."* Own a category of one by marrying left-brain strategy with right-brain craft. | Reject cold blue-slate/neon-cyan audio SaaS. Own **Acoustic Microscopy Lab**: warm mineral obsidian, archival ivory, and biological stain colors. |
| **Don Norman** (*Emotional Design*) | **Visceral** (immediate awe), **Behavioral** (effortless tactile affordance), **Reflective** (identity as an artist/scientist). | Living `p:q` Lissajous organism logo (visceral), precision faders & sample-accurate responsive pads (behavioral), editorial serif historical scale titles (reflective). |
| **Dieter Rams** (*Ten Principles*) | *"Less, but better."* Thorough down to the last detail; honest, unobtrusive hardware restraint. | Engraved `1px` hairline borders, flat anodized panel hierarchy, crisp hardware-style uppercase micro-labels, Braun vermilion reserved strictly for warnings/wolves/stop. |
| **Josef Albers** (*Interaction of Color*) | Color is never seen in isolation; luminance & chroma relative to the ground govern legibility and emotional calm. | Warm mineral-charcoal ground (`#0C0D0B`) eliminates cold blue glare and makes warm ochre (`#E5A93C`) and chlorophyll green (`#38D39F`) glow naturally at comfortable saturation. |
| **Edward Tufte** (*Visual Display of Quantitative Information*) | Maximize the **data-ink ratio**; banish decorative chartjunk; treat interfaces as scientific instruments. | Zero decorative glows or arbitrary color gradients. Every color maps strictly to an acoustic role; add precision 100¢ reticle ticks around the Pitch Ring; enforce `tabular-nums` on every numeric readout. |
| **Ernst Haeckel** (*Kunstformen der Natur*) | Living mathematical symmetry in microscopic organisms (radiolarians, diatoms). | Unifies the double-entendre of **Microbe Music**: microscopic biological geometry meets microtonal harmonic ratios. |

---

## 3. Color Palette & Semantic Tokens

Every color in v1.1 carries a strict acoustic or functional meaning—never arbitrary decoration.

### Surfaces & Ink (Warm Mineral Darkroom)
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--mm-bg` | `#0C0D0B` | Deep microscope obsidian canvas (warm charcoal, zero blue cast) |
| `--mm-surface` | `#141612` | Anodized instrument faceplate panels |
| `--mm-surface-raised` | `#1B1E18` | Interactive buttons, pads, active segmented controls |
| `--mm-surface-inset` | `#0F110D` | Recessed specimen wells (pitch ring, waveform, previews, inputs) |
| `--mm-border` | `#272B23` | Engraved `1px` structural hairline |
| `--mm-border-strong` | `#3A4034` | Hover/focused borders and active detents |
| `--mm-ink` | `#F2ECE0` | Archival paper ivory (primary text & active readouts) |
| `--mm-ink-muted` | `#A29B8D` | Warm specimen parchment (secondary labels) |
| `--mm-ink-dim` | `#6E695E` | Quiet metadata, units, reticle ticks |

### Acoustic Signal Colors (Biological Stain Inspired)
| Token | Hex | Acoustic / UI Meaning |
| :--- | :--- | :--- |
| `--mm-tonic` | `#38D39F` | **Chlorophyll Bioluminescence** — Tonic (`1:1`), pure consonance, Play/Generate transport, live active-note illumination |
| `--mm-seed` | `#E5A93C` | **Specimen Ochre / Brass** — User's active seed ratio (`p:q`), primary focus accent, Tone selector active state |
| `--mm-anchor` | `#5B9BD5` | **Lab Cobalt** — Secondary harmonic anchors (`3:2`, `4:3`, etc.) & consonant intervals |
| `--mm-color` | `#B48EAD` | **Orchid Stain** — High-prime / exotic color degrees |
| `--mm-wolf` | `#E05263` | **Gram-Stain Vermilion** — Wolf intervals, high-Tenney dissonance, Stop button, validation errors |

---

## 4. Typography System

Zero external web-font dependencies (offline-proof, instant render) using a curated three-voice hierarchy:

1. **Editorial Display Serif** (`"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif`)
   - Used for the **Microbe Music** brand wordmark and **active historical scale names** (*Pythagorean Diatonic*, *Ptolemy's Intense Diatonic*, *Archytas Supermajor*). Signals scholarly heritage and artisanal craft.
2. **Precision UI Sans** (`ui-sans-serif, system-ui, -apple-system, sans-serif`)
   - Used for body copy and micro-engraved faceplate labels (`10–11px`, uppercase, `letter-spacing: 0.12em`).
3. **Tabular Monospace** (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` with `font-variant-numeric: tabular-nums`)
   - Used for every ratio (`3:2`, `81:64`), cent value (`701.96¢`), frequency (`220.00 Hz`), Tenney height, BPM, and tuning file preview so numbers never horizontally jitter during interaction.

---

## 5. Living Brand Mark — The `p:q` Lissajous Microbe

- **Concept:** A delicate circular microscope-field emblem containing a **mathematically exact Lissajous curve** for the user's active ratio `p:q`:
  $$x(t) = \sin(p \cdot t + \tfrac{\pi}{4}), \qquad y(t) = \sin(q \cdot t)$$
- **Behavior:**
  - At the default **`3:2` Pythagorean Diatonic**, it forms an iconic 3:2 cellular knot rendered in **Specimen Ochre (`#E5A93C`)** inside a fine **Chlorophyll (`#38D39F`)** membrane reticle with cellular nuclei nodes.
  - When the user enters **`5:4`**, **`7:4`**, **`11:8`**, or **`13:8`**, the logo organically morphs its harmonic knot in real time to reflect the living geometry of their tuning!
  - Static favicon (`src/app/icon.svg`) preserves the canonical `3:2` knot at razor-sharp vector clarity.

---

## 6. Tactile Interaction & Craft Rules

- **Custom Braun/Monome Faders:** Styled flat `3px` recessed tracks with crisp brass/ivory cylindrical thumbs (`14px`) instead of default browser blue sliders.
- **Precision Reticle Pitch Ring:** Outer 100¢ degree ticks (every 30° on a `2:1` octave) + inner hairline reference circles so the Pitch Ring reads like a scientific acoustic dial.
- **Honest Borders Over Blurry Glows:** Replace SaaS `backdrop-blur` + heavy drop shadows with crisp `1px` engraved borders and subtle surface stepping (`#0C0D0B` → `#141612` → `#1B1E18`).
- **Live Synesthesia:** Sounding notes pulse in luminous chlorophyll/ivory across the Pitch Ring, Cent Strip, Playable Pads, Interval Matrix (headers, diagonals, and simultaneous chord intersections), and Ratio Table simultaneously.
