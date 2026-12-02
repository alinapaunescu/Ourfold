// Config plugin: caps how many C++ compile jobs each Android CMake build runs at once.
//
// Why: EAS's Android builder has 4 vCPUs and 15.6 GB. Ninja runs nproc + 2 jobs inside every CMake task, and a
// debug compile of one @shopify/react-native-skia source file takes 2.3-2.7 GB, so Skia alone can use ~15 GB and
// the kernel kills the Gradle daemon (dev builds 13bbb56c, 0aeaa981, 72f217b9). AGP runs ninja itself, so the
// limit is a CMake job pool passed to every Android module.
//
// It only acts when OURFOLD_NINJA_JOBS is set at prebuild time (eas.json → build.development.env), so local
// builds and the other profiles are unchanged.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// @ourfold/native-build-limits';
const POOL = 'ourfold_native';

/** Parses OURFOLD_NINJA_JOBS: a whole number from 1 to 16, or null when unset or invalid. */
function parseJobs(value) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const jobs = Number(text);
  return jobs >= 1 && jobs <= 16 ? jobs : null;
}

/** Appends the job-pool block to a Groovy root build.gradle once. */
function addNativeBuildLimits(contents, jobs) {
  if (contents.includes(MARKER)) return contents;
  const block = [
    '',
    `${MARKER} (plugins/withNativeBuildLimits.js)`,
    'subprojects { sub ->',
    "  ['com.android.library', 'com.android.application'].each { pluginId ->",
    '    sub.plugins.withId(pluginId) {',
    "      sub.extensions.getByName('androidComponents').finalizeDsl { ext ->",
    '        ext.defaultConfig.externalNativeBuild.cmake.arguments.addAll([',
    `          '-DCMAKE_JOB_POOLS=${POOL}=${jobs}',`,
    `          '-DCMAKE_JOB_POOL_COMPILE=${POOL}',`,
    `          '-DCMAKE_JOB_POOL_LINK=${POOL}',`,
    '        ])',
    '      }',
    '    }',
    '  }',
    '}',
    '',
  ].join('\n');
  return contents.replace(/\s*$/, '\n') + block;
}

const withNativeBuildLimits = (config) => {
  const jobs = parseJobs(process.env.OURFOLD_NINJA_JOBS);
  if (jobs === null) return config;
  return withProjectBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('withNativeBuildLimits: expected a Groovy android/build.gradle');
    }
    mod.modResults.contents = addNativeBuildLimits(mod.modResults.contents, jobs);
    return mod;
  });
};

module.exports = withNativeBuildLimits;
module.exports.parseJobs = parseJobs;
module.exports.addNativeBuildLimits = addNativeBuildLimits;
