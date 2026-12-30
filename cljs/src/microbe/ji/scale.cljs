(ns microbe.ji.scale
  "Multi-mode Just Intonation scale derivation engine:
   1. Seeded Harmonic Lattice (default)
   2. Generator Stack with Moment of Symmetry (MOS) detection
   3. Harmonic Series Slice (otonal / utonal)
   Plus automatic consonant JI chord discovery."
  (:require [microbe.ji.ratio :as r]))

(defn- circular-cent-dist [c1 c2 period-cents]
  (let [d (js/Math.abs (- c1 c2))]
    (min d (- period-cents d))))

;; ---- MOS Detection (for Generator Stack) ----

(defn detect-mos-sizes
  "Detects Moment of Symmetry (MOS) scale sizes (<= 2 distinct step sizes) for generator ratio g
   within period (default 2:1) up to max-n notes."
  ([seed-ratio] (detect-mos-sizes seed-ratio r/octave 18))
  ([seed-ratio period max-n]
   (let [p-log (r/ratio->log2 period)
         g-red (r/period-reduce seed-ratio period)
         g-norm (/ (r/ratio->log2 g-red) p-log)]
     (if (or (< g-norm 1e-6) (> g-norm (- 1.0 1e-6)))
       []
       (->> (range 4 (inc max-n))
            (keep
             (fn [n]
               (let [pts (->> (range n)
                              (map #(mod (* % g-norm) 1.0))
                              sort
                              vec)
                     steps (mapv (fn [i]
                                   (let [a (nth pts i)
                                         b (if (= i (dec n))
                                             (+ 1.0 (first pts))
                                             (nth pts (inc i)))]
                                     (- b a)))
                                 (range n))
                     ;; Cluster distinct step sizes within 1e-4 tolerance
                     clusters (reduce
                               (fn [cs s]
                                 (if-let [idx (first (keep-indexed
                                                      (fn [i {:keys [val]}]
                                                        (when (< (js/Math.abs (- val s)) 1e-4) i))
                                                      cs))]
                                   (update-in cs [idx :count] inc)
                                   (conj cs {:val s :count 1})))
                               []
                               steps)
                     sorted-clusters (vec (sort-by :val > clusters))]
                 (when (and (<= (count sorted-clusters) 2)
                            (every? #(> (:val %) 0.005) sorted-clusters))
                   (let [pattern (if (= 1 (count sorted-clusters))
                                   (str (:count (first sorted-clusters)) "E")
                                   (str (:count (first sorted-clusters)) "L "
                                        (:count (second sorted-clusters)) "s"))]
                     {:size n
                      :pattern pattern
                      :step-count (count sorted-clusters)})))))
            vec)))))

;; ---- Mode 1: Seeded Harmonic Lattice ----

(defn- resolve-secondary-anchor [seed-red anchor-ratio period]
  (let [a-red (r/period-reduce anchor-ratio period)
        s-inv (r/period-reduce (r/inv-ratio seed-red) period)]
    (if (or (r/ratio-eq? a-red seed-red)
            (r/ratio-eq? a-red s-inv)
            (r/ratio-eq? a-red r/unison))
      ;; Fallback so the lattice stays genuinely 2-dimensional
      (if (or (r/ratio-eq? seed-red r/major-third)
              (r/ratio-eq? s-inv r/major-third))
        (r/period-reduce (r/make-ratio 7 4) period)
        (r/period-reduce r/major-third period))
      a-red)))

(defn- lattice-origin-label [a b seed-str anchor-str]
  (cond
    (and (zero? a) (zero? b)) "tonic"
    (and (= a 1) (zero? b))   (str "seed (" seed-str ")")
    (and (= a -1) (zero? b))  (str "1/seed")
    (and (zero? a) (= b 1))   (str "anchor (" anchor-str ")")
    (and (zero? a) (= b -1))  (str "1/anchor")
    (zero? b)                 (str "seed^" a)
    (zero? a)                 (str "anchor^" b)
    :else                     (str "s^" a "·a^" b)))

(defn- generate-lattice-degrees
  [{:keys [seed-ratio anchor-ratio scale-size period min-step-cents include-reciprocal]}]
  (let [seed-red (r/period-reduce seed-ratio period)
        anchor-red (resolve-secondary-anchor seed-red (or anchor-ratio r/fifth) period)
        seed-str (r/ratio-str seed-red)
        anchor-str (r/ratio-str anchor-red)
        period-cents (r/ratio->cents period)
        ;; 2D lattice points seed^a * anchor^b
        raw-points (for [a (range -3 4)
                         b (range -3 4)
                         :let [rat (r/period-reduce
                                    (r/mul-ratio (r/pow-ratio seed-red a)
                                                 (r/pow-ratio anchor-red b))
                                    period)
                               th (r/tenney-height rat)
                               dist (+ (js/Math.abs a) (js/Math.abs b))
                               ;; Subtle preference for closer lattice neighbors
                               score (+ th (* 0.22 dist))]
                         :when (<= th 22.0)]
                     {:ratio rat
                      :key (r/ratio-key rat)
                      :cents (r/ratio->cents rat)
                      :tenney th
                      :score score
                      :coords [a b]
                      :origin (lattice-origin-label a b seed-str anchor-str)})
        ;; Deduplicate by exact reduced ratio, keeping lowest score
        by-key (reduce
                (fn [acc pt]
                  (let [k (:key pt)
                        prev (get acc k)]
                    (if (or (nil? prev) (< (:score pt) (:score prev)))
                      (assoc acc k pt)
                      acc)))
                {}
                raw-points)
        ;; Mandatory pinned pitches: unison, seed, and optionally reciprocal of seed
        unison-pt (get by-key (r/ratio-key r/unison))
        seed-pt (get by-key (r/ratio-key seed-red))
        inv-red (r/period-reduce (r/inv-ratio seed-red) period)
        inv-pt (when include-reciprocal (get by-key (r/ratio-key inv-red)))
        mandatory (cond-> [unison-pt]
                    (and seed-pt (not= (:key seed-pt) (:key unison-pt)))
                    (conj seed-pt)
                    (and inv-pt
                         (not= (:key inv-pt) (:key unison-pt))
                         (not= (:key inv-pt) (:key seed-pt))
                         (>= (circular-cent-dist (:cents inv-pt) (:cents seed-pt) period-cents)
                             (* 0.6 min-step-cents)))
                    (conj inv-pt))
        mandatory-keys (set (map :key mandatory))
        pool (->> (vals by-key)
                  (remove #(contains? mandatory-keys (:key %)))
                  (sort-by :score))
        ;; Greedy fill with progressive step-guard relaxation if needed
        selected (loop [chosen (vec mandatory)
                        thresholds [min-step-cents (* 0.55 min-step-cents) (* 0.25 min-step-cents) 0]]
                   (if (or (>= (count chosen) scale-size) (empty? thresholds))
                     (vec (take scale-size chosen))
                     (let [thr (first thresholds)
                           chosen-keys (set (map :key chosen))
                           next-chosen (reduce
                                        (fn [acc cand]
                                          (if (>= (count acc) scale-size)
                                            (reduced acc)
                                            (if (and (not (contains? chosen-keys (:key cand)))
                                                     (every? #(>= (circular-cent-dist (:cents cand) (:cents %) period-cents) thr)
                                                             acc))
                                              (conj acc cand)
                                              acc)))
                                        chosen
                                        pool)]
                       (recur next-chosen (rest thresholds)))))]
    {:degrees selected
     :meta {:effective-anchor (r/ratio-str anchor-red)}}))

;; ---- Mode 2: Generator Stack ----

(defn- generate-generator-degrees
  [{:keys [seed-ratio scale-size down-steps period]}]
  (let [seed-red (r/period-reduce seed-ratio period)
        d (max 0 (min (dec scale-size) (or down-steps (quot (dec scale-size) 4))))
        u (- (dec scale-size) d)
        powers (range (- d) (inc u))
        pts (reduce
             (fn [{:keys [seen items]} k]
               (let [rat (r/period-reduce (r/pow-ratio seed-red k) period)
                     rk (r/ratio-key rat)]
                 (if (contains? seen rk)
                   {:seen seen :items items}
                   {:seen (conj seen rk)
                    :items (conj items
                                 {:ratio rat
                                  :key rk
                                  :cents (r/ratio->cents rat)
                                  :tenney (r/tenney-height rat)
                                  :origin (cond
                                            (zero? k) "tonic (g^0)"
                                            (pos? k)  (str "g^+" k)
                                            :else     (str "g^" k))})})))
             {:seen #{} :items []}
             powers)]
    {:degrees (:items pts)
     :meta {:down-steps d :up-steps u}}))

;; ---- Mode 3: Harmonic Series Slice ----

(defn- generate-harmonic-degrees
  [{:keys [seed-ratio scale-size polarity period]}]
  (let [seed-red (r/period-reduce seed-ratio period)
        p-float (r/ratio->float period)
        p-int (max 2 (js/Math.round p-float))
        p-big (r/->big p-int)
        ;; Scale q by powers of p-int until window [q', p*q') has >= scale-size harmonics
        [p-scaled q-scaled] (loop [p-cur (:num seed-red)
                                   q-cur (:den seed-red)
                                   guard 0]
                              (let [span (r/big-mul (r/->big (dec p-int)) q-cur)]
                                (if (or (>= guard 12)
                                        (r/big-gte? span (r/->big scale-size)))
                                  [p-cur q-cur]
                                  (recur (r/big-mul p-cur p-big)
                                         (r/big-mul q-cur p-big)
                                         (inc guard)))))
        q-num (js/Number q-scaled)
        p-num (js/Number p-scaled)
        window-len (* (dec p-int) q-num)
        ;; Pick scale-size integer harmonics from [q-num, p-int * q-num), always including q-num and p-num
        harmonics (if (<= window-len scale-size)
                    (vec (range q-num (+ q-num window-len)))
                    (let [base-picks (->> (range scale-size)
                                          (map #(js/Math.round (+ q-num (/ (* % window-len) scale-size))))
                                          set)]
                      (if (contains? base-picks p-num)
                        (vec (sort base-picks))
                        ;; Replace closest non-tonic pick with p-num so seed is guaranteed present
                        (let [victim (->> (disj base-picks q-num)
                                          (apply min-key #(js/Math.abs (- % p-num))))]
                          (vec (sort (conj (disj base-picks victim) p-num)))))))
        utonal? (= polarity :utonal)
        degrees (mapv (fn [h]
                        (let [raw (if utonal?
                                    (r/make-ratio q-num h)
                                    (r/make-ratio h q-num))
                              rat (r/period-reduce raw period)]
                          {:ratio rat
                           :key (r/ratio-key rat)
                           :cents (r/ratio->cents rat)
                           :tenney (r/tenney-height rat)
                           :origin (if utonal?
                                     (str "sub " q-num "/" h)
                                     (str "harm " h "/" q-num))}))
                      harmonics)]
    {:degrees degrees
     :meta {:polarity (name (or polarity :otonal))
            :harmonic-root q-num}}))

;; ---- Consonance Classification & Chord Discovery ----

(defn- assign-role [idx ratio seed-red norm-consonance]
  (cond
    (zero? idx)              :tonic
    (r/ratio-eq? ratio seed-red) :seed
    (>= norm-consonance 0.72) :anchor
    (>= norm-consonance 0.45) :consonant
    (>= norm-consonance 0.22) :color
    :else                     :tension))

(defn- combinations [coll k]
  (cond
    (zero? k) [[]]
    (empty? coll) []
    :else
    (concat
     (map #(cons (first coll) %) (combinations (rest coll) (dec k)))
     (combinations (rest coll) k))))

(defn- chord-min-gap-cents [degrees idxs period-cents]
  (let [cs (sort (map #(:cents (nth degrees %)) idxs))
        n (count cs)]
    (apply min
           (for [i (range n)]
             (let [a (nth cs i)
                   b (if (= i (dec n)) (+ period-cents (first cs)) (nth cs (inc i)))]
               (- b a))))))

(defn- score-chord [degrees idxs period-cents]
  (let [pairs (for [i (range (count idxs))
                    j (range (inc i) (count idxs))]
                (r/harmonic-distance (:ratio (nth degrees (nth idxs i)))
                                     (:ratio (nth degrees (nth idxs j)))))
        avg-hd (/ (reduce + pairs) (count pairs))
        min-gap (chord-min-gap-cents degrees idxs period-cents)
        ;; Penalize tight microtonal clusters < 130 cents
        gap-penalty (if (< min-gap 130.0) (* 0.04 (- 130.0 min-gap)) 0.0)]
    (+ avg-hd gap-penalty)))

(defn discover-chords
  "Finds the most acoustically resonant triads and tetrads inside the scale."
  [degrees period-cents]
  (let [n (count degrees)
        idxs (vec (range n))
        build-chord (fn [combo kind]
                      (let [sorted-combo (vec (sort combo))
                            rats (mapv #(:ratio (nth degrees %)) sorted-combo)
                            sc (score-chord degrees sorted-combo period-cents)
                            root-deg (first sorted-combo)
                            prop (r/ratio-proportion-str rats)
                            consonance (max 0.0 (min 1.0 (- 1.0 (/ (- sc 2.0) 11.0))))]
                        {:degrees sorted-combo
                         :root root-deg
                         :kind kind
                         :proportion prop
                         :score sc
                         :consonance consonance
                         :name (str (if (= kind :tetrad) "4-note " "Triad ") prop)}))
        triads (when (>= n 3)
                 (->> (combinations idxs 3)
                      (filter #(>= (chord-min-gap-cents degrees % period-cents) 95.0))
                      (map #(build-chord % :triad))
                      (sort-by :score)))
        tetrads (when (>= n 4)
                  (->> (combinations idxs 4)
                       (filter #(>= (chord-min-gap-cents degrees % period-cents) 95.0))
                       (map #(build-chord % :tetrad))
                       (sort-by :score)))
        ;; Ensure variety of roots (tonic-rooted + non-tonic progressions)
        pick-diverse (fn [candidates limit]
                       (loop [rem-c candidates
                              picked []
                              root-counts {}]
                         (if (or (>= (count picked) limit) (empty? rem-c))
                           picked
                           (let [c (first rem-c)
                                 rc (get root-counts (:root c) 0)]
                             (if (< rc 2)
                               (recur (rest rem-c)
                                      (conj picked c)
                                      (assoc root-counts (:root c) (inc rc)))
                               (recur (rest rem-c) picked root-counts))))))
        top-triads (pick-diverse triads 4)
        top-tetrads (pick-diverse tetrads 2)]
    (->> (concat top-triads top-tetrads)
         (sort-by :score)
         vec)))

;; ---- Pairwise Interval Matrix & Wolf Detector ----

(defn- classify-wolf
  "Flags wolf intervals: intervals close to a pure fifth (702c) or fourth (498c) or
   major third (386c) that are noticeably mistuned (> 16c off and high Tenney height),
   or very high complexity (> 12.5 Tenney height)."
  [cents th]
  (let [near-fifth? (and (<= 655.0 cents 745.0)
                         (> (js/Math.abs (- cents 701.955)) 14.0)
                         (> th 8.0))
        near-fourth? (and (<= 455.0 cents 540.0)
                          (> (js/Math.abs (- cents 498.045)) 14.0)
                          (> th 8.0))
        extreme-th? (> th 13.5)]
    (cond
      near-fifth?  {:wolf? true :wolf-label "Wolf 5th"}
      near-fourth? {:wolf? true :wolf-label "Wolf 4th"}
      extreme-th?  {:wolf? true :wolf-label "High-TH"}
      :else        {:wolf? false :wolf-label nil})))

(defn interval-matrix
  "Computes the N x N pairwise interval matrix between every degree i and j in scale.
   For j >= i, interval is deg[j] / deg[i]; for j < i, wraps across period (deg[j]*period / deg[i])."
  [degrees period]
  (let [n (count degrees)]
    (mapv
     (fn [i]
       (let [di (nth degrees i)
             ri (:ratio di)]
         (mapv
          (fn [j]
            (let [dj (nth degrees j)
                  rj (:ratio dj)
                  raw (if (= i j)
                        r/unison
                        (if (> j i)
                          (r/div-ratio rj ri)
                          (r/div-ratio (r/mul-ratio rj period) ri)))
                  cents (r/ratio->cents raw)
                  th (r/tenney-height raw)
                  cons-score (if (= i j)
                               1.0
                               (max 0.0 (min 1.0 (- 1.0 (/ th 13.5)))))
                  {:keys [wolf? wolf-label]} (if (= i j)
                                               {:wolf? false :wolf-label nil}
                                               (classify-wolf cents th))]
              {:from i
               :to j
               :ratio-str (r/ratio-str raw)
               :cents cents
               :tenney-height th
               :consonance cons-score
               :wolf wolf?
               :wolf-label wolf-label}))
          (range n))))
     (range n))))

;; ---- Main Scale Entrypoint ----

(defn generate-scale
  "Generates an enriched Just Intonation scale from config:
   {:seed-ratio {:num .. :den ..}
    :mode :lattice | :generator | :harmonic
    :scale-size 8
    :base-hz 220.0
    :period {:num 2 :den 1}
    :anchor-ratio {:num 3 :den 2}
    :min-step-cents 35
    :include-reciprocal true
    :down-steps nil
    :polarity :otonal}"
  [config]
  (let [mode (keyword (or (:mode config) :lattice))
        seed-ratio (or (:seed-ratio config) (r/make-ratio 7 4))
        period (or (:period config) r/octave)
        period-cents (r/ratio->cents period)
        base-hz (double (max 40.0 (min 2000.0 (or (:base-hz config) 220.0))))
        scale-size (max 5 (min 16 (int (or (:scale-size config) 8))))
        seed-red (r/period-reduce seed-ratio period)
        norm-cfg (assoc config
                        :mode mode
                        :seed-ratio seed-red
                        :period period
                        :base-hz base-hz
                        :scale-size scale-size
                        :min-step-cents (double (or (:min-step-cents config) 35.0))
                        :include-reciprocal (if (some? (:include-reciprocal config))
                                              (:include-reciprocal config)
                                              true))
        {:keys [degrees meta]}
        (case mode
          :generator (generate-generator-degrees norm-cfg)
          :harmonic  (generate-harmonic-degrees norm-cfg)
          (generate-lattice-degrees norm-cfg))
        sorted-raw (vec (sort-by :cents degrees))
        n (count sorted-raw)
        max-th (max 6.0 (apply max (map :tenney sorted-raw)))
        enriched (mapv
                  (fn [i d]
                    (let [next-c (if (= i (dec n))
                                   period-cents
                                   (:cents (nth sorted-raw (inc i))))
                          step-c (- next-c (:cents d))
                          norm-c (if (zero? i)
                                   1.0
                                   (max 0.05 (min 1.0 (- 1.0 (/ (:tenney d) (+ max-th 1.5))))))
                          rat (:ratio d)]
                      {:index i
                       :num (.toString (:num rat))
                       :den (.toString (:den rat))
                       :ratio rat
                       :ratio-str (r/ratio-str rat)
                       :decimal (r/ratio->float rat)
                       :cents (:cents d)
                       :step-cents step-c
                       :hz (r/ratio->hz rat base-hz)
                       :tenney-height (:tenney d)
                       :consonance norm-c
                       :odd-limit (r/odd-limit rat)
                       :prime-limit (r/prime-limit rat)
                       :monzo (r/monzo rat)
                       :role (assign-role i rat seed-red norm-c)
                       :origin (:origin d)}))
                  (range n)
                  sorted-raw)
        chords (discover-chords enriched period-cents)
        matrix (interval-matrix enriched period)
        wolf-count (count (for [row matrix
                                cell row
                                :when (and (:wolf cell) (< (:from cell) (:to cell)))]
                            cell))
        mos-sizes (detect-mos-sizes seed-red period 16)
        overall-prime-limit (apply max (map :prime-limit enriched))
        avg-tenney (/ (reduce + (map :tenney-height enriched)) n)]
    {:mode mode
     :seed-ratio-str (r/ratio-str seed-red)
     :period-str (r/ratio-str period)
     :period-cents period-cents
     :period-float (r/ratio->float period)
     :base-hz base-hz
     :size n
     :prime-limit overall-prime-limit
     :avg-tenney avg-tenney
     :wolf-count wolf-count
     :degrees enriched
     :chords chords
     :interval-matrix matrix
     :mos-sizes mos-sizes
     :meta meta}))
