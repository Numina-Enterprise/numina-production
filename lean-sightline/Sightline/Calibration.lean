/-
  Sightline calibration — Lean 4 formalization (core Lean only, no Mathlib).
  Companion to arXiv:2611.26221v1, §3.3 (Theorem 3.7) and §4.4, and to
  `src/numina-sightline.js`.

  Scores are modelled as natural numbers: the implementation quantizes
  readout scores to integer micro-units before they enter a command, a
  manifest record, or a result (`quantizeCalibration` / `quantizeSummary`),
  so a Nat score IS the stored score. The paper's real-valued scores are
  recovered by dividing by 10^6; nothing in this file claims more than the
  quantized model.

  Machine-checked in this file: the draw-rule lower bound, the counting
  core of Theorem 3.7, and its rational arithmetic step. The remaining
  probability and exchangeability step is stated in prose at the end and
  is not formalized here.
-/

/-- Fold step for a list minimum: keep the smaller of the accumulator and the next score. -/
def minStep (m y : Nat) : Nat := min m y

/-- Folding the minimum step over a list never raises the starting value. -/
theorem foldl_min_le_init {xs : List Nat} {m : Nat} :
    xs.foldl minStep m ≤ m := by
  induction xs generalizing m with
  | nil => exact Nat.le_refl m
  | cons y ys ih =>
    simp only [List.foldl_cons]
    exact Nat.le_trans ih (Nat.min_le_left m y)

/-- The folded minimum is a lower bound for every element of the list. -/
theorem foldl_min_le {xs : List Nat} {m x : Nat} (hx : x ∈ xs) :
    xs.foldl minStep m ≤ x := by
  induction xs generalizing m with
  | nil => simp at hx
  | cons y ys ih =>
    simp only [List.foldl_cons]
    cases List.mem_cons.mp hx with
    | inl hxy =>
      subst hxy
      exact Nat.le_trans (foldl_min_le_init (m := minStep m x)) (Nat.min_le_right m x)
    | inr h => exact ih h

/-- Minimum of a list of scores, folded from the head. -/
def listMin : List Nat → Option Nat
  | [] => none
  | x :: xs => some (xs.foldl minStep x)

/-- The folded minimum is a lower bound for every element.
    This is the conservativity of the deterministic draw rule:
    drawing the minimum-score true flow of a cluster (the implementation's
    adaptation of the paper's uniform random draw, Thm 3.7) can only lower
    the drawn score, hence only lower the calibrated threshold, hence only
    report more placeholders as flowing — the miss probability is no worse
    than under any other draw rule. -/
theorem listMin_le_of_mem {xs : List Nat} {m x : Nat} (hmin : listMin xs = some m) (hx : x ∈ xs) : m ≤ x := by
  cases xs with
  | nil => simp at hx
  | cons y ys =>
    simp only [listMin] at hmin
    injection hmin with h
    subst h
    cases List.mem_cons.mp hx with
    | inl hxy =>
      subst hxy
      exact foldl_min_le_init (m := x)
    | inr h => exact foldl_min_le h

/- ## Deterministic core of Theorem 3.7
   The counting and arithmetic steps below are machine-checked in core
   Lean. The probability and exchangeability step remains prose-only.
-/

/-- A calibration cluster: the readout scores of its true flows,
    quantized to Nat micro-units, as stored by the implementation. -/
abbrev Cluster := List Nat

/-- The score drawn from a cluster: its minimum-score true flow
    (the implementation's deterministic draw rule). -/
def drawnScore (c : Cluster) : Option Nat := listMin c

/-- The drawn scores of all clusters, sorted increasingly. -/
def drawnSorted (clusters : List Cluster) : List Nat :=
  (clusters.filterMap drawnScore).mergeSort (fun a b => decide (a ≤ b))

/-- The calibrated threshold: the k-th smallest drawn score (1-indexed),
    or none when k = 0 (report everything, miss nothing). -/
def threshold (clusters : List Cluster) (k : Nat) : Option Nat :=
  if k = 0 then none else (drawnSorted clusters)[k - 1]?

/-- Counting core of Theorem 3.7. At most k of the scores lie
    strictly below the k-th smallest score of the list. (Paper §3.3,
    proof sketch: "at most k of the n+1 scores lie strictly below the
    k-th smallest of the others".) -/
theorem count_below_kth_smallest_le {s : List Nat} {k : Nat} {τ : Nat}
    (hk : k < s.length)
    (hτ : (s.mergeSort (fun a b => decide (a ≤ b)))[k]? = some τ) :
    (s.filter (· < τ)).length ≤ k := by
  let t := s.mergeSort (fun a b => decide (a ≤ b))
  have htlen : k < t.length := by
    simp [t, hk]
  have hget : t[k]'htlen = τ := by
    have h := hτ
    rw [List.getElem?_eq_getElem htlen] at h
    exact Option.some.inj h
  have hdecomp : t = t.take k ++ τ :: t.drop (k + 1) := by
    calc
      t = t.take (k + 1) ++ t.drop (k + 1) := (List.take_append_drop (k + 1) t).symm
      _ = (t.take k ++ [τ]) ++ t.drop (k + 1) := by
        rw [List.take_succ_eq_append_getElem htlen, hget]
      _ = t.take k ++ τ :: t.drop (k + 1) := by simp [List.append_assoc]
  have hpair : t.Pairwise (fun a b => decide (a ≤ b) = true) := by
    apply List.pairwise_mergeSort
    · intro a b c hab hbc
      simp only [decide_eq_true_eq] at hab hbc ⊢
      exact Nat.le_trans hab hbc
    · intro a b
      cases Nat.le_total a b with
      | inl h => simp [h]
      | inr h => simp [h]
  have hsuffix_pair : (τ :: t.drop (k + 1)).Pairwise (fun a b => decide (a ≤ b) = true) := by
    have h := hpair
    rw [hdecomp, List.pairwise_append] at h
    exact h.2.1
  have hsuffix_ge : ∀ y ∈ t.drop (k + 1), τ ≤ y := by
    intro y hy
    have h := (List.pairwise_cons.mp hsuffix_pair).1 y hy
    simpa using h
  have hfilter_suffix : ((τ :: t.drop (k + 1)).filter (· < τ)) = [] := by
    rw [List.filter_eq_nil_iff]
    intro y hy
    simp only [List.mem_cons] at hy
    cases hy with
    | inl h => subst h; simp
    | inr h =>
      have hge := hsuffix_ge y h
      simp [Nat.not_lt.mpr hge]
  have hperm : (s.filter (· < τ)).length = (t.filter (· < τ)).length := by
    exact ((List.mergeSort_perm s (fun a b => decide (a ≤ b))).filter (· < τ)).length_eq.symm
  rw [hperm, hdecomp, List.filter_append, hfilter_suffix, List.append_nil]
  calc
    ((t.take k).filter (· < τ)).length ≤ (t.take k).length := List.length_filter_le _ _
    _ = k := List.length_take_of_le (Nat.le_of_lt htlen)

/-- Arithmetic step of Theorem 3.7's conclusion.
    `k ≤ α(n+1)` implies `k/(n+1) ≤ α`. -/
theorem miss_bound_le_alpha {k n : Nat} {α : Rat}
    (h : (k : Rat) ≤ α * (n + 1)) :
    (k : Rat) / (n + 1) ≤ α := by
  have hpos : (0 : Rat) < (n : Rat) + 1 := by
    have hcast : ((n + 1 : Nat) : Rat) = (n : Rat) + 1 := by norm_cast
    rw [← hcast]
    exact Rat.natCast_pos.mpr (Nat.succ_pos n)
  apply Rat.le_of_mul_le_mul_right (c := (n : Rat) + 1) _ hpos
  rw [Rat.div_mul_cancel (Rat.ne_of_gt hpos)]
  exact h

/- OPEN: Theorem 3.7 itself. Under Assumption A3 (exchangeable clusters),
    the threshold of `threshold` misses a true flow of a new call site
    with probability at most `k/(n+1) ≤ α`. The probability statement
    needs a measure-theoretic formalization of exchangeability (Mathlib
    `MeasureTheory` / `PMF`); the counting core above is the deterministic
    part, and `miss_bound_le_alpha` is the arithmetic part. The remaining
    step — from "at most k of n+1 exchangeable scores lie below the
    k-th smallest" to "the new score lies below it with probability at
    most k/(n+1)" — is the only part not captured by the two proved
    theorems above, and it is stated here in prose rather than as a
    vacuous formal claim. -/
