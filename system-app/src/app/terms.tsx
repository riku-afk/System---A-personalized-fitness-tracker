import { Screen, Text } from '@/components/ui';
import { LEGAL_UPDATED, TERMS } from '@/lib/legal';

export default function TermsScreen() {
  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        {TERMS.title}
      </Text>
      <Text variant="caption" color="textSecondary">
        Last updated {LEGAL_UPDATED}
      </Text>
      {TERMS.sections.map((section) => (
        <Text key={section.title}>
          <Text variant="heading">{section.title}</Text>
          {'\n'}
          {section.body}
        </Text>
      ))}
    </Screen>
  );
}
