import { Screen, Text } from '@/components/ui';
import { LEGAL_UPDATED, PRIVACY } from '@/lib/legal';

export default function PrivacyScreen() {
  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        {PRIVACY.title}
      </Text>
      <Text variant="caption" color="textSecondary">
        Last updated {LEGAL_UPDATED}
      </Text>
      <Text>{PRIVACY.intro}</Text>
      {PRIVACY.sections.map((section) => (
        <Text key={section.title}>
          <Text variant="heading">{section.title}</Text>
          {'\n'}
          {section.body}
        </Text>
      ))}
    </Screen>
  );
}
