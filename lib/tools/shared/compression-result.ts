/** Keep the original bytes when re-encoding provides no size benefit. */
export function smallerFileResult(original: Blob & { name: string }, candidate: Blob, candidateName: string) {
  const retainedOriginal = candidate.size >= original.size;
  return { blob: retainedOriginal ? original : candidate, name: retainedOriginal ? original.name : candidateName, retainedOriginal };
}
