/**
 * @jest-environment node
 */
import { getAdvanceDays, getSetting, setAdvanceDays, setSetting } from '../settings';
import { createTestDb, testContext } from '../../test-utils';

describe('settings', () => {
  it('upserts values', () => {
    const db = createTestDb();
    expect(getSetting(db, 'k')).toBeNull();
    setSetting(db, 'k', 'a', testContext());
    setSetting(db, 'k', 'b', testContext());
    expect(getSetting(db, 'k')).toBe('b');
  });
  it('defaults the advance days to 2 and stores 1-3 only', () => {
    const db = createTestDb();
    expect(getAdvanceDays(db)).toBe(2);
    setAdvanceDays(db, 3);
    expect(getAdvanceDays(db)).toBe(3);
    expect(() => setAdvanceDays(db, 4)).toThrow();
    expect(() => setAdvanceDays(db, 0)).toThrow();
    expect(getAdvanceDays(db)).toBe(3);
  });
  it('falls back to the default on corrupt stored values', () => {
    const db = createTestDb();
    setSetting(db, 'notify_advance_days', 'abc');
    expect(getAdvanceDays(db)).toBe(2);
  });
});
