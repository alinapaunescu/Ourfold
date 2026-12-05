import { useTranslation } from '@/core/i18n';

const keys = ['teal', 'blue', 'violet', 'ochre', 'rose', 'slate'] as const;

/** Accessible names for `memberColors`, in the same order. */
export function useColorNames(): string[] {
  const { t } = useTranslation();
  return keys.map((key) => t(`color.${key}`));
}
