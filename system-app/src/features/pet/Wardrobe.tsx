import { useRef, useState } from 'react';
import { playSfx } from '@/features/sound/sfx';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, ModalSheet, Text } from '@/components/ui';
import { spacing, radius, useTheme } from '@/theme';
import { buyCosmetic, setEquipped, isPetError } from './api';
import { SLOTS, COSMETICS, cosmeticIds, buyBlock, type CosmeticId } from './cosmetics';
import { PetSprite } from './PetSprite';
import type { PetView } from './usePet';
import { PressableScale } from '@/components/ui/PressableScale';

export function Wardrobe({
  uid,
  view,
  onClose,
}: {
  uid: string;
  view: PetView;
  onClose: () => void;
}) {
  const { pet, stage, mood, coins, level } = view;
  const [selected, select] = useState<CosmeticId>(pet.equipped.face ?? 'glasses');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const pending = useRef(false);
  const { colors } = useTheme();
  const item = COSMETICS[selected],
    slot = item.slot;
  const owned = pet.owned.includes(selected),
    equipped = pet.equipped[slot] === selected;
  const blocked = buyBlock(selected, pet.owned, level, coins);
  const choose = (id: CosmeticId) => {
    select(id);
    setError('');
    setConfirming(false);
  };
  const apply = async () => {
    if (pending.current || (!owned && blocked)) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setConfirming(false);
    try {
      if (owned) await setEquipped(uid, slot, equipped ? null : selected);
      else {
        await buyCosmetic(uid, selected);
        playSfx('coin');
      }
    } catch (e) {
      setError(isPetError(e) ? e.message : 'Could not save. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <ModalSheet title="Wardrobe" visible onClose={onClose} tall>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.preview, { backgroundColor: colors.surfaceAlt }]}>
          <PetSprite
            name={pet.name}
            stage={stage}
            mood={mood}
            size={170}
            equipped={{ ...pet.equipped, [slot]: selected }}
          />
          <Text variant="caption">
            Preview · {coins} coins · Level {level}
          </Text>
        </View>
        <View style={styles.tabs}>
          {SLOTS.map((s) => (
            <Button
              key={s}
              title={s[0].toUpperCase() + s.slice(1)}
              variant={s === slot ? 'primary' : 'secondary'}
              disabled={busy}
              onPress={() =>
                choose(pet.equipped[s] ?? cosmeticIds.find((id) => COSMETICS[id].slot === s)!)
              }
            />
          ))}
        </View>
        {cosmeticIds
          .filter((id) => COSMETICS[id].slot === slot)
          .map((id) => {
            const c = COSMETICS[id];
            const state =
              pet.equipped[slot] === id
                ? 'Equipped'
                : pet.owned.includes(id)
                  ? 'Owned'
                  : buyBlock(id, pet.owned, level, coins);
            return (
              <PressableScale
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: id === selected }}
                disabled={busy}
                onPress={() => choose(id)}
                style={[
                  styles.option,
                  {
                    backgroundColor: colors.surface,
                    borderColor: id === selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text variant="label">{c.label}</Text>
                <Text variant="caption" color="textSecondary">
                  {pet.owned.includes(id)
                    ? state
                    : [`${c.price} coins`, state].filter(Boolean).join(' · ')}
                </Text>
              </PressableScale>
            );
          })}
        <Text>{item.blurb}</Text>
        {error ? (
          <Text color="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {confirming && !owned ? (
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.confirm,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Text variant="label">
              Buy {item.label} for {item.price} coins?
            </Text>
            <Text variant="caption" color="textSecondary">
              You will have {coins - item.price} coins left. Accessories are yours to keep.
            </Text>
            <View style={styles.confirmActions}>
              <View style={styles.confirmButton}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => setConfirming(false)}
                />
              </View>
              <View style={styles.confirmButton}>
                <Button
                  title="Confirm"
                  accessibilityLabel={`Confirm buying ${item.label}`}
                  loading={busy}
                  onPress={() => void apply()}
                />
              </View>
            </View>
          </View>
        ) : (
          <Button
            title={equipped ? 'Unequip' : owned ? 'Equip' : `Buy · ${item.price} coins`}
            accessibilityLabel={`${equipped ? 'Unequip' : owned ? 'Equip' : 'Buy'} ${item.label}`}
            disabled={busy || (!owned && !!blocked)}
            loading={busy}
            onPress={() => (owned ? void apply() : setConfirming(true))}
          />
        )}
      </ScrollView>
    </ModalSheet>
  );
}
const styles = StyleSheet.create({
  body: { gap: spacing.sm, paddingBottom: spacing.lg },
  preview: { alignItems: 'center', borderRadius: radius.lg, paddingBottom: spacing.sm },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  confirm: { gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderRadius: radius.md },
  confirmActions: { flexDirection: 'row', gap: spacing.sm },
  confirmButton: { flex: 1 },
  option: { padding: spacing.md, borderWidth: 1, borderRadius: radius.md, gap: spacing.xs },
});
