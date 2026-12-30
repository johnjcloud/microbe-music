(ns microbe.ji-export-test
  (:require [cljs.test :refer [deftest is testing]]
            [clojure.string :as str]
            [microbe.ji.ratio :as r]
            [microbe.ji.scale :as s]
            [microbe.ji.export :as exp]))

(deftest scala-scl-export-test
  (testing "Pythagorean Diatonic exports exact slash ratios ending with 2/1"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 3 2)
                                :mode :generator
                                :scale-size 7
                                :down-steps 1
                                :base-hz 220.0})
          res (exp/export-scale sc :scl {:name "Pythagorean Diatonic"})
          content (:content res)]
      (is (= "pythagorean-diatonic.scl" (:filename res)))
      (is (str/includes? content " 7\n"))
      (is (str/includes? content " 9/8\n"))
      (is (str/includes? content " 81/64\n"))
      (is (str/includes? content " 3/2\n"))
      (is (str/includes? content " 2/1\n"))
      (is (not (str/includes? content " 1/1\n"))))))

(deftest kbm-and-ascl-export-test
  (testing ".kbm contains root MIDI note and base frequency"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 3 2)
                                :mode :generator
                                :scale-size 7
                                :down-steps 1
                                :base-hz 220.0})
          res (exp/export-scale sc :kbm {:name "Pythagorean Diatonic" :root-midi 57})]
      (is (= "pythagorean-diatonic.kbm" (:filename res)))
      (is (str/includes? (:content res) "\n57\n"))
      (is (str/includes? (:content res) "220.000000"))))

  (testing ".ascl includes Ableton @ABL REFERENCE_PITCH and NOTE_NAMES"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 7 4)
                                :mode :lattice
                                :scale-size 8
                                :base-hz 261.63})
          res (exp/export-scale sc :ascl {:name "Septimal Blues" :root-midi 60})]
      (is (= "septimal-blues.ascl" (:filename res)))
      (is (str/includes? (:content res) "! @ABL REFERENCE_PITCH 3 0 261.630000"))
      (is (str/includes? (:content res) "! @ABL NOTE_NAMES \"1:1\""))
      (is (str/includes? (:content res) "\"7:4\"")))))

(deftest anamark-tun-export-test
  (testing ".tun covers all 128 MIDI notes with Exact Tuning section"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 5 4)
                                :mode :lattice
                                :scale-size 7
                                :base-hz 220.0})
          res (exp/export-scale sc :tun {:name "Ptolemy 5-Limit" :root-midi 57})
          content (:content res)]
      (is (= "ptolemy-5-limit.tun" (:filename res)))
      (is (str/includes? content "[Scale Begin]"))
      (is (str/includes? content "[Exact Tuning]"))
      (is (str/includes? content "note 0="))
      (is (str/includes? content "note 57=5700.000000"))
      (is (str/includes? content "note 127="))
      (is (str/includes? content "[Scale End]")))))

(deftest interval-matrix-and-wolf-test
  (testing "N x N interval matrix computes exact pairwise ratios and flags wolves"
    (let [sc (s/generate-scale {:seed-ratio (r/make-ratio 3 2)
                                :mode :generator
                                :scale-size 12
                                :down-steps 5
                                :base-hz 220.0})
          mat (:interval-matrix sc)]
      (is (= 12 (count mat)))
      (is (= 12 (count (first mat))))
      ;; Diagonal is 1:1 unison
      (is (= "1:1" (:ratio-str (get-in mat [0 0]))))
      ;; 12-note Pythagorean stack has a famous Pythagorean wolf fifth!
      (is (pos? (:wolf-count sc))))))
