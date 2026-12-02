// Config plugin: caps how many C++ compile jobs each Android CMake build runs at once.
//
// Why: EAS's Android builder has 4 vCPUs and 15.6 GB, and dev builds 13bbb56c, 0aeaa981 and 72f217b9 lost the
// Gradle daemon in the C++ phase. A local copy of that builder (same Ubuntu, 4 CPUs, 15.6 GB, no swap) ran out
// of memory the same way: Gradle ~4.4 GB, three Kotlin compiler JVMs ~4.5 GB, and ninja running nproc + 2
// clang++ jobs per CMake task at ~2 GB each (more for @shopify/react-native-skia). AGP runs ninja itself, so the
// limit is a CMake job pool passed to every Android module.
//
// It only acts when OURFOLD_NINJA_JOBS is set at prebuild time (eas.json → build.development.env), so local
// builds and the other profiles are unchanged.
//
// Where the block goes matters. React Native's root plugin makes every library depend on :app, so applying
// it configures :app at once, and AGP 9 refuses `finalizeDsl` on a project it has already configured ("too
// late to call finalizeDsl"). The block therefore goes just before `apply plugin: "com.facebook.react.rootproject"`.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// @ourfold/native-build-limits';
const POOL = 'ourfold_native';
const RN_ROOT_PLUGIN = /^[ \t]*apply plugin:\s*["']com\.facebook\.react\.rootproject["'].*$/m;

/** Parses OURFOLD_NINJA_JOBS: a whole number from 1 to 16, or null when unset or invalid. */
function parseJobs(value) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const jobs = Number(text);
  return jobs >= 1 && jobs <= 16 ? jobs : null;
}

/**
 * Puts the job-pool block into a Groovy root build.gradle once, just before React Native's root plugin is
 * applied (see the top of this file). Throws when that line is missing, so the limit is never silently lost.
 */
function addNativeBuildLimits(contents, jobs) {
  if (contents.includes(MARKER)) return contents;
  const match = RN_ROOT_PLUGIN.exec(contents);
  if (!match) {
    throw new Error(
      'withNativeBuildLimits: android/build.gradle has no `apply plugin: "com.facebook.react.rootproject"` line',
    );
  }
  const block = [
    `${MARKER} (plugins/withNativeBuildLimits.js)`,
    '// Before the React Native root plugin, which configures :app straight away.',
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
    '',
  ].join('\n');
  return contents.slice(0, match.index) + block + contents.slice(match.index);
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
