// A module's root screen, the same component whether it opens as the pinned tab or from Home (G13). As a tab root
// it draws its own header (the tab bar has none) and pads the top safe area; from Home the app stack's header shows
// the module's name and the back button. D8–D11 move module screens onto the full ModuleScreen pattern.
import type { ReactNode } from 'react';

import { Screen, ScreenHeader } from '@/ui';

import { useIsTabRoot } from './pinnedTab';

export interface ModuleRootScreenProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  scroll?: boolean;
  testID?: string;
}

export function ModuleRootScreen({ title, subtitle, children, scroll = true, testID }: ModuleRootScreenProps) {
  const isTabRoot = useIsTabRoot();
  return (
    <Screen edges={isTabRoot ? ['top'] : ['bottom']} scroll={scroll} {...(testID ? { testID } : {})}>
      {isTabRoot ? (
        <ScreenHeader title={title} {...(subtitle ? { subtitle } : {})} testID="module-root-header" />
      ) : null}
      {children}
    </Screen>
  );
}
