import { Screen, Text } from '@/components/ui';

/**
 * Draft terms of service. Like the Privacy Policy, the final text should be
 * reviewed before release (M8 hosts both online for the app stores).
 */
const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Using System',
    body: 'System is a personal fitness tracker. You may use it if you are at least 13 years old. You are responsible for keeping your login details safe and for what happens under your account.',
  },
  {
    title: 'Not medical advice',
    body: 'Workout plans, splits and anything else in the app, including content shared by other users, are for general information only. They are not medical advice. Talk to a doctor before starting a new training programme, and stop if something hurts. You train at your own risk.',
  },
  {
    title: 'Your content',
    body: 'Plans, workouts and splits you create belong to you. When you publish a split, you allow other users to view, apply and vote on it, with your username shown as its author. You can make it private or delete it at any time.',
  },
  {
    title: 'Community rules',
    body: 'Keep shared splits and descriptions friendly and safe. Do not post spam, abuse, or advice that could cause harm. Splits that several users report are hidden automatically, and accounts that keep breaking these rules may be removed.',
  },
  {
    title: 'Your account',
    body: 'You can change your details, or delete your account and its data, in Settings at any time. Deleting your account cannot be undone.',
  },
  {
    title: 'Changes and availability',
    body: 'We may update the app and these terms. The app is provided as it is, without promises that it will always be available or free of errors.',
  },
];

export default function TermsScreen() {
  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        Terms of Service
      </Text>
      {SECTIONS.map((section) => (
        <Text key={section.title}>
          <Text variant="heading">{section.title}</Text>
          {'\n'}
          {section.body}
        </Text>
      ))}
    </Screen>
  );
}
