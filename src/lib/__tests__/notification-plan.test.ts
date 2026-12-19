import { planNotifications, type ExpiringItem } from '../notification-plan';

const item = (
  name: string,
  expiresAt: string,
  extra: Partial<ExpiringItem> = {},
): ExpiringItem => ({
  name,
  expiresAt,
  freezable: false,
  zone: 'fridge',
  ...extra,
});
const base = { today: '2026-03-10', hour: 9, nowHour: 8, advanceDays: 2 };

describe('planNotifications', () => {
  it('notifies advanceDays before expiry, one notification per day', () => {
    const plan = planNotifications(
      [item('Leche', '2026-03-14'), item('Huevos', '2026-03-14'), item('Pan', '2026-03-16')],
      base,
    );
    expect(plan).toEqual([
      { date: '2026-03-12', hour: 9, names: ['Leche', 'Huevos'], freezeNames: [] },
      { date: '2026-03-14', hour: 9, names: ['Pan'], freezeNames: [] },
    ]);
  });
  it('flags freezable items', () => {
    const plan = planNotifications(
      [item('Pollo', '2026-03-13', { freezable: true }), item('Leche', '2026-03-13')],
      base,
    );
    expect(plan[0].freezeNames).toEqual(['Pollo']);
  });
  it('pulls late items to today when the slot is still ahead', () => {
    const plan = planNotifications([item('Leche', '2026-03-11')], base);
    expect(plan.map((p) => p.date)).toEqual(['2026-03-10']);
  });
  it('moves them to tomorrow once the slot has passed', () => {
    const plan = planNotifications([item('Leche', '2026-03-11')], { ...base, nowHour: 15 });
    expect(plan.map((p) => p.date)).toEqual(['2026-03-11']);
  });
  it('drops items already expired, frozen, or that cannot be notified in time', () => {
    const plan = planNotifications(
      [
        item('Viejo', '2026-03-09'),
        item('Helado', '2026-03-12', { zone: 'freezer' }),
        item('Hoy tarde', '2026-03-10'),
      ],
      { ...base, nowHour: 15 },
    );
    expect(plan).toEqual([]);
  });
  it('ignores items beyond the horizon', () => {
    expect(planNotifications([item('Lejos', '2026-09-01')], base)).toEqual([]);
  });
  it('deduplicates names', () => {
    const plan = planNotifications(
      [item('Leche', '2026-03-14'), item('Leche', '2026-03-14')],
      base,
    );
    expect(plan[0].names).toEqual(['Leche']);
  });
});
