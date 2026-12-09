/**
 * Attachments the webhook is still analysing, per chat. A photo can take far
 * longer to be saved than the text sent right after it, so the reply to that
 * text waits here instead of answering without the photo.
 *
 * shortcut: in memory, so it only works while one app process handles the
 * webhook. Move to a database flag if the app is ever replicated.
 */
const MAX_WAIT_MS = 30_000;
const pending = new Map<string, Set<Promise<void>>>();

/** Returns the function to call once the message is saved. */
export function trackInboundMedia(conversationId: string): () => void {
  let release!: () => void;
  const settled = new Promise<void>((resolve) => (release = resolve));
  const waiting = pending.get(conversationId) ?? new Set();
  pending.set(conversationId, waiting.add(settled));
  const done = () => {
    clearTimeout(timer);
    release();
    waiting.delete(settled);
    if (!waiting.size && pending.get(conversationId) === waiting)
      pending.delete(conversationId);
  };
  // Covers a handler that fails before it saves the message.
  const timer = setTimeout(done, MAX_WAIT_MS);
  return done;
}

export async function inboundMediaSettled(
  conversationId: string
): Promise<void> {
  await Promise.all(pending.get(conversationId) ?? []);
}
