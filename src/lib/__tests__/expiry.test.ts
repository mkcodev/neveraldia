import { expiryStatus } from '../expiry';

describe('expiryStatus', () => {
  const today = '2026-03-10';
  it('handles no expiry', () => {
    expect(expiryStatus(null, today)).toEqual({ kind: 'none' });
  });
  it('flags expired, today, soon and ok', () => {
    expect(expiryStatus('2026-03-08', today)).toEqual({ kind: 'expired', days: 2 });
    expect(expiryStatus('2026-03-10', today)).toEqual({ kind: 'today' });
    expect(expiryStatus('2026-03-13', today)).toEqual({ kind: 'soon', days: 3 });
    expect(expiryStatus('2026-03-14', today)).toEqual({ kind: 'ok', days: 4 });
  });
});
