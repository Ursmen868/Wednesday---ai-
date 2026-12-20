/// Synchronous WebGPU capability check.
/// Kept separate so importing it does not load the GPU renderer.
export function gpuPossible(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}
