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
  const head = 'buildscript {\n  repositories { google() }\n}\n\napply plugin: "expo-root-project"\n';
  const rnRoot = 'apply plugin: "com.facebook.react.rootproject"\n';
  const root = head + rnRoot;

  it('adds one CMake job pool for every Android module', () => {
    const out = addNativeBuildLimits(root, 1);
    expect(out).toContain("'-DCMAKE_JOB_POOLS=ourfold_native=1'");
    expect(out).toContain("'-DCMAKE_JOB_POOL_COMPILE=ourfold_native'");
    expect(out).toContain("'-DCMAKE_JOB_POOL_LINK=ourfold_native'");
    expect(out).toContain("['com.android.library', 'com.android.application']");
    expect(out).toContain('finalizeDsl');
  });

  // React Native's root plugin configures :app as soon as it is applied; finalizeDsl after that fails on AGP 9.
  it('goes before the React Native root plugin and keeps everything else', () => {
    const out = addNativeBuildLimits(root, 1);
    expect(out.startsWith(head)).toBe(true);
    expect(out.endsWith(rnRoot)).toBe(true);
    expect(out.indexOf('ourfold_native')).toBeLessThan(out.indexOf('com.facebook.react.rootproject'));
  });

  it('throws when the React Native root plugin line is missing', () => {
    expect(() => addNativeBuildLimits(head, 1)).toThrow('com.facebook.react.rootproject');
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
