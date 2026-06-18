export function countApproximateTokens(text: string): number {
  if (!text) {
    return 0;
  }

  // Fast heuristic for token approximation used in UI feedback.
  return Math.ceil(text.length / 4);
}
