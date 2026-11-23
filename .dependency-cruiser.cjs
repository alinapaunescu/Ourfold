/**
 * Module-boundary rules (execution_plan.md R11). `npm run depcheck` fails on any violation.
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'no-cross-module-imports',
      comment:
        'R11: a module must not import another module. Talk through src/core (events, entities) instead. ' +
        'Only src/modules/registry.ts may import every module.',
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: { path: '^src/modules/([^/]+)/', pathNot: '^src/modules/$1/' },
    },
    {
      name: 'core-must-not-import-modules',
      comment: 'R11: src/core is the foundation; it must never depend on feature modules.',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'ui-must-not-import-features',
      comment: 'src/ui holds design-system primitives only.',
      severity: 'error',
      from: { path: '^src/ui/' },
      to: { path: '^src/(modules|app)/' },
    },
    {
      name: 'nothing-imports-routes',
      comment: 'R12: route files in src/app are leaves; nothing may import them.',
      severity: 'error',
      from: { path: '^src/(core|modules|ui)/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'time-only-through-index',
      comment:
        'R23: outside src/core/time, import the date library from @/core/time (index.ts) only.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/core/time/' },
      to: { path: '^src/core/time/', pathNot: '^src/core/time/index\\.ts$' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: { path: '^src/' },
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: { path: '^src/' },
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|\\.expo|coverage)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'react-native'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json', '.ios.tsx', '.android.tsx'],
    },
  },
};
