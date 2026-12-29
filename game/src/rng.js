// Deterministic seeded random numbers (mulberry32) so screenshot scenes and
// AI shot errors are reproducible from a seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Approximately normal sample with mean 0 and the given standard deviation,
// from three uniform draws (Irwin–Hall, scaled).
export function gauss(rng, sigma) {
  const s = rng() + rng() + rng() - 1.5; // variance 0.25
  return s * 2 * sigma;
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
