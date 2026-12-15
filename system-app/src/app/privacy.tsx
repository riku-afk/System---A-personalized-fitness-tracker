import { Screen, Text } from '@/components/ui';

/**
 * Draft privacy policy shown at registration. M6 adds the Terms screen and M8
 * hosts the final policy online (required by the app stores).
 */
const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'What we collect',
    body: 'Your email, username, sex and birthday, plus the workout plans, sessions and progress you create in the app. We collect only what the app needs to work.',
  },
  {
    title: 'How we use it',
    body: 'Your birthday is used only to check the minimum age (13) and to show your age in stats. Sex selects the anatomy diagram. Your training data powers your plan, history, XP and levels.',
  },
  {
    title: 'Who can see it',
    body: 'Your health and fitness data is private to you. Only splits you choose to publish are public, with your username as the author. Your username is also used to look up your account when you log in.',
  },
  {
    title: 'Your rights',
    body: 'Under the Philippine Data Privacy Act (RA 10173) you can access, correct, export and delete your data. Deleting your account in Settings removes your profile, plan, workout history, plan backups and username, and you can choose to remove the splits you published too. Votes and reports you made on splits by other users are anonymous and may remain.',
  },
  {
    title: 'Where it is stored',
    body: 'Your data is stored with Google Firebase (Authentication and Firestore).',
  },
];

export default function PrivacyScreen() {
  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        Privacy Policy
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
