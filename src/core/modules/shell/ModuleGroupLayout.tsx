// Layout of a module's route group, src/app/(app)/<group>/_layout.tsx. The app stack draws the header (with the
// back button to the tabs and the module's name), so the inner stack has none.
import { Stack } from 'expo-router';

export default function ModuleGroupLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
