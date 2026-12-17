import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, ModalSheet, Text } from '@/components/ui';
import { useStartWorkout } from '@/features/sessions/useStartWorkout';
import { DAY_LABELS } from '@/lib/dates';
import { useStartPromptStore } from '@/store/startPrompt';
import { spacing } from '@/theme';

/** "A, B and C". */
function joinList(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Shown instead of starting a workout whose weighted exercises have no kg, so the sets would be
 * logged at 0 kg. Mount once, inside the tabs layout.
 */
export function MissingWeightsSheet() {
  const router = useRouter();
  const prompt = useStartPromptStore((s) => s.prompt);
  const dismiss = useStartPromptStore((s) => s.dismiss);
  const { startNow } = useStartWorkout();

  if (!prompt) return null;
  const { day, exercises } = prompt;

  return (
    <ModalSheet visible title="Set your weights first" onClose={dismiss}>
      <View style={styles.body}>
        <Text color="textSecondary">
          {`${joinList(exercises)} ${exercises.length === 1 ? 'has' : 'have'} no weight yet, so ${exercises.length === 1 ? 'its' : 'their'} sets would be logged at 0 kg.`}
        </Text>
        <Button
          title="Set weights"
          onPress={() => {
            dismiss();
            router.push({ pathname: '/workouts/[day]', params: { day } });
          }}
          accessibilityHint={`Opens ${DAY_LABELS[day].long}'s plan`}
        />
        <Button
          title="Start anyway"
          variant="ghost"
          onPress={() => {
            dismiss();
            startNow(day, true);
          }}
        />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.xl },
});
