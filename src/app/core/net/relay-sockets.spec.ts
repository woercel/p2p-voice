import { SINCE_SLACK_S, backdateSince } from './relay-sockets';

describe('backdateSince', () => {
  it('dates every filter of a subscription back', () => {
    const req = JSON.stringify([
      'REQ',
      'sub1',
      { kinds: [20001], since: 1000, '#x': ['a'] },
      { since: 50 },
    ]);
    const [, id, first, second] = JSON.parse(backdateSince(req));
    expect(id).toBe('sub1');
    expect(first).toEqual({ kinds: [20001], since: 1000 - SINCE_SLACK_S, '#x': ['a'] });
    expect(second.since).toBe(50 - SINCE_SLACK_S);
  });

  it('leaves everything else alone', () => {
    const event = JSON.stringify(['EVENT', { created_at: 1000, content: 'x' }]);
    expect(backdateSince(event)).toBe(event);
    expect(backdateSince('["REQ", broken')).toBe('["REQ", broken');
    const noSince = JSON.stringify(['REQ', 's', { kinds: [1] }]);
    expect(JSON.parse(backdateSince(noSince))).toEqual(['REQ', 's', { kinds: [1] }]);
  });
});
