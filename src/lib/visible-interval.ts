/**
 * `setInterval` that skips ticks while the tab is hidden, and runs once on
 * return if any were skipped. Returns the cleanup.
 */
export function visibleInterval(run: () => void, ms: number): () => void {
  let missed = false;
  const tick = () => {
    if (document.visibilityState === 'visible') run();
    else missed = true;
  };
  const resume = () => {
    if (!missed || document.visibilityState !== 'visible') return;
    missed = false;
    run();
  };
  const timer = setInterval(tick, ms);
  document.addEventListener('visibilitychange', resume);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', resume);
  };
}
