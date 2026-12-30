(ns microbe.gen-engine-test
  (:require [cljs.test :refer [deftest is testing]]
            [microbe.ji.ratio :as r]
            [microbe.ji.scale :as s]
            [microbe.gen.combinators :as c]
            [microbe.gen.styles :as styles]))

(deftest euclidean-rhythm-test
  (testing "Bjorklund Euclidean counts match pulses and length"
    (let [e5 (c/euclidean 5 16 0)
          e3 (c/euclidean 3 8 0)]
      (is (= 16 (count e5)))
      (is (= 5 (count (filter true? e5))))
      (is (= 8 (count e3)))
      (is (= 3 (count (filter true? e3)))))))

(deftest all-styles-deterministic-and-tuned-test
  (let [scale (s/generate-scale {:seed-ratio (r/make-ratio 7 4)
                                 :mode :lattice
                                 :scale-size 8
                                 :base-hz 220.0})
        valid-hz-set (set (for [d (:degrees scale)
                                oct [-2 -1 0 1 2 3]]
                            (js/Math.round (* (:hz d) (js/Math.pow 2 oct) 100))))]
    (doseq [style-id [:drone :minimalist :edm :idm]]
      (testing (str "Style " (name style-id) " generates deterministic, scale-tuned events")
        (let [params {:density 0.65 :tension 0.45 :seed 101}
              bar-a (styles/generate-bar scale style-id params 0)
              bar-b (styles/generate-bar scale style-id params 0)
              notes (filter #(= (:kind %) :note) bar-a)]
          (is (= bar-a bar-b))
          (is (pos? (count bar-a)))
          (is (pos? (count notes)))
          ;; Every melodic note Hz matches an exact JI scale degree in some octave
          (doseq [ev notes]
            (let [rounded (js/Math.round (* (:hz ev) 100))]
              (is (contains? valid-hz-set rounded)
                  (str "Note Hz " (:hz ev) " not in JI scale for " style-id)))))))))

(deftest density-and-tension-sensitivity-test
  (let [scale (s/generate-scale {:seed-ratio (r/make-ratio 11 8)
                                 :mode :lattice
                                 :scale-size 9
                                 :base-hz 220.0})
        low-d (mapcat #(styles/generate-bar scale :idm {:density 0.15 :tension 0.4 :seed 7} %) (range 4))
        high-d (mapcat #(styles/generate-bar scale :idm {:density 0.9 :tension 0.4 :seed 7} %) (range 4))
        pure-notes (->> (range 8)
                        (mapcat #(styles/generate-bar scale :drone {:density 0.8 :tension 0.05 :seed 12} %))
                        (filter #(= (:kind %) :note)))
        exotic-notes (->> (range 8)
                          (mapcat #(styles/generate-bar scale :drone {:density 0.8 :tension 0.95 :seed 12} %))
                          (filter #(= (:kind %) :note)))
        avg-th (fn [evs] (/ (reduce + (map :tenney-height evs)) (count evs)))]
    (is (< (count low-d) (count high-d)))
    (is (< (avg-th pure-notes) (avg-th exotic-notes)))))
