(ns microbe.gen.styles
  "Four ClojureScript generative microtonal music styles:
   - :drone      (Drone / Ambient)
   - :minimalist (Minimalist — phasing arpeggios & additive pulses)
   - :edm        (Microtonal EDM — tuned sub/kick, acid lead, stabs)
   - :idm        (IDM / Polyrhythmic — Euclidean beats, FM glitches, angular melodies)"
  (:require [microbe.gen.combinators :as c]))

(def style-catalog
  [{:id "drone"
    :name "Drone / Ambient"
    :tagline "Slow beating harmonic clusters, resonant swells & crystalline overtones"
    :default-bpm 64
    :beats-per-bar 4}
   {:id "minimalist"
    :name "Minimalist"
    :tagline "Interlocking phasing arpeggios, additive pulses & hypnotic canons"
    :default-bpm 122
    :beats-per-bar 4}
   {:id "edm"
    :name "Microtonal EDM"
    :tagline "Tonic-locked sub-bass & kick, resonant acid leads & syncopated JI stabs"
    :default-bpm 128
    :beats-per-bar 4}
   {:id "idm"
    :name "IDM / Polyrhythmic"
    :tagline "Euclidean beats, micro-ratchets, FM percussion & angular JI melodies"
    :default-bpm 136
    :beats-per-bar 4}])

;; ---- Style 1: Drone / Ambient ----

(defn generate-drone-bar
  [scale {:keys [density tension seed]} bar-idx]
  (let [rng (c/make-rng (c/mix-seed seed bar-idx 11))
        chord (c/active-chord-for-bar scale bar-idx tension)
        anchors (c/anchor-degrees scale)
        ;; Continuous overlapping sub-tonic drone bed
        bed-deg (if (and (= (mod bar-idx 4) 3) (> tension 0.45))
                  (second anchors)
                  0)
        drone-bed [(c/note 0.0 4.75 bed-deg
                           {:octave -1
                            :velocity 0.52
                            :voice :drone
                            :pan 0.0
                            :cutoff (+ 0.28 (* 0.25 tension))})]
        ;; Harmonic pad swell every 2 bars (or every bar when density > 0.65)
        emit-pad? (or (even? bar-idx) (> density 0.65))
        pad-events
        (if emit-pad?
          (let [base-degs (:degrees chord)
                ;; Add a tension-driven upper color note for slow beating
                extra-deg (when (> tension 0.35)
                            (c/pick-degree-by-tension scale tension rng))
                all-degs (vec (distinct (cond-> base-degs
                                          (some? extra-deg) (conj extra-deg))))
                cnt (count all-degs)]
            (mapv (fn [idx deg]
                    (let [pan (if (= cnt 1) 0.0 (- (* 1.3 (/ idx (max 1 (dec cnt)))) 0.65))
                          oct (if (>= idx 2) 1 0)]
                      (c/note (* idx 0.18)
                              (if (even? bar-idx) 6.5 4.2)
                              deg
                              {:octave oct
                               :velocity (c/rng-float rng 0.26 0.38)
                               :voice :pad
                               :pan pan
                               :cutoff (+ 0.32 (* 0.42 tension))})))
                  (range cnt)
                  all-degs))
          [])
        ;; Crystalline overtone chimes scaled by density
        chime-slots [0.5 1.25 2.0 2.75 3.5]
        chime-prob (* 0.72 density)
        bell-events
        (vec
         (keep (fn [t]
                 (when (c/rng-chance? rng chime-prob)
                   (let [deg (c/pick-degree-by-tension scale tension rng)
                         oct (if (c/rng-chance? rng 0.45) 2 1)]
                     (c/note (+ t (c/rng-float rng 0.0 0.12))
                             (c/rng-float rng 1.8 3.6)
                             deg
                             {:octave oct
                              :velocity (c/rng-float rng 0.22 0.44)
                              :voice :bell
                              :pan (c/rng-float rng -0.75 0.75)
                              :cutoff 0.8}))))
               chime-slots))]
    (c/resolve-events scale (c/with drone-bed pad-events bell-events))))

;; ---- Style 2: Minimalist (Reich / Glass / Riley) ----

(defn generate-minimalist-bar
  [scale {:keys [density tension seed]} bar-idx]
  (let [rng (c/make-rng (c/mix-seed seed bar-idx 23))
        phrase-rng (c/make-rng (c/mix-seed seed (quot bar-idx 4) 29))
        chord (c/active-chord-for-bar scale (quot bar-idx 2) tension)
        chord-degs (:degrees chord)
        ;; Build a 5- or 7-note repeating melodic cell that phases across 16th-note bars
        cell-len (if (even? (quot bar-idx 4)) 5 7)
        cell (mapv (fn [i]
                     (if (< i (count chord-degs))
                       (nth chord-degs i)
                       (if (c/rng-chance? phrase-rng (+ 0.25 (* 0.55 tension)))
                         (c/pick-degree-by-tension scale tension phrase-rng)
                         (nth chord-degs (mod i (count chord-degs))))))
                   (range cell-len))
        ;; Step grid: 8 steps at low density, 16 steps at medium/high density
        steps (if (< density 0.35) 8 16)
        step-dur (/ 4.0 steps)
        ;; Voice 1: Primary pulsing mallet arpeggio
        voice1
        (vec
         (keep (fn [s]
                 (let [global-step (+ (* bar-idx steps) s)
                       idx (mod global-step cell-len)
                       deg (nth cell idx)
                       ;; Subtle additive accent on cell downbeat
                       accent? (zero? idx)]
                   (when (or accent? (c/rng-chance? rng (+ 0.45 (* 0.55 density))))
                     (c/note (* s step-dur)
                             (* step-dur (if accent? 1.4 0.95))
                             deg
                             {:octave (if (and (= idx (dec cell-len)) (> tension 0.5)) 1 0)
                              :velocity (if accent? 0.78 0.52)
                              :voice :pluck
                              :pan -0.35
                              :cutoff (+ 0.45 (* 0.35 tension))
                              :accent accent?}))))
               (range steps)))
        ;; Voice 2: Steve Reich phase-shifted interlocking canon (shifts 1 step every 2 bars!)
        phase-offset (mod (quot bar-idx 2) cell-len)
        voice2
        (if (> density 0.22)
          (vec
           (keep (fn [s]
                   (let [global-step (+ (* bar-idx steps) s)
                         idx (mod (+ global-step phase-offset) cell-len)
                         deg (nth cell idx)
                         play? (or (even? s) (> density 0.6))]
                     (when play?
                       (c/note (* s step-dur)
                               (* step-dur 1.15)
                               deg
                               {:octave 1
                                :velocity (if (zero? idx) 0.54 0.36)
                                :voice :glass
                                :pan 0.4
                                :cutoff (+ 0.55 (* 0.3 tension))}))))
                 (range steps)))
          [])
        ;; Voice 3: Additive 3+3+2 pulsing bass pedal
        bass-root (:root chord)
        bass-times (if (< density 0.5) [0.0 2.0] [0.0 1.5 3.0])
        voice3 (mapv (fn [t]
                       (c/note t 1.2 bass-root
                               {:octave -1
                                :velocity 0.58
                                :voice :bass
                                :pan 0.0
                                :cutoff 0.38}))
                     bass-times)]
    (c/resolve-events scale (c/with voice1 voice2 voice3))))

;; ---- Style 3: Microtonal EDM ----

(defn generate-edm-bar
  [scale {:keys [density tension seed]} bar-idx]
  (let [rng (c/make-rng (c/mix-seed seed bar-idx 37))
        riff-rng (c/make-rng (c/mix-seed seed (quot bar-idx 4) 41))
        bar-in-phrase (mod bar-idx 4)
        bar-in-8 (mod bar-idx 8)
        anchors (c/anchor-degrees scale)
        chord (c/active-chord-for-bar scale bar-idx tension)
        ;; Macro filter buildup across 8 bars
        phrase-cutoff (+ 0.32 (* 0.07 bar-in-8) (* 0.25 tension))
        ;; 1. Four-on-the-floor tuned Kick
        kick-times (cond-> [0.0 1.0 2.0 3.0]
                     (and (= bar-in-phrase 3) (> density 0.45)) (conj 3.75))
        kicks (mapv #(c/drum % 0.35 :kick {:velocity (if (= % 3.75) 0.68 0.95)})
                    kick-times)
        ;; 2. Snare / Clap on beats 1 and 3 (+ fill on bar 7)
        snare-times (cond-> [1.0 3.0]
                      (and (= bar-in-8 7) (> density 0.5)) (conj 3.5 3.75))
        snares (mapv #(c/drum % 0.22 :snare {:velocity 0.72 :pan 0.05}) snare-times)
        ;; 3. Hi-hats (offbeats + 16th-note groove scaled by density)
        hats (vec
              (keep (fn [s]
                      (let [t (* s 0.25)
                            offbeat? (= (mod s 4) 2)
                            play? (or offbeat? (c/rng-chance? rng (* 0.65 density)))]
                        (when play?
                          (c/drum t (if offbeat? 0.18 0.07) :hat
                                  {:velocity (if offbeat? 0.52 0.26)
                                   :pan (if (even? s) -0.2 0.2)
                                   :accent offbeat?}))))
                    (range 16)))
        ;; 4. Pumping Sub-Bass strictly locked to tonic / cleanest anchor
        sub-deg (if (< bar-in-phrase 2)
                  0
                  (nth anchors (min (dec (count anchors)) (if (= bar-in-phrase 2) 1 2))))
        sub-steps [0.5 1.5 2.5 3.25 3.5]
        subs (mapv (fn [t]
                     (c/note t (if (= t 3.25) 0.22 0.42) sub-deg
                             {:octave -1
                              :velocity (if (= t 3.25) 0.62 0.84)
                              :voice :sub
                              :pan 0.0
                              :cutoff 0.35}))
                   sub-steps)
        ;; 5. Resonant Acid Lead 16th-note riff (seeded per 4-bar phrase for catchy hook!)
        hook-mask (c/euclidean (max 4 (int (js/Math.round (+ 4 (* 8 density))))) 16 (mod bar-idx 2))
        hook-degs (mapv (fn [_]
                          (if (c/rng-chance? riff-rng (+ 0.3 (* 0.6 tension)))
                            (c/pick-degree-by-tension scale tension riff-rng)
                            (c/rng-pick riff-rng (:degrees chord))))
                        (range 16))
        acid (vec
              (keep (fn [s]
                      (when (nth hook-mask s)
                        (let [deg (nth hook-degs s)
                              acc? (or (= (mod s 4) 0) (c/rng-chance? rng 0.25))]
                          (c/note (* s 0.25)
                                  (if acc? 0.32 0.2)
                                  deg
                                  {:octave (if (and acc? (c/rng-chance? rng 0.3)) 1 0)
                                   :velocity (if acc? 0.66 0.46)
                                   :voice :acid
                                   :pan (if (even? s) -0.18 0.18)
                                   :cutoff (min 0.96 (+ phrase-cutoff (if acc? 0.2 0.0)))
                                   :accent acc?}))))
                    (range 16)))
        ;; 6. Syncopated JI Chord Stabs
        stab-times (if (> density 0.4) [0.75 2.25] [0.75])
        stabs (if (> density 0.25)
                (vec
                 (for [t stab-times
                       deg (take 3 (:degrees chord))]
                   (c/note t 0.28 deg
                           {:octave 0
                            :velocity 0.34
                            :voice :stab
                            :pan (c/rng-float rng -0.45 0.45)
                            :cutoff (min 0.95 (+ 0.45 (* 0.35 tension)))})))
                [])]
    (c/resolve-events scale (c/with kicks snares hats subs acid stabs))))

;; ---- Style 4: IDM / Polyrhythmic ----

(defn generate-idm-bar
  [scale {:keys [density tension seed]} bar-idx]
  (let [rng (c/make-rng (c/mix-seed seed bar-idx 53))
        rot (mod bar-idx 7)
        anchors (c/anchor-degrees scale)
        ;; Interlocking Euclidean percussion layers across 16 steps
        kick-mask  (c/euclidean (if (> density 0.5) 5 3) 16 rot)
        snare-mask (c/euclidean (if (> density 0.6) 4 2) 16 (+ rot 5))
        hat-mask   (c/euclidean (max 5 (int (js/Math.round (+ 5 (* 8 density))))) 16 (+ rot 2))
        perc-mask  (c/euclidean (max 3 (int (js/Math.round (+ 3 (* 6 tension))))) 16 (+ rot 9))
        kicks (vec
               (keep-indexed (fn [s hit?]
                               (when hit?
                                 (c/drum (* s 0.25) 0.28 :kick
                                         {:velocity (if (zero? s) 0.92 (c/rng-float rng 0.58 0.85))})))
                             kick-mask))
        snares (vec
                (keep-indexed (fn [s hit?]
                                (when hit?
                                  (c/drum (* s 0.25) 0.16 :snare
                                          {:velocity (c/rng-float rng 0.48 0.78)
                                           :pan (c/rng-float rng -0.3 0.3)})))
                              snare-mask))
        hats (vec
              (mapcat (fn [s]
                        (if (nth hat-mask s)
                          (let [t (* s 0.25)
                                ;; Occasional 32nd-note IDM glitch ratchet
                                ratchet? (and (> density 0.45) (c/rng-chance? rng (* 0.28 density)))]
                            (if ratchet?
                              [(c/drum t 0.06 :hat {:velocity 0.45 :pan -0.4})
                               (c/drum (+ t 0.125) 0.05 :hat {:velocity 0.32 :pan 0.4})]
                              [(c/drum t 0.08 :hat {:velocity (c/rng-float rng 0.22 0.48)
                                                    :pan (c/rng-float rng -0.55 0.55)})]))
                          []))
                      (range 16)))
        ;; Microtonally tuned FM percussion hits!
        percs (vec
               (keep-indexed (fn [s hit?]
                               (when hit?
                                 (let [deg (c/pick-degree-by-tension scale tension rng)
                                       info (c/degree-info scale deg 1)]
                                   (c/drum (* s 0.25) 0.11 :perc
                                           {:degree deg
                                            :hz (:hz info)
                                            :velocity (c/rng-float rng 0.32 0.62)
                                            :pan (c/rng-float rng -0.7 0.7)}))))
                             perc-mask))
        ;; Angular microtonal melodic fragments (Euclidean 5/16 or 7/16)
        mel-pulses (max 3 (int (js/Math.round (+ 3 (* 6 density)))))
        mel-mask (c/euclidean mel-pulses 16 (+ (* bar-idx 3) 1))
        melody (vec
                (keep-indexed (fn [s hit?]
                                (when hit?
                                  (let [deg (c/pick-degree-by-tension scale tension rng)
                                        oct (if (c/rng-chance? rng (+ 0.2 (* 0.35 tension))) 1 0)
                                        v (if (c/rng-chance? rng 0.5) :fm :pluck)]
                                    (c/note (* s 0.25)
                                            (c/rng-float rng 0.18 0.55)
                                            deg
                                            {:octave oct
                                             :velocity (c/rng-float rng 0.42 0.72)
                                             :voice v
                                             :pan (c/rng-float rng -0.65 0.65)
                                             :cutoff (+ 0.45 (* 0.45 tension))}))))
                              mel-mask))
        ;; Sporadic grounding sub bass hits on Euclidean beats
        sub-hits (vec
                  (keep-indexed (fn [s hit?]
                                  (when (and hit? (or (zero? s) (c/rng-chance? rng 0.45)))
                                    (let [deg (if (zero? s) 0 (c/rng-pick rng anchors))]
                                      (c/note (* s 0.25) 0.65 deg
                                              {:octave -1
                                               :velocity 0.72
                                               :voice :sub
                                               :pan 0.0
                                               :cutoff 0.32}))))
                                kick-mask))]
    (c/resolve-events scale (c/with kicks snares hats percs melody sub-hits))))

;; ---- Dispatcher ----

(defn generate-bar
  "Generates one bar (4 beats) of resolved JI microtonal events for the requested style."
  [scale style-id params bar-idx]
  (let [norm-params {:density (max 0.0 (min 1.0 (double (or (:density params) 0.6))))
                     :tension (max 0.0 (min 1.0 (double (or (:tension params) 0.35))))
                     :seed (int (or (:seed params) 42))}
        idx (max 0 (int (or bar-idx 0)))]
    (case (keyword style-id)
      :drone      (generate-drone-bar scale norm-params idx)
      :minimalist (generate-minimalist-bar scale norm-params idx)
      :edm        (generate-edm-bar scale norm-params idx)
      :idm        (generate-idm-bar scale norm-params idx)
      (generate-drone-bar scale norm-params idx))))
