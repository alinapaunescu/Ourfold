// The first-run navigator (D15). Each screen opens only once what it needs is there (flow.ts), so the order can't
// be skipped, from a link or after a restart. Invite comes first: when Create the family takes the stage screens
// away, the stack lands on it. The registry is passed in (core never imports modules, R11) for "Turns on:".
import { Stack } from 'expo-router';
import { createContext, useContext } from 'react';

import type { ModuleRegistry } from '@/core/modules';

import { onboardingGuards } from '../flow';
import { useOnboardingFacts } from '../gate';

const RegistryContext = createContext<ModuleRegistry>([]);

/** The module registry, for the life-stage screen's "Turns on:" line. */
export function useOnboardingRegistry(): ModuleRegistry {
  return useContext(RegistryContext);
}

export function OnboardingStack({ registry }: { registry: ModuleRegistry }) {
  const guards = onboardingGuards(useOnboardingFacts());
  return (
    <RegistryContext.Provider value={registry}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={guards.invite}>
          <Stack.Screen name="invite" />
        </Stack.Protected>
        <Stack.Protected guard={guards.start}>
          <Stack.Screen name="start" />
        </Stack.Protected>
        <Stack.Protected guard={guards.join}>
          <Stack.Screen name="join" />
        </Stack.Protected>
        <Stack.Protected guard={guards['join-confirm']}>
          <Stack.Screen name="join-confirm" />
        </Stack.Protected>
        <Stack.Protected guard={guards['about-you']}>
          <Stack.Screen name="about-you" />
        </Stack.Protected>
        <Stack.Protected guard={guards.consent}>
          <Stack.Screen name="consent" />
        </Stack.Protected>
        <Stack.Protected guard={guards['life-stage']}>
          <Stack.Screen name="life-stage" />
        </Stack.Protected>
        <Stack.Protected guard={guards['create-family']}>
          <Stack.Screen name="create-family" />
        </Stack.Protected>
      </Stack>
    </RegistryContext.Provider>
  );
}
