// The first run (D15) lives in core; it gets the registry here for the life-stage screen's "Turns on:" line.
import { OnboardingStack } from '@/core/family/components/OnboardingStack';
import { registry } from '@/modules/registry';

export default function OnboardingLayout() {
  return <OnboardingStack registry={registry} />;
}
