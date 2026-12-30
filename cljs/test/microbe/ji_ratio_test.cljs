(ns microbe.ji-ratio-test
  (:require [cljs.test :refer [deftest is testing]]
            [microbe.ji.ratio :as r]))

(deftest exact-rational-reduction-test
  (testing "make-ratio reduces via GCD"
    (is (= "3:2" (r/ratio-str (r/make-ratio 6 4))))
    (is (= "5:4" (r/ratio-str (r/make-ratio 15 12))))
    (is (= "1:1" (r/ratio-str (r/make-ratio 100 100)))))

  (testing "multiplication, division, inversion, and powers"
    (let [fifth (r/make-ratio 3 2)
          third (r/make-ratio 5 4)]
      (is (= "15:8" (r/ratio-str (r/mul-ratio fifth third))))
      (is (= "6:5" (r/ratio-str (r/div-ratio fifth third))))
      (is (= "2:3" (r/ratio-str (r/inv-ratio fifth))))
      (is (= "9:4" (r/ratio-str (r/pow-ratio fifth 2))))
      (is (= "4:9" (r/ratio-str (r/pow-ratio fifth -2))))))

  (testing "high BigInt powers do not overflow float conversions"
    (let [big-p (r/period-reduce (r/pow-ratio (r/make-ratio 11 8) 20))
          cents (r/ratio->cents big-p)
          th (r/tenney-height big-p)]
      (is (js/Number.isFinite cents))
      (is (<= 0.0 cents 1200.0))
      (is (js/Number.isFinite th))
      (is (> th 50.0)))))

(deftest period-reduction-test
  (testing "octave 2:1 reduction"
    (is (= "9:8" (r/ratio-str (r/period-reduce (r/make-ratio 9 4)))))
    (is (= "4:3" (r/ratio-str (r/period-reduce (r/make-ratio 2 3)))))
    (is (= "1:1" (r/ratio-str (r/period-reduce (r/make-ratio 8 1))))))

  (testing "tritave 3:1 reduction"
    (let [reduced (r/period-reduce (r/make-ratio 7 2) r/tritave)]
      (is (= "7:6" (r/ratio-str reduced))))))

(deftest parse-ratio-test
  (testing "valid strings"
    (let [r1 (r/parse-ratio "7:4")
          r2 (r/parse-ratio " 22 / 16 ")]
      (is (:ok r1))
      (is (= "7:4" (r/ratio-str (:ratio r1))))
      (is (:ok r2))
      (is (= "11:8" (r/ratio-str (:ratio r2))))))

  (testing "invalid strings"
    (is (false? (:ok (r/parse-ratio "0:4"))))
    (is (false? (:ok (r/parse-ratio "7:0"))))
    (is (false? (:ok (r/parse-ratio "abc"))))
    (is (false? (:ok (r/parse-ratio "7"))))))

(deftest psychoacoustic-metrics-test
  (testing "Tenney height, prime limit, odd limit, and proportion strings"
    (is (< (r/tenney-height (r/make-ratio 3 2))
           (r/tenney-height (r/make-ratio 7 4))))
    (is (= 7 (r/prime-limit (r/make-ratio 7 4))))
    (is (= 7 (r/odd-limit (r/make-ratio 7 4))))
    (is (= "4:5:6"
           (r/ratio-proportion-str [(r/make-ratio 1 1)
                                    (r/make-ratio 5 4)
                                    (r/make-ratio 3 2)])))))
