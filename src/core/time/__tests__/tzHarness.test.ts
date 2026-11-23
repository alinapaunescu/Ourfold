// Guards the `npm run test:tz` harness itself: if the TZ variable were silently ignored
// (e.g. on Windows), every time-zone test would pass for the wrong reason.
describe('time-zone test harness', () => {
  const expected = process.env.OURFOLD_EXPECTED_TZ;

  (expected ? it : it.skip)(`runs in the requested zone (${expected ?? 'n/a'})`, () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(expected);
  });
});
