import { describe, log } from '../diagnostics/log';

/**
 * Nostr relays only pass on events dated at or after a subscription's `since`, and Trystero sets
 * that to the joiner's own clock. A peer whose clock is behind then cannot reach anyone who
 * joins after them, though everyone else can. Dating the subscription back absorbs that skew.
 * Trystero's signalling uses ephemeral event kinds, which relays keep for a few minutes at most,
 * so the earlier start only brings back recent announcements, and Trystero ignores those of
 * peers it is already connected to.
 */
export const SINCE_SLACK_S = 300;

export function backdateSince(message: string): string {
  if (!message.startsWith('["REQ"')) return message;
  try {
    const parsed: unknown = JSON.parse(message);
    if (!Array.isArray(parsed) || parsed[0] !== 'REQ') return message;
    const filters = parsed.slice(2).map((filter: unknown) => {
      const since = (filter as { since?: unknown } | null)?.since;
      return typeof since === 'number'
        ? { ...(filter as object), since: since - SINCE_SLACK_S }
        : filter;
    });
    return JSON.stringify([parsed[0], parsed[1], ...filters]);
  } catch {
    return message;
  }
}

export type RelayStatus = {
  readonly host: string;
  readonly state: 'connecting' | 'open' | 'closing' | 'closed';
  readonly received: number;
  readonly sent: number;
};

const STATES = ['connecting', 'open', 'closing', 'closed'] as const;
const sockets = new Set<WebSocket>();
const counts = new WeakMap<WebSocket, { received: number; sent: number }>();
let installed = false;

const hostOf = (socket: WebSocket) => {
  try {
    return new URL(socket.url).host;
  } catch {
    return socket.url;
  }
};

/** The relay sockets of this page, with messages counted since the last reset. */
export function takeRelayStatus(reset = true): RelayStatus[] {
  const status = [...sockets].map((socket) => {
    const count = { ...(counts.get(socket) ?? { received: 0, sent: 0 }) };
    if (reset) counts.set(socket, { received: 0, sent: 0 });
    return { host: hostOf(socket), state: STATES[socket.readyState] ?? 'closed', ...count };
  });
  sockets.forEach((socket) => socket.readyState === WebSocket.CLOSED && sockets.delete(socket));
  return status;
}

export function formatRelayStatus(status: readonly RelayStatus[]): string {
  if (!status.length) return 'none';
  return status.map((s) => `${s.host} ${s.state} rx=${s.received} tx=${s.sent}`).join(', ');
}

/**
 * Wraps WebSocket for every signalling relay Trystero opens: subscriptions are dated back (see
 * SINCE_SLACK_S), and opening, closing and failing relays are logged.
 */
export function installRelaySocketPatches(): void {
  if (installed || typeof WebSocket === 'undefined') return;
  installed = true;

  const send = WebSocket.prototype.send;
  WebSocket.prototype.send = function (this: WebSocket, data) {
    const count = counts.get(this);
    if (count) count.sent++;
    return send.call(this, typeof data === 'string' ? backdateSince(data) : data);
  };

  const Native = WebSocket;
  class LoggedWebSocket extends Native {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      // Angular's dev server keeps its own socket; only relays matter here.
      if (/^wss?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(this.url)) return;
      const host = hostOf(this);
      sockets.add(this);
      counts.set(this, { received: 0, sent: 0 });
      log('relay', `${host} connecting`);
      this.addEventListener('open', () => log('relay', `${host} open`));
      this.addEventListener('message', () => {
        const count = counts.get(this);
        if (count) count.received++;
      });
      this.addEventListener('error', () => log('relay', `${host} error`));
      this.addEventListener('close', (event) =>
        log(
          'relay',
          `${host} closed (code ${event.code}${event.reason ? `, ${describe(event.reason)}` : ''})`,
        ),
      );
    }
  }
  globalThis.WebSocket = LoggedWebSocket;
}
