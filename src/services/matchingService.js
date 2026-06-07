'use strict';

/**
 * Compatibility score formula (0–100):
 *   S = 0.2·C + 0.2·A + 0.3·G + 0.3·Sg
 *
 * C  – City:        100 if cities match, else 0.
 * A  – Age:         100 × max(0, 1 − |Δage| / 20)  (0 at ≥20yr gap)
 * G  – Goals:       100 × |Goals1 ∩ Goals2| / |Goals1 ∪ Goals2|  (Jaccard)
 * Sg – Self-growth: 100 − |Δscore|  (both scores are 0–100, so Δ is at most 100)
 */

function cityScore(user, candidate) {
  return user.city.toLowerCase() === candidate.city.toLowerCase() ? 100 : 0;
}

function ageScore(user, candidate) {
  const delta = Math.abs(user.age - candidate.age);
  return Math.max(0, 1 - delta / 20) * 100;
}

function goalsScore(user, candidate) {
  const set1 = new Set(user.goals.map((g) => g.toLowerCase()));
  const set2 = new Set(candidate.goals.map((g) => g.toLowerCase()));

  if (set1.size === 0 && set2.size === 0) return 100;

  const intersection = [...set1].filter((g) => set2.has(g)).length;
  const union = new Set([...set1, ...set2]).size;

  return (intersection / union) * 100;
}

function selfGrowthScore(user, candidate) {
  const delta = Math.abs(user.score_selfGrowth - candidate.score_selfGrowth);
  return 100 - delta;
}

function compatibilityScore(user, candidate) {
  const C  = cityScore(user, candidate);
  const A  = ageScore(user, candidate);
  const G  = goalsScore(user, candidate);
  const Sg = selfGrowthScore(user, candidate);

  const score = 0.2 * C + 0.2 * A + 0.3 * G + 0.3 * Sg;

  return {
    score:      Math.round(score * 100) / 100,
    breakdown: {
      city:       Math.round(C  * 100) / 100,
      age:        Math.round(A  * 100) / 100,
      goals:      Math.round(G  * 100) / 100,
      selfGrowth: Math.round(Sg * 100) / 100,
    },
  };
}

/**
 * Returns the top-N candidates from `pool` sorted by compatibility with `user`.
 * `pool` must NOT include the user themselves.
 */
function topMatches(user, pool, n = 3) {
  return pool
    .map((candidate) => ({
      user:  candidate,
      ...compatibilityScore(user, candidate),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

module.exports = { topMatches, compatibilityScore };
