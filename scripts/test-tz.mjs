// Runs the whole Jest suite once per time zone (execution_plan.md R26).
// Usage: npm run test:tz   (extra args are passed to Jest)
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ZONES = [
  'UTC',
  'America/New_York',
  'Europe/Bucharest',
  'Australia/Sydney',
  'Pacific/Kiritimati',
  'Pacific/Pago_Pago',
];

const require = createRequire(import.meta.url);
const jestBin = require.resolve('jest/bin/jest');
const extraArgs = process.argv.slice(2);
const failures = [];

for (const zone of ZONES) {
  console.log(`\n=== TZ=${zone} ===`);
  const result = spawnSync(process.execPath, [jestBin, '--silent', ...extraArgs], {
    stdio: 'inherit',
    env: { ...process.env, TZ: zone, OURFOLD_EXPECTED_TZ: zone },
  });
  if (result.status !== 0) failures.push(zone);
}

if (failures.length > 0) {
  console.error(`\ntest:tz failed in: ${failures.join(', ')}`);
  process.exit(1);
}
console.log(`\ntest:tz passed in all ${ZONES.length} zones.`);
