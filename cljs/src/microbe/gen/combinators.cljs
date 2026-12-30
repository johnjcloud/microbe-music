(ns microbe.gen.combinators
  "Leipzig-inspired functional music combinators, deterministic PRNG,
   Bjorklund Euclidean rhythms, and exact JI scale pitch resolution.")

;; ---- Deterministic Mulberry32 PRNG ----

(defn mix-seed
  "Deterministically hashes integer seed, bar index, and channel into a 32-bit unsigned seed."
  [seed bar-idx channel]
  (let [s0 (bit-xor (int seed) (js/Math.imul (inc (int bar-idx)) 0x9e3779b1))
        s1 (bit-xor s0 (js/Math.imul (inc (int channel)) 0x85ebca6b))
        s2 (js/Math.imul (bit-xor s1 (unsigned-bit-shift-right s1 16)) 0xc2b2ae35)]
    (unsigned-bit-shift-right (bit-xor s2 (unsigned-bit-shift-right s2 13)) 0)))

(defn make-rng
  "Returns a stateful 0-arg function yielding deterministic floats in [0, 1)."
  [seed]
  (let [state (volatile! (unsigned-bit-shift-right (int seed) 0))]
    (fn []
      (let [t (vswap! state #(unsigned-bit-shift-right (+ % 0x6D2B79F5) 0))
            t1 (js/Math.imul (bit-xor t (unsigned-bit-shift-right t 15)) (bit-or t 1))
            t2 (bit-xor t1 (+ t1 (js/Math.imul (bit-xor t1 (unsigned-bit-shift-right t1 7))
                                               (bit-or t1 61))))
            out (unsigned-bit-shift-right (bit-xor t2 (unsigned-bit-shift-right t2 14)) 0)]
        (/ out 4294967296.0)))))

(defn rng-float [rng lo hi]
  (+ lo (* (rng) (- hi lo))))

(defn rng-int [rng lo hi]
  (let [span (max 1 (- hi lo))]
    (+ lo (js/Math.floor (* (rng) span)))))

(defn rng-chance? [rng prob]
  (< (rng) prob))

(defn rng-pick [rng coll]
  (when (seq coll)
    (nth coll (rng-int rng 0 (count coll)))))

(defn rng-weighted
  "Picks an item from seq of [item weight] pairs using rng."
  [rng weighted-items]
  (let [total (reduce + 0.0 (map second weighted-items))]
    (if (<= total 0.0)
      (ffirst weighted-items)
      (let [target (* (rng) total)]
        (loop [rem-items weighted-items
               acc 0.0]
          (let [[item w] (first rem-items)
                next-acc (+ acc w)]
            (if (or (empty? (rest rem-items)) (>= next-acc target))
              item
              (recur (rest rem-items) next-acc))))))))

;; ---- Bjorklund Euclidean Rhythm Generator ----

(defn euclidean
  "Computes an evenly distributed Euclidean rhythm of `pulses` hits across `steps` slots,
   optionally rotated by `rotation`."
  ([pulses steps] (euclidean pulses steps 0))
  ([pulses steps rotation]
   (let [s (max 1 (int steps))
         p (max 0 (min s (int pulses)))
         base (cond
                (zero? p) (vec (repeat s false))
                (= p s)   (vec (repeat s true))
                :else
                (mapv (fn [i]
                        (< (mod (* i p) s) p))
                      (range s)))
         rot (mod (int rotation) s)]
     (if (zero? rot)
       base
       (vec (concat (subvec base rot) (subvec base 0 rot)))))))

;; ---- Leipzig-style Event Stream Combinators ----

(defn note
  "Creates a canonical pitched event map."
  ([time duration degree]
   (note time duration degree {}))
  ([time duration degree opts]
   (merge {:time (double time)
           :duration (double duration)
           :degree (int degree)
           :octave 0
           :velocity 0.75
           :voice :pluck
           :pan 0.0
           :cutoff 0.6
           :accent false
           :kind :note}
          opts)))

(defn drum
  "Creates a percussive event map."
  ([time duration voice]
   (drum time duration voice {}))
  ([time duration voice opts]
   (merge {:time (double time)
           :duration (double duration)
           :degree nil
           :octave 0
           :velocity 0.8
           :voice voice
           :pan 0.0
           :cutoff 0.65
           :accent false
           :kind :drum}
          opts)))

(defn phrase
  "Builds a sequential melody from durations and scale degrees."
  ([durations degrees] (phrase durations degrees {}))
  ([durations degrees opts]
   (loop [ds durations
          gs degrees
          t 0.0
          acc []]
     (if (or (empty? ds) (empty? gs))
       acc
       (let [d (first ds)
             g (first gs)]
         (recur (rest ds)
                (rest gs)
                (+ t d)
                (if (some? g)
                  (conj acc (note t d g opts))
                  acc)))))))

(defn shift
  "Translates all event times in stream by offset beats."
  [offset stream]
  (mapv #(update % :time + offset) stream))

(defn where
  "Transforms key k across all events in stream using f."
  [k f stream]
  (mapv #(update % k f) stream))

(defn with
  "Merges multiple event streams in parallel, sorted chronologically by :time."
  [& streams]
  (->> streams
       (apply concat)
       (sort-by :time)
       vec))

(defn then
  "Concatenates stream b immediately after stream a finishes."
  [a b]
  (let [end-t (if (empty? a)
                0.0
                (apply max (map #(+ (:time %) (:duration %)) a)))]
    (with a (shift end-t b))))

;; ---- Consonance-Aware Scale Helpers ----

(defn degree-info
  "Resolves any integer degree (including negative or >= scale size) with octave/period wrapping.
   Returns {:degree-index i :period-shift s :hz hz :ratio-str str :cents c :tenney-height th}."
  [scale degree octave-offset]
  (let [degrees (:degrees scale)
        n (count degrees)
        raw-deg (int degree)
        wrap-shift (js/Math.floor (/ raw-deg n))
        idx (mod raw-deg n)
        d (nth degrees idx)
        total-shift (+ (int (or octave-offset 0)) wrap-shift)
        p-float (or (:period-float scale) 2.0)
        hz (* (:hz d) (js/Math.pow p-float total-shift))]
    {:degree-index idx
     :period-shift total-shift
     :hz hz
     :ratio-str (:ratio-str d)
     :cents (:cents d)
     :tenney-height (:tenney-height d)
     :role (:role d)}))

(defn pick-degree-by-tension
  "Selects a scale degree weighted by Tenney consonance vs harmonic tension (0..1)."
  [scale tension rng]
  (let [t (max 0.0 (min 1.0 (double tension)))
        degrees (:degrees scale)
        weighted (mapv (fn [d]
                         (let [c (:consonance d)
                               pure-w (js/Math.pow (+ 0.12 c) 2.6)
                               exotic-w (js/Math.pow (+ 0.15 (- 1.0 c)) 2.1)
                               seed-boost (if (= (:role d) :seed) 1.45 1.0)
                               w (* seed-boost (+ (* (- 1.0 t) pure-w) (* t exotic-w)))]
                           [(:index d) w]))
                       degrees)]
    (rng-weighted rng weighted)))

(defn anchor-degrees
  "Returns the most consonant degree indices (always starting with tonic 0)."
  [scale]
  (let [sorted (->> (:degrees scale)
                    (sort-by :tenney-height)
                    (mapv :index))]
    (vec (distinct (cons 0 (take 3 sorted))))))

(defn active-chord-for-bar
  "Selects a chord from the JI scale's discovered chords for the given bar & tension."
  [scale bar-idx tension]
  (let [chords (:chords scale)
        n (count (:degrees scale))]
    (if (empty? chords)
      {:degrees (vec (distinct [0 (min (dec n) 2) (min (dec n) 4)]))
       :root 0
       :proportion "1:1"}
      (let [c-count (count chords)
            ;; At low tension stay close to top 2-3 purest chords; at high tension roam all chords
            span (max 1 (min c-count (int (js/Math.round (+ 2.0 (* tension (dec c-count)))))))
            chord-idx (mod (quot bar-idx 2) span)]
        (nth chords chord-idx)))))

(defn kick-fundamental-hz
  "Tunes kick drum sub-fundamental cleanly to a sub-octave of the scale's tonic (46–72 Hz)."
  [scale]
  (let [base (:base-hz scale)]
    (loop [f base]
      (cond
        (> f 74.0) (recur (* f 0.5))
        (< f 42.0) (recur (* f 2.0))
        :else f))))

(defn resolve-events
  "Resolves abstract degree events into concrete Hz / ratio metadata ready for Web Audio."
  [scale events]
  (let [kick-hz (kick-fundamental-hz scale)]
    (mapv (fn [ev]
            (if (= (:kind ev) :drum)
              (assoc ev
                     :hz (or (:hz ev)
                             (if (= (:voice ev) :kick) kick-hz (:base-hz scale)))
                     :degree-index (if (some? (:degree ev))
                                     (mod (int (:degree ev)) (count (:degrees scale)))
                                     nil)
                     :ratio-str (if (= (:voice ev) :kick) "1:1" nil))
              (let [info (degree-info scale (:degree ev) (:octave ev))]
                (merge ev info))))
          events)))
