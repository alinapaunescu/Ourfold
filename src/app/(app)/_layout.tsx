// The signed-in app shell (module guards, Quick-Log, notifications) lives in core; it gets the registry here.
import { AppShell } from '@/core/modules/shell/AppShell';
import { registry } from '@/modules/registry';

export default function AppLayout() {
  return <AppShell registry={registry} />;
}
