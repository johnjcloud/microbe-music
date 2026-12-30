(ns microbe.ji.ratio
  "Exact BigInt rational arithmetic and acoustic consonance metrics for Just Intonation."
  (:require [clojure.string :as str]))

;; ---- BigInt primitives (ES2020) ----

(defn ->big [x]
  (js/BigInt x))

(def b0 (->big 0))
(def b1 (->big 1))
(def b2 (->big 2))
(def b3 (->big 3))

(defn big-add [a b] (js* "(~{} + ~{})" a b))
(defn big-sub [a b] (js* "(~{} - ~{})" a b))
(defn big-mul [a b] (js* "(~{} * ~{})" a b))
(defn big-div [a b] (js* "(~{} / ~{})" a b))
(defn big-mod [a b] (js* "(~{} % ~{})" a b))
(defn big-neg [a] (js* "(-~{})" a))
(defn big-eq? [a b] (js* "(~{} === ~{})" a b))
(defn big-lt? [a b] (js* "(~{} < ~{})" a b))
(defn big-lte? [a b] (js* "(~{} <= ~{})" a b))
(defn big-gt? [a b] (js* "(~{} > ~{})" a b))
(defn big-gte? [a b] (js* "(~{} >= ~{})" a b))

(defn big-abs [a]
  (if (big-lt? a b0) (big-neg a) a))

(defn big-gcd [a b]
  (loop [x (big-abs a)
         y (big-abs b)]
    (if (big-eq? y b0)
      x
      (recur y (big-mod x y)))))

(defn big-lcm [a b]
  (if (or (big-eq? a b0) (big-eq? b b0))
    b0
    (big-mul (big-div (big-abs a) (big-gcd a b)) (big-abs b))))

(defn big-pow [base exp]
  (loop [b base
         e exp
         acc b1]
    (cond
      (<= e 0) acc
      (odd? e) (recur (big-mul b b) (quot e 2) (big-mul acc b))
      :else    (recur (big-mul b b) (quot e 2) acc))))

(defn big->approx-log2
  "Computes log2(n) accurately for arbitrary-precision positive BigInt n without float overflow."
  [n]
  (let [s (.toString n 2)
        len (.-length s)
        take-bits (min 52 len)
        top (js/parseInt (.slice s 0 take-bits) 2)
        shift (- len take-bits)]
    (+ (js/Math.log2 top) shift)))

;; ---- Rational constructors & operations ----

(defn make-ratio
  "Constructs a canonical reduced positive rational {:num BigInt :den BigInt}."
  [num den]
  (let [n (->big num)
        d (->big den)]
    (when (or (big-lte? n b0) (big-lte? d b0))
      (throw (ex-info "Ratio numerator and denominator must be positive integers"
                      {:num num :den den})))
    (let [g (big-gcd n d)]
      {:num (big-div n g)
       :den (big-div d g)})))

(def unison (make-ratio 1 1))
(def octave (make-ratio 2 1))
(def tritave (make-ratio 3 1))
(def fifth (make-ratio 3 2))
(def major-third (make-ratio 5 4))

(defn ratio-str [{:keys [num den]}]
  (str (.toString num) ":" (.toString den)))

(defn ratio-key [r]
  (ratio-str r))

(defn ratio-eq? [a b]
  (and (big-eq? (:num a) (:num b))
       (big-eq? (:den a) (:den b))))

(defn ratio-lt? [a b]
  (big-lt? (big-mul (:num a) (:den b))
           (big-mul (:num b) (:den a))))

(defn ratio-gte? [a b]
  (big-gte? (big-mul (:num a) (:den b))
            (big-mul (:num b) (:den a))))

(defn mul-ratio [a b]
  (make-ratio (big-mul (:num a) (:num b))
              (big-mul (:den a) (:den b))))

(defn div-ratio [a b]
  (make-ratio (big-mul (:num a) (:den b))
              (big-mul (:den a) (:num b))))

(defn inv-ratio [{:keys [num den]}]
  {:num den :den num})

(defn pow-ratio
  "Raises ratio r to integer power k (positive, zero, or negative)."
  [{:keys [num den]} k]
  (cond
    (zero? k) unison
    (pos? k)  (make-ratio (big-pow num k) (big-pow den k))
    :else     (make-ratio (big-pow den (- k)) (big-pow num (- k)))))

(defn period-reduce
  "Reduces ratio r by integer powers of period (default 2:1) into [1, period)."
  ([r] (period-reduce r octave))
  ([r period]
   (loop [cur r
          guard 0]
     (cond
       (> guard 256) cur
       (ratio-lt? cur unison) (recur (mul-ratio cur period) (inc guard))
       (ratio-gte? cur period) (recur (div-ratio cur period) (inc guard))
       :else cur))))

(defn parse-ratio
  "Parses '7:4', '11/8', or {:num 7 :den 4}. Returns {:ok true :ratio ...} or {:ok false :error ...}."
  [input]
  (try
    (cond
      (and (map? input) (:num input) (:den input))
      {:ok true :ratio (make-ratio (:num input) (:den input))}

      (string? input)
      (let [cleaned (str/trim input)
            parts (str/split cleaned #"[:/]")]
        (if (not= 2 (count parts))
          {:ok false :error "Use format p:q or p/q (e.g. 7:4 or 11/8)"}
          (let [p-str (str/trim (first parts))
                q-str (str/trim (second parts))]
            (if (and (re-matches #"^\d+$" p-str)
                     (re-matches #"^\d+$" q-str))
              (let [p (js/BigInt p-str)
                    q (js/BigInt q-str)]
                (if (or (big-lte? p b0) (big-lte? q b0))
                  {:ok false :error "Numerator and denominator must be greater than 0"}
                  {:ok true :ratio (make-ratio p q)}))
              {:ok false :error "Ratio must contain positive whole numbers (e.g. 7:4)"}))))

      :else
      {:ok false :error "Unsupported ratio input"})
    (catch :default e
      {:ok false :error (.-message e)})))

;; ---- Conversions & Psychoacoustic Metrics ----

(defn ratio->log2 [{:keys [num den]}]
  (- (big->approx-log2 num) (big->approx-log2 den)))

(defn ratio->float [r]
  (js/Math.pow 2.0 (ratio->log2 r)))

(defn ratio->cents [r]
  (* 1200.0 (ratio->log2 r)))

(defn ratio->hz [r base-hz]
  (* base-hz (ratio->float r)))

(defn tenney-height
  "Tenney harmonic complexity height: log2(num * den). Lower = more consonant."
  [{:keys [num den]}]
  (+ (big->approx-log2 num) (big->approx-log2 den)))

(defn harmonic-distance
  "Tenney harmonic distance between two ratios r1 and r2."
  [r1 r2]
  (tenney-height (div-ratio r1 r2)))

(defn- strip-factor-2 [n]
  (loop [x n]
    (if (and (big-gt? x b0) (big-eq? (big-mod x b2) b0))
      (recur (big-div x b2))
      x)))

(defn odd-limit
  "Returns the odd limit of ratio r (max of odd parts of num and den), as JS Number."
  [{:keys [num den]}]
  (let [on (strip-factor-2 num)
        od (strip-factor-2 den)
        m (if (big-gt? on od) on od)]
    (js/Number m)))

(defn factor-small-primes
  "Factorizes BigInt n into {prime exponent} for primes up to 997; any remainder stored as :other."
  [n]
  (loop [rem-n n
         d 2
         acc {}]
    (cond
      (big-lte? rem-n b1) acc
      (> d 997) (assoc acc (js/Number rem-n) 1)
      :else
      (let [bd (->big d)]
        (if (big-eq? (big-mod rem-n bd) b0)
          (recur (big-div rem-n bd) d (update acc d (fnil inc 0)))
          (recur rem-n (if (= d 2) 3 (+ d 2)) acc))))))

(defn monzo
  "Prime-exponent vector map {prime exponent} for ratio r (positive for num, negative for den)."
  [{:keys [num den]}]
  (let [nf (factor-small-primes num)
        df (factor-small-primes den)]
    (reduce-kv
     (fn [m p e]
       (let [v (- (get m p 0) e)]
         (if (zero? v) (dissoc m p) (assoc m p v))))
     nf
     df)))

(defn prime-limit
  "Largest prime factor present in ratio r (1 for unison)."
  [r]
  (let [ps (keys (monzo r))]
    (if (seq ps) (apply max ps) 1)))

(defn ratio-proportion-str
  "Converts a vector of ratios into a reduced whole-number chord proportion string like '4:5:6'."
  [ratios]
  (let [common-den (reduce (fn [acc r] (big-lcm acc (:den r))) b1 ratios)
        ints (map (fn [{:keys [num den]}]
                    (big-mul num (big-div common-den den)))
                  ratios)
        g (reduce big-gcd (first ints) (rest ints))
        reduced (map #(big-div % g) ints)]
    (str/join ":" (map #(.toString %) reduced))))
