import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button, Input, Screen, Text } from '@/components/ui';
import { hatchPet } from '@/features/pet/api';
import { WELCOME_COINS } from '@/features/pet/coins';
import { PetSprite } from '@/features/pet/PetSprite';
import { petNameSchema, type PetNameValues } from '@/lib/schemas';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { spacing } from '@/theme';

/** Shown once, to anyone without a Pip: choose its name. The welcome coins come with it. */
export default function NamePipScreen() {
  const uid = useAuthStore((s) => s.user?.uid);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<PetNameValues>({
    resolver: zodResolver(petNameSchema),
    defaultValues: { name: 'Pip' },
  });
  const name = useWatch({ control, name: 'name' });

  const submit = handleSubmit(async (values) => {
    if (!uid) return;
    try {
      // The root layout sees the new Pip and moves on to its screen.
      await hatchPet(uid, values.name);
    } catch {
      showError('Could not hatch Pip', 'Check your connection and try again.');
    }
  });

  return (
    <Screen centered>
      <View style={styles.center}>
        <PetSprite name={name.trim() || 'Pip'} stage="baby" mood="happy" size={220} />
      </View>
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          Meet your Pip
        </Text>
        <Text color="textSecondary">
          Pip is your training buddy. It grows as you level up, and you look after it with coins you
          earn from workouts and quests. Choose a name. You can change it later.
        </Text>
      </View>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Input
            label="Pip's name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={32}
            selectTextOnFocus
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />
      <Button title="Hatch Pip" onPress={() => void submit()} loading={isSubmitting} />
      <Text variant="caption" color="textSecondary">
        {`You start with ${WELCOME_COINS} coins for a first meal.`}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
});
