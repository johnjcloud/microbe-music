(ns microbe.api
  "JS-interop ESM exports for the Microbe Music ClojureScript JI & Generative Engine."
  (:require [goog.object :as gobj]
            [microbe.ji.ratio :as r]
            [microbe.ji.scale :as s]
            [microbe.ji.export :as exp]
            [microbe.gen.styles :as styles]))

(def famous-scales
  [{:id "pythagorean-diatonic"
    :name "Pythagorean Diatonic"
    :seed-ratio "3:2"
    :mode "generator"
    :scale-size 7
    :down-steps 1
    :period "2:1"
    :era "Ancient Greece · 3-limit"
    :flavor "Pure stack of 3:2 fifths (1:1, 9:8, 81:64, 4:3, 3:2, 27:16, 243:128)"}
   {:id "pythagorean-pentatonic"
    :name "Pythagorean Pentatonic"
    :seed-ratio "3:2"
    :mode "generator"
    :scale-size 5
    :down-steps 1
    :period "2:1"
    :era "Universal · 3-limit"
    :flavor "Five pure fifths — open, resonant, zero semitones"}
   {:id "pythagorean-chromatic"
    :name "Pythagorean 12-Tone"
    :seed-ratio "3:2"
    :mode "generator"
    :scale-size 12
    :down-steps 5
    :period "2:1"
    :era "Medieval · 3-limit"
    :flavor "Full 12-note circle of pure 3:2 fifths with Pythagorean comma"}
   {:id "ptolemy-intense-diatonic"
    :name "Ptolemy's Intense Diatonic"
    :seed-ratio "5:4"
    :mode "lattice"
    :anchor-ratio "3:2"
    :scale-size 7
    :min-step-cents 35
    :include-reciprocal true
    :period "2:1"
    :era "Renaissance / Zarlino · 5-limit"
    :flavor "Classic 5-limit Just Intonation packed with pure 4:5:6 triads"}
   {:id "septimal-blues"
    :name "Septimal Blues (Harmonic 7th)"
    :seed-ratio "7:4"
    :mode "lattice"
    :anchor-ratio "3:2"
    :scale-size 8
    :min-step-cents 35
    :include-reciprocal true
    :period "2:1"
    :era "Barbershop & Blues · 7-limit"
    :flavor "7-limit septimal tuning with pure 4:5:6:7 harmonic seventh chords"}
   {:id "overtone-spectral"
    :name "Overtone Spectral (8–15)"
    :seed-ratio "11:8"
    :mode "harmonic"
    :polarity "otonal"
    :scale-size 8
    :period "2:1"
    :era "Acoustic / Spectral · 15-limit"
    :flavor "Natural harmonic series (8:9:10:11:12:13:14:15) with alpha 11:8"}
   {:id "subharmonic-utonal"
    :name "Subharmonic Undertone"
    :seed-ratio "11:8"
    :mode "harmonic"
    :polarity "utonal"
    :scale-size 8
    :period "2:1"
    :era "Utonal / Partch · 15-limit"
    :flavor "Inverted mirror of the overtone series — dark, haunting, spectral"}
   {:id "partch-subminor"
    :name "Partch Septimal Subminor"
    :seed-ratio "7:6"
    :mode "lattice"
    :anchor-ratio "3:2"
    :scale-size 8
    :min-step-cents 35
    :include-reciprocal true
    :period "2:1"
    :era "Harry Partch · 7-limit"
    :flavor "Brooding 7:6 subminor intervals paired with pure 3:2 fifths"}
   {:id "archytas-supermajor"
    :name "Archytas Supermajor"
    :seed-ratio "9:7"
    :mode "lattice"
    :anchor-ratio "3:2"
    :scale-size 7
    :min-step-cents 35
    :include-reciprocal true
    :period "2:1"
    :era "Ancient Greece · 7-limit"
    :flavor "Expansive 9:7 wide-third tuning — radiant & luminous"}
   {:id "bohlen-pierce"
    :name "Bohlen-Pierce Just (Tritave)"
    :seed-ratio "7:5"
    :mode "lattice"
    :anchor-ratio "5:3"
    :scale-size 13
    :min-step-cents 35
    :include-reciprocal true
    :period "3:1"
    :era "Modern Microtonal · 3:1 Period"
    :flavor "Iconic octave-free scale dividing the 3:1 tritave (1902¢)"}
   {:id "tridecimal-neutral"
    :name "Tridecimal Neutral (13:8)"
    :seed-ratio "13:8"
    :mode "lattice"
    :anchor-ratio "3:2"
    :scale-size 8
    :min-step-cents 35
    :include-reciprocal true
    :period "2:1"
    :era "Contemporary · 13-limit"
    :flavor "Crystalline 13-limit harmony with exotic neutral sixths"}])

(def ratio-presets
  [{:ratio "3:2"  :name "Pythagorean Fifth"  :flavor "Pure 3-limit — bright, open, ancient"}
   {:ratio "5:4"  :name "Ptolemaic Third"    :flavor "Classic 5-limit — warm major/minor triads"}
   {:ratio "7:4"  :name "Harmonic Seventh"   :flavor "7-limit septimal — bluesy, barbershop, alien"}
   {:ratio "11:8" :name "Undecimal Neutral"  :flavor "11-limit — floating half-sharp / spectral folk"}
   {:ratio "13:8" :name "Tridecimal Sixth"   :flavor "13-limit — crystalline, exotic neutral sixth"}
   {:ratio "7:6"  :name "Septimal Subminor"  :flavor "7-limit dark — moody, brooding subminor color"}
   {:ratio "9:7"  :name "Supermajor Third"   :flavor "7-limit wide — radiant, expansive intervals"}
   {:ratio "15:8" :name "Just Major Seventh" :flavor "5-limit luminous — shimmering leading tone"}])

(defn- ->camel [k]
  (let [s (name k)]
    (.replace s #"-([a-z])" (fn [_ ch] (.toUpperCase ch)))))

(defn- clj->camel-js
  "Recursively converts Clojure data to plain JS objects with camelCase keys."
  [x]
  (cond
    (nil? x) nil
    (keyword? x) (name x)
    (map? x)
    (let [obj #js {}]
      (doseq [[k v] x]
        (let [jk (if (or (keyword? k) (string? k)) (->camel k) (str k))]
          (aset obj jk (clj->camel-js v))))
      obj)
    (sequential? x)
    (let [arr #js []]
      (doseq [item x]
        (.push arr (clj->camel-js item)))
      arr)
    :else x))

(defn parse-ratio
  "JS export: parses '7:4' or '11/8' -> {ok, ratioStr, num, den, cents, tenneyHeight, primeLimit, error}."
  [input]
  (let [res (r/parse-ratio input)]
    (if (:ok res)
      (let [rat (:ratio res)]
        (clj->camel-js
         {:ok true
          :ratio-str (r/ratio-str rat)
          :num (.toString (:num rat))
          :den (.toString (:den rat))
          :decimal (r/ratio->float rat)
          :cents (r/ratio->cents rat)
          :tenney-height (r/tenney-height rat)
          :odd-limit (r/odd-limit rat)
          :prime-limit (r/prime-limit rat)}))
      (clj->camel-js res))))

(defn detect-mos-sizes
  "JS export: returns MOS scale size hints for (ratioStr, periodStr?)."
  ([ratio-str] (detect-mos-sizes ratio-str "2:1"))
  ([ratio-str period-str]
   (let [p-res (r/parse-ratio (or period-str "2:1"))
         r-res (r/parse-ratio ratio-str)]
     (if (and (:ok r-res) (:ok p-res))
       (clj->camel-js (s/detect-mos-sizes (:ratio r-res) (:ratio p-res) 16))
       #js []))))

(defn- js-get
  "Closure-Compiler-safe JS object property lookup (immune to :advanced renaming)."
  [obj k default-val]
  (if (some? obj)
    (let [v (gobj/get obj k)]
      (if (some? v) v default-val))
    default-val))

(defn- js->scale-config [cfg]
  (let [seed-str (js-get cfg "seedRatio" "3:2")
        period-str (js-get cfg "period" "2:1")
        anchor-str (js-get cfg "anchorRatio" "3:2")
        seed-res (r/parse-ratio seed-str)
        period-res (r/parse-ratio period-str)
        anchor-res (r/parse-ratio anchor-str)
        raw-down (js-get cfg "downSteps" nil)]
    {:seed-ratio (if (:ok seed-res) (:ratio seed-res) (r/make-ratio 3 2))
     :period (if (:ok period-res) (:ratio period-res) r/octave)
     :anchor-ratio (if (:ok anchor-res) (:ratio anchor-res) r/fifth)
     :mode (keyword (js-get cfg "mode" "generator"))
     :scale-size (js-get cfg "scaleSize" 7)
     :base-hz (js-get cfg "baseHz" 220.0)
     :min-step-cents (js-get cfg "minStepCents" 35.0)
     :include-reciprocal (boolean (js-get cfg "includeReciprocal" true))
     :down-steps (when (some? raw-down) (int raw-down))
     :polarity (keyword (js-get cfg "polarity" "otonal"))}))

(defn generate-scale
  "JS export: generates a full JI scale object from a JS ScaleConfig."
  [config-js]
  (let [cfg (js->scale-config config-js)
        scale (s/generate-scale cfg)
        ;; Strip BigInt :ratio objects before JS serialization
        clean-degrees (mapv #(dissoc % :ratio) (:degrees scale))]
    (clj->camel-js (assoc scale :degrees clean-degrees))))

(defn- js->internal-scale
  "Reconstructs the minimal Clojure scale map needed by generate-bar / export-scale from a JS JIScale."
  [scale-js]
  {:mode (keyword (js-get scale-js "mode" "generator"))
   :seed-ratio-str (js-get scale-js "seedRatioStr" "3:2")
   :period-str (js-get scale-js "periodStr" "2:1")
   :prime-limit (int (js-get scale-js "primeLimit" 3))
   :base-hz (double (js-get scale-js "baseHz" 220.0))
   :period-float (double (js-get scale-js "periodFloat" 2.0))
   :degrees (mapv (fn [d]
                    {:index (int (js-get d "index" 0))
                     :ratio-str (js-get d "ratioStr" "1:1")
                     :cents (double (js-get d "cents" 0.0))
                     :hz (double (js-get d "hz" 220.0))
                     :tenney-height (double (js-get d "tenneyHeight" 0.0))
                     :consonance (double (js-get d "consonance" 1.0))
                     :role (keyword (js-get d "role" "tonic"))})
                  (array-seq (js-get scale-js "degrees" #js [])))
   :chords (mapv (fn [ch]
                   {:degrees (vec (array-seq (js-get ch "degrees" #js [])))
                    :root (int (js-get ch "root" 0))
                    :proportion (js-get ch "proportion" "1:1")})
                 (array-seq (js-get scale-js "chords" #js [])))})

(defn export-scale
  "JS export: exports scale to 'scl', 'kbm', 'ascl', or 'tun' with opts {name, rootMidi}."
  [scale-js format-id opts-js]
  (let [scale (js->internal-scale scale-js)
        opts {:name (js-get opts-js "name" nil)
              :root-midi (js-get opts-js "rootMidi" 60)}]
    (clj->camel-js (exp/export-scale scale format-id opts))))

(defn generate-bar
  "JS export: generates one bar of music events for (scaleJs, styleId, paramsJs, barIndex)."
  [scale-js style-id params-js bar-index]
  (let [scale (js->internal-scale scale-js)
        params {:density (js-get params-js "density" 0.6)
                :tension (js-get params-js "tension" 0.35)
                :seed (js-get params-js "seed" 42)}
        events (styles/generate-bar scale style-id params bar-index)]
    (clj->camel-js events)))

(defn list-styles
  "JS export: returns metadata for all generative music styles."
  []
  (clj->camel-js styles/style-catalog))

(defn list-ratio-presets
  "JS export: returns curated Just Intonation seed ratio presets."
  []
  (clj->camel-js ratio-presets))

(defn list-famous-scales
  "JS export: returns named historical & microtonal ratio-derived scales."
  []
  (clj->camel-js famous-scales))
