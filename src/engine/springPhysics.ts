/**
 * Analytical damped harmonic oscillator (Apple-style spring physics)
 * Evaluates a physical spring from 0 -> 1 at time t (in seconds).
 */
export function evaluateSpring(
  tSeconds: number,
  stiffness = 210,
  damping = 20,
  mass = 1
): number {
  if (tSeconds <= 0) return 0;

  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  if (zeta < 1) {
    // Underdamped (natural bounce/overshoot)
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * w0 * tSeconds);
    const value =
      1 -
      envelope *
        (Math.cos(wd * tSeconds) +
          ((zeta * w0) / wd) * Math.sin(wd * tSeconds));
    return Math.abs(1 - value) < 0.0005 && envelope < 0.001 ? 1 : value;
  } else if (Math.abs(zeta - 1) < 1e-4) {
    // Critically damped (fastest settle without overshoot)
    const envelope = Math.exp(-w0 * tSeconds);
    const value = 1 - envelope * (1 + w0 * tSeconds);
    return Math.abs(1 - value) < 0.0005 ? 1 : value;
  } else {
    // Overdamped
    const s1 = -w0 * (zeta - Math.sqrt(zeta * zeta - 1));
    const s2 = -w0 * (zeta + Math.sqrt(zeta * zeta - 1));
    const c2 = s1 / (s1 - s2);
    const c1 = 1 - c2;
    const value = 1 - (c1 * Math.exp(s1 * tSeconds) + c2 * Math.exp(s2 * tSeconds));
    return Math.abs(1 - value) < 0.0005 ? 1 : value;
  }
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Apple-like quintic ease-out */
export function easeOutQuint(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 5);
}

/** Smooth cubic-bezier style ease-in-out */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Apple SwiftUI / Keynote style easeOutExpo */
export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/** Sub-segment progress helper */
export function subProgress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}
