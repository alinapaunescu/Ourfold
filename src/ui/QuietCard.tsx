// A calm note on a soft olive panel (D3, `.quiet`): an optional bold first line, then the text.
import type { ReactNode } from 'react';

import { Card } from './Card';
import { Text } from './Text';

export interface QuietCardProps {
  title?: string;
  children?: ReactNode;
  testID?: string;
}

export function QuietCard({ title, children, testID }: QuietCardProps) {
  return (
    <Card variant="quiet" {...(testID ? { testID } : {})}>
      {title ? <Text variant="label">{title}</Text> : null}
      {typeof children === 'string' ? <Text>{children}</Text> : (children ?? null)}
    </Card>
  );
}
