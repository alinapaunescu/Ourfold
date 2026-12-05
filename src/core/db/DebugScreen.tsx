// Hidden developer screen (dev builds only, Phase 3 task 10): sync state, the upload queue, rejected uploads,
// and the on-device time-zone / plural checks that Phase 2 could not run off-device.
import { useStatus } from '@powersync/react';

import { i18n, useTranslation } from '@/core/i18n';
import { deviceTimeZone, instantToLocal, systemClock, timeZoneId } from '@/core/time';
import { Button, Card, Screen, Text } from '@/ui';

import { useClearSyncErrors, useSyncErrors } from './repo';
import { UiKitGallery } from './UiKitGallery';
import { useSyncStatus } from './useSyncStatus';

const ZONES = ['Europe/Bucharest', 'America/New_York', 'Australia/Sydney'] as const;

// Developer-only: these lines are deliberately not translated (R15 covers user-facing text).
function Line({ children }: { children: string }) {
  return (
    <Text variant="caption" selectable>
      {children}
    </Text>
  );
}

export default function DebugScreen() {
  const { t } = useTranslation();
  const status = useStatus();
  const summary = useSyncStatus();
  const { rows: errors } = useSyncErrors();
  const clearErrors = useClearSyncErrors();
  const now = systemClock.now();

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Text variant="heading">{t('debug.sync')}</Text>
        <Line>{`indicator: ${summary.indicator}`}</Line>
        <Line>{`connected: ${status.connected} · connecting: ${status.connecting}`}</Line>
        <Line>{`uploading: ${status.uploading} · downloading: ${status.downloading}`}</Line>
        <Line>{`hasSynced: ${String(status.hasSynced)} · lastSyncedAt: ${status.lastSyncedAt?.toISOString() ?? '–'}`}</Line>
        <Line>{`pending uploads: ${summary.pendingUploads}`}</Line>
        <Line>{`upload error: ${status.uploadError?.message ?? '–'}`}</Line>
        <Line>{`download error: ${status.downloadError?.message ?? '–'}`}</Line>
      </Card>

      <Card>
        <Text variant="heading">{t('debug.errors', { count: errors.length })}</Text>
        {errors.map((e) => (
          <Line key={e.id}>{`${e.created_at} ${e.op} ${e.table_name}/${e.row_id}: ${e.code} ${e.message ?? ''}`}</Line>
        ))}
        {errors.length > 0 ? (
          <Button label={t('debug.clearErrors')} variant="secondary" onPress={() => void clearErrors()} />
        ) : null}
      </Card>

      <Card>
        <Text variant="heading">{t('debug.time')}</Text>
        <Line>{`now (UTC): ${now}`}</Line>
        <Line>{`device zone: ${deviceTimeZone()}`}</Line>
        {ZONES.map((zone) => {
          const local = instantToLocal(now, timeZoneId(zone));
          return <Line key={zone}>{`${zone}: ${local.localDateTime} (UTC${local.offsetMinutes >= 0 ? '+' : ''}${local.offsetMinutes / 60})`}</Line>;
        })}
        <Line>{`Intl.PluralRules: ${typeof Intl.PluralRules === 'function' ? 'yes' : 'MISSING'}`}</Line>
        <Line>{`plural 1: ${i18n.t('time.relative.daysAgo', { count: 1 })}`}</Line>
        <Line>{`plural 2: ${i18n.t('time.relative.daysAgo', { count: 2 })}`}</Line>
      </Card>

      <UiKitGallery />
    </Screen>
  );
}
