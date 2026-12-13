/**
 * Relays judge signalling messages by the sender's clock: some drop events dated more than a
 * minute back. A clock that is off by this much is worth telling the user about.
 */
export const CLOCK_WARN_S = 30;

/**
 * How far the local clock is ahead (positive) or behind (negative) a server's, in seconds.
 * The HTTP Date header is cut to whole seconds, so on average it lies half a second behind;
 * the request is assumed to reach the server halfway through the round trip.
 */
export function offsetFromDate(
  dateHeader: string | null,
  sentAt: number,
  receivedAt: number,
): number | null {
  if (!dateHeader) return null;
  const server = Date.parse(dateHeader);
  if (Number.isNaN(server)) return null;
  return ((sentAt + receivedAt) / 2 - (server + 500)) / 1000;
}

/** Measures against the server this page came from; null if it cannot tell. */
export async function measureClockOffset(): Promise<number | null> {
  try {
    const sentAt = Date.now();
    const response = await fetch(location.origin + location.pathname, {
      method: 'HEAD',
      cache: 'no-store',
    });
    const receivedAt = Date.now();
    return offsetFromDate(response.headers.get('date'), sentAt, receivedAt);
  } catch {
    return null;
  }
}
