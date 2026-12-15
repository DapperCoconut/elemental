/**
 * Quantum's palette, kept for the character (`QuantumAvatar`) after the element became Splice.
 * The Third State's drawing functions went with the old kit; Splice's art is `SpliceVisuals.ts`.
 */

/** `hot` is the certainty; `ghost` is everywhere it might be instead. */
export const QC = {
  core: 0x7df9ff,
  hot: 0xeaffff,
  ghost: 0xb07dff,
  deep: 0x0d3a52,
  dark: 0x061a26,
  edge: 0xffffff,
  blood: 0xff5577,
} as const;
