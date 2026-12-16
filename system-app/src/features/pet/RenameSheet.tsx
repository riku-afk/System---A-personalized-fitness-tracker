import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button, Input, ModalSheet } from '@/components/ui';
import { petNameSchema, type PetNameValues } from '@/lib/schemas';
import { spacing } from '@/theme';

/** Asks for a new name for Pip. The caller does the saving. */
export function RenameSheet({
  visible,
  current,
  onSave,
  onClose,
}: {
  visible: boolean;
  current: string;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <ModalSheet visible={visible} title="Rename Pip" onClose={onClose}>
      {visible ? <RenameForm current={current} onSave={onSave} /> : null}
    </ModalSheet>
  );
}

function RenameForm({
  current,
  onSave,
}: {
  current: string;
  onSave: (name: string) => Promise<void>;
}) {
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<PetNameValues>({
    resolver: zodResolver(petNameSchema),
    defaultValues: { name: current },
  });
  const submit = handleSubmit(async ({ name }) => onSave(name));

  return (
    <View style={{ gap: spacing.md }}>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Input
            label="Name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={32}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />
      <Button title="Save name" onPress={() => void submit()} loading={isSubmitting} />
    </View>
  );
}
