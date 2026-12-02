const { afterEach, describe, expect, it } = require('@jest/globals');

const withNativeBuildLimits = require('./withNativeBuildLimits');

const { parseJobs, addNativeBuildLimits } = withNativeBuildLimits;

describe('parseJobs', () => {
  it('accepts whole numbers from 1 to 16', () => {
    expect(parseJobs('1')).toBe(1);
    expect(parseJobs(' 2 ')).toBe(2);
    expect(parseJobs('16')).toBe(16);
  });

  it('ignores unset or invalid values', () => {
    for (const value of [undefined, null, '', '0', '17', '1.5', '-1', 'two']) {
      expect(parseJobs(value)).toBeNull();
    }
  });
});

describe('addNativeBuildLimits', () => {
  const root = "buildscript {\n  repositories { google() }\n}\n\napply plugin: 'expo-root-project'\n";

  it('adds one CMake job pool for every Android module', () => {
    const out = addNativeBuildLimits(root, 1);
    expect(out.startsWith(root)).toBe(true);
    expect(out).toContain("'-DCMAKE_JOB_POOLS=ourfold_native=1'");
    expect(out).toContain("'-DCMAKE_JOB_POOL_COMPILE=ourfold_native'");
    expect(out).toContain("'-DCMAKE_JOB_POOL_LINK=ourfold_native'");
    expect(out).toContain("['com.android.library', 'com.android.application']");
    expect(out).toContain('finalizeDsl');
  });

  it('is idempotent', () => {
    const once = addNativeBuildLimits(root, 2);
    expect(addNativeBuildLimits(once, 2)).toBe(once);
  });
});

describe('withNativeBuildLimits', () => {
  const saved = process.env.OURFOLD_NINJA_JOBS;
  afterEach(() => {
    if (saved === undefined) delete process.env.OURFOLD_NINJA_JOBS;
    else process.env.OURFOLD_NINJA_JOBS = saved;
  });

  it('leaves the config alone when OURFOLD_NINJA_JOBS is unset', () => {
    delete process.env.OURFOLD_NINJA_JOBS;
    const config = { name: 'x', slug: 'x' };
    expect(withNativeBuildLimits(config)).toBe(config);
  });

  it('registers a build.gradle mod when it is set', () => {
    process.env.OURFOLD_NINJA_JOBS = '1';
    const config = withNativeBuildLimits({ name: 'x', slug: 'x' });
    expect(typeof config.mods?.android?.projectBuildGradle).toBe('function');
  });
});
