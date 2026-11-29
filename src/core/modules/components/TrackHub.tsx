// Track (§5): nothing with no panel, the module's panel directly with one, a segmented control with several.
import { useMemo, useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { EmptyState, SegmentedControl } from '@/ui';

import { useEnabledManifests } from '../context';
import { planTrackHub } from '../surfaces';
import type { ModuleId } from '../types';

export function useTrackHubPlan() {
  const enabled = useEnabledManifests();
  return useMemo(() => planTrackHub(enabled), [enabled]);
}

export function TrackHub() {
  const { t } = useTranslation();
  const plan = useTrackHubPlan();
  const [selected, setSelected] = useState<ModuleId | null>(null);

  if (plan.kind === 'none') {
    return <EmptyState title={t('track.emptyTitle')} message={t('track.emptyBody')} />;
  }
  if (plan.kind === 'single') {
    const Panel = plan.manifest.trackHub?.Panel;
    return Panel ? <Panel /> : null;
  }

  const current = plan.manifests.find((m) => m.id === selected) ?? plan.manifests[0];
  if (!current) return null;
  const Panel = current.trackHub?.Panel;
  return (
    <>
      <SegmentedControl
        segments={plan.manifests.map((m) => ({ value: m.id, label: t(m.nameKey) }))}
        value={current.id}
        onChange={setSelected}
        testID="track-segments"
      />
      {Panel ? <Panel /> : null}
    </>
  );
}
