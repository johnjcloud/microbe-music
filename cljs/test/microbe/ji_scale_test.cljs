(ns microbe.ji-scale-test
  (:require [cljs.test :refer [deftest is testing]]
            [goog.object :as gobj]
            [microbe.api :as api]
            [microbe.ji.ratio :as r]
            [microbe.ji.scale :as s]))

(deftest seeded-lattice-mode-test
  (testing "5:4 seeded lattice produces classic 5-limit JI scale with pure 4:5:6 triad"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 5 4)
                                :anchor-ratio (r/make-ratio 3 2)
                                :mode :lattice
                                :scale-size 7
                                :base-hz 220.0})
          ratios (set (map :ratio-str (:degrees sc)))]
      (is (= 7 (count (:degrees sc))))
      (is (contains? ratios "1:1"))
      (is (contains? ratios "5:4"))
      (is (contains? ratios "3:2"))
      ;; Ascending cents order
      (is (apply < (map :cents (:degrees sc))))
      ;; Discovers a pure 4:5:6 triad
      (is (some #(= "4:5:6" (:proportion %)) (:chords sc)))))

  (testing "7:4 seeded lattice always includes 1:1 and 7:4 and finds septimal chords"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 7 4)
                                :mode :lattice
                                :scale-size 8
                                :base-hz 220.0})
          ratios (set (map :ratio-str (:degrees sc)))]
      (is (= 8 (count (:degrees sc))))
      (is (contains? ratios "1:1"))
      (is (contains? ratios "7:4"))
      (is (seq (:chords sc))))))

(deftest generator-stack-and-mos-test
  (testing "3:2 generator stack with 7 notes and 1 down-step matches Pythagorean diatonic"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 3 2)
                                :mode :generator
                                :scale-size 7
                                :down-steps 1
                                :base-hz 220.0})
          ratios (mapv :ratio-str (:degrees sc))]
      (is (= ["1:1" "9:8" "81:64" "4:3" "3:2" "27:16" "243:128"] ratios))))

  (testing "MOS detection finds 5, 7, 12 for 3:2"
    (let [mos (set (map :size (s/detect-mos-sizes (r/make-ratio 3 2) r/octave 16)))]
      (is (contains? mos 5))
      (is (contains? mos 7))
      (is (contains? mos 12)))))

(deftest harmonic-series-mode-test
  (testing "11:8 otonal harmonic slice yields harmonics 8..15 over 8"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 11 8)
                                :mode :harmonic
                                :polarity :otonal
                                :scale-size 8
                                :base-hz 220.0})
          ratios (mapv :ratio-str (:degrees sc))]
      (is (= ["1:1" "9:8" "5:4" "11:8" "3:2" "13:8" "7:4" "15:8"] ratios))))

  (testing "utonal polarity produces valid ascending subharmonic ratios"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 11 8)
                                :mode :harmonic
                                :polarity :utonal
                                :scale-size 8
                                :base-hz 220.0})]
      (is (= 8 (count (:degrees sc))))
      (is (apply < (map :cents (:degrees sc)))))))

(deftest famous-scales-catalog-test
  (testing "Pythagorean Diatonic (3:2) is the default first famous scale and all presets build cleanly"
    (let [first-scale (first api/famous-scales)]
      (is (= "pythagorean-diatonic" (:id first-scale)))
      (is (= "Pythagorean Diatonic" (:name first-scale)))
      (is (= "3:2" (:seed-ratio first-scale)))
      (is (= "generator" (:mode first-scale)))
      (is (= 7 (:scale-size first-scale))))
    (doseq [preset api/famous-scales]
      (let [js-cfg (clj->js {:seedRatio (:seed-ratio preset)
                             :mode (:mode preset)
                             :scaleSize (:scale-size preset)
                             :period (:period preset)
                             :anchorRatio (:anchor-ratio preset)
                             :minStepCents (:min-step-cents preset)
                             :includeReciprocal (:include-reciprocal preset)
                             :downSteps (:down-steps preset)
                             :polarity (:polarity preset)
                             :baseHz 220})
            built (api/generate-scale js-cfg)]
        (is (= (:scale-size preset) (gobj/get built "size"))
            (str "Famous scale " (:name preset) " should build requested size"))))))
