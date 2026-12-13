import { offsetFromDate } from './clock';

describe('offsetFromDate', () => {
  const server = Date.parse('Sat, 12 Dec 2026 20:00:00 GMT');

  it('is close to zero for a matching clock', () => {
    // The header is cut to whole seconds; on average the real time is half a second later.
    expect(offsetFromDate(new Date(server).toUTCString(), server + 400, server + 600)).toBe(0);
  });

  it('is negative for a clock that is behind', () => {
    const offset = offsetFromDate(new Date(server).toUTCString(), server - 90_000, server - 89_000);
    expect(offset).toBeCloseTo(-90, 0);
  });

  it('is null without a usable header', () => {
    expect(offsetFromDate(null, 0, 0)).toBeNull();
    expect(offsetFromDate('not a date', 0, 0)).toBeNull();
  });
});
