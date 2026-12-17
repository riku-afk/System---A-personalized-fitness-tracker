import { BundledImage } from '@/components/BundledImage';
import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { Button, Card, IconButton, Screen, Text } from '@/components/ui';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { isPetError, updatePetMeta, giveItem } from '@/features/pet/api';
import { CareGuide } from '@/features/pet/CareGuide';
import { nextHint } from '@/features/pet/guideContent';
import { CoinPop } from '@/features/pet/CoinPop';
import { effectText, ITEMS, type ItemId, type PetItem } from '@/features/pet/items';
import { ItemSheet } from '@/features/pet/ItemSheet';
import {
  canUseItem,
  FULL_FROM,
  nextStage,
  STAGE_FROM_LEVEL,
  type PetMood,
} from '@/features/pet/pet';
import { PipHabitatBackground } from '@/features/pet/PipHabitat';
import { Wardrobe } from '@/features/pet/Wardrobe';
import { PetSprite, type PetAction } from '@/features/pet/PetSprite';
import { useSystemReduceMotion } from '@/features/pet/useReduceMotion';
import { usePet } from '@/features/pet/usePet';
import { useGoBack } from '@/lib/useGoBack';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { usePetMotionStore } from '@/store/petMotion';
import { featurePanel, radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../assets/system/pet';

const MOOD_LABEL: Record<PetMood, string> = {
  happy: 'Happy',
  neutral: 'Neutral',
  hungry: 'Hungry',
  sad: 'Sad',
};

function Need({ label, value }: { label: string; value: number }) {
  const note = value >= FULL_FROM ? 'Full' : value < 35 ? 'Low' : '';
  return (
    <View style={styles.need}>
      <View style={styles.needTop}>
        <Text variant="caption">{label}</Text>
        <Text variant="caption" color={note === 'Low' ? 'danger' : 'textSecondary'}>
          {value}%{note ? ` · ${note}` : ''}
        </Text>
      </View>
      <ProgressBar
        value={value}
        goal={100}
        accessibilityLabel={`${label} ${value} out of 100`}
        tone={label === 'Happiness' ? 'primary' : 'success'}
      />
    </View>
  );
}

export default function PipScreen() {
  return (
    <Screen>
      <PipContent />
    </Screen>
  );
}

function PipContent() {
  const { height, width, fontScale } = useWindowDimensions();
  const spriteSize = Math.min(224, Math.max(100, Math.round(height * 0.24)), width * 0.62);
  const { colors } = useTheme();
  const goBack = useGoBack('/');
  const focused = useIsFocused();
  const uid = useAuthStore((s) => s.user?.uid);
  const view = usePet();
  const systemReduce = useSystemReduceMotion();
  const alwaysAnimate = usePetMotionStore((s) => s.alwaysAnimate);
  const setAlwaysAnimate = usePetMotionStore((s) => s.setAlwaysAnimate);

  const [wardrobe, setWardrobe] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideAt, setGuideAt] = useState(0);
  const [guideDismissed, setGuideDismissed] = useState(false);
  const [selected, setSelected] = useState<ItemId | null>(null);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<PetAction | null>(null);
  const [pop, setPop] = useState({ id: 0, text: '' });
  const counter = useRef(0);

  // Pip grows up while this screen is open: flash and pop. Not on first open.
  const [seenStage, setSeenStage] = useState(view?.stage);
  const [growKey, setGrowKey] = useState(0);
  if (view && seenStage !== view.stage) {
    setSeenStage(view.stage);
    if (seenStage) setGrowKey((k) => k + 1);
  }

  if (!view || !uid) {
    // Pip is picked before the app opens; this only shows for a moment while the profile loads.
    return (
      <>
        <Text color="textSecondary">Pip is on its way.</Text>
      </>
    );
  }

  const { pet, stage, mood, fullness, happiness, coins, level, now } = view;
  const upcoming = nextStage(stage);
  const showGuide = !pet.guideSeen && !guideDismissed;
  const hint = nextHint(pet, mood, coins);
  const item = selected ? (ITEMS.find((i) => i.id === selected) ?? null) : null;

  const openGuide = (at = 0) => {
    setGuideAt(at);
    setGuideOpen(true);
  };
  const closeGuide = () => {
    setGuideOpen(false);
    setGuideDismissed(true);
    if (!pet.guideSeen) void updatePetMeta(uid, { guideSeen: true }).catch(() => undefined);
  };

  const give = async (chosen: PetItem) => {
    setBusy(true);
    try {
      await giveItem(uid, chosen.id);
      counter.current += 1;
      setAction({ id: counter.current, item: chosen.id });
      setPop({ id: counter.current, text: `-${chosen.price}` });
      setSelected(null);
      AccessibilityInfo.announceForAccessibility(`${pet.name} enjoyed the ${chosen.label}`);
    } catch (error) {
      if (isPetError(error) && error.code === 'blocked') {
        showError('Not now', error.message);
      } else {
        showError('Could not do that', 'Check your connection and try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const dismissHint = () => {
    if (hint) void updatePetMeta(uid, { hints: [...pet.hints, hint.id] }).catch(() => undefined);
  };

  return (
    <>
      <View style={styles.header}>
        <IconButton icon="back" label="Back" variant="plain" size={26} onPress={goBack} />
        <Text variant="title" accessibilityRole="header" style={styles.title} numberOfLines={1}>
          {pet.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${coins} coins. What are coins for?`}
          onPress={() => openGuide(2)}
          style={[
            styles.balance,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <BundledImage source={petArt.currency.coin} style={styles.coin} contentFit="contain" />
          <Text variant="label">{coins}</Text>
        </Pressable>
        <IconButton
          icon="help"
          label="How to look after Pip"
          variant="plain"
          size={26}
          onPress={() => openGuide(0)}
        />
      </View>

      <Card style={[styles.panel, styles.scene]}>
        <PipHabitatBackground now={now} />
        <View style={[styles.meters, { backgroundColor: colors.surface }]}>
          <Need label="Fullness" value={fullness} />
          <Need label="Happiness" value={happiness} />
        </View>
        <View style={styles.stage}>
          <View style={[styles.badge, { backgroundColor: colors.surface }]}>
            <Text
              variant="label"
              accessibilityLiveRegion="polite"
              accessibilityLabel={`${pet.name} feels ${mood}`}
            >
              {MOOD_LABEL[mood]}
            </Text>
          </View>
          <Svg
            pointerEvents="none"
            accessible={false}
            width={spriteSize * (stage === 'adult' ? 0.46 : 0.32)}
            height={spriteSize * 0.08}
            viewBox="0 0 100 20"
            preserveAspectRatio="none"
            style={{ position: 'absolute', bottom: spriteSize * 0.02 }}
          >
            <Defs>
              <RadialGradient id="groundShade" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={featurePanel.text} stopOpacity={0.54} />
                <Stop offset="1" stopColor={featurePanel.text} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx="50" cy="10" rx="50" ry="10" fill="url(#groundShade)" />
          </Svg>
          <PetSprite
            name={pet.name}
            stage={stage}
            mood={mood}
            size={spriteSize}
            action={action}
            growKey={growKey}
            equipped={pet.equipped}
            interactive
            paused={wardrobe || !focused || guideOpen || showGuide || selected !== null}
          />
          <CoinPop id={pop.id} text={pop.text} />
        </View>
      </Card>
      <Text variant="caption" color="textSecondary" style={styles.center}>
        {stage[0].toUpperCase() + stage.slice(1)}
        {upcoming
          ? ` · grows up at level ${STAGE_FROM_LEVEL[upcoming]} (you are level ${level})`
          : ' · fully grown'}
      </Text>

      <Card style={styles.panel}>
        <Text variant="heading" accessibilityRole="header">
          Shop
        </Text>
        <Button title="Wardrobe" variant="secondary" onPress={() => setWardrobe(true)} />
        <ScrollView
          horizontal
          directionalLockEnabled
          showsHorizontalScrollIndicator
          contentContainerStyle={styles.shelf}
        >
          {ITEMS.map((each) => {
            const block = canUseItem(each, pet, coins, now);
            return (
              <Card
                key={each.id}
                style={[
                  styles.tile,
                  { width: 136 * Math.max(1, fontScale), backgroundColor: colors.surfaceAlt },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${each.label}. ${effectText(each)}. ${each.price} coins. Details`}
                  onPress={() => setSelected(each.id)}
                  style={styles.tileMain}
                >
                  <BundledImage
                    source={petArt.items[each.id]}
                    style={styles.itemImage}
                    contentFit="contain"
                  />
                  <Text variant="label" style={styles.center}>
                    {each.label}
                  </Text>
                  <Text variant="caption" color="textSecondary" style={styles.center}>
                    {each.price} coins
                  </Text>
                  <Text
                    variant="caption"
                    color={block.ok ? 'textSecondary' : 'danger'}
                    style={styles.center}
                  >
                    {block.ok
                      ? effectText(each)
                          .replace('Fills ', '+')
                          .replace(" of Pip's hunger", ' fullness')
                          .replace('Adds ', '+')
                      : block.reason}
                  </Text>
                </Pressable>
                <Button
                  title="Give"
                  disabled={!block.ok || busy}
                  onPress={() => void give(each)}
                  accessibilityLabel={`Give ${each.label} to ${pet.name} for ${each.price} coins`}
                />
              </Card>
            );
          })}
        </ScrollView>
      </Card>

      {systemReduce ? (
        <Card>
          <Text color="textSecondary">
            {alwaysAnimate
              ? 'Your phone asks for less motion, but ' + pet.name + ' is set to keep moving.'
              : 'Your phone asks for less motion, so ' + pet.name + ' stays still.'}
          </Text>
          <Button
            title={alwaysAnimate ? 'Follow my phone setting' : 'Let ' + pet.name + ' move anyway'}
            variant="secondary"
            onPress={() => setAlwaysAnimate(!alwaysAnimate)}
          />
        </Card>
      ) : null}

      {hint ? (
        <Card>
          <Text>{hint.text}</Text>
          <Button title="Got it" variant="secondary" onPress={dismissHint} />
        </Card>
      ) : null}

      {wardrobe && <Wardrobe uid={uid} view={view} onClose={() => setWardrobe(false)} />}
      <CareGuide
        visible={guideOpen || showGuide}
        name={pet.name}
        stage={stage}
        startAt={guideOpen ? guideAt : 0}
        onClose={closeGuide}
      />
      <ItemSheet
        item={item}
        petName={pet.name}
        block={item ? canUseItem(item, pet, coins, now) : { ok: true }}
        busy={busy}
        onUse={() => item && void give(item)}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: 18,
    borderWidth: 1,
  },
  coin: { width: 20, height: 20 },
  panel: { padding: spacing.md },
  stage: { alignItems: 'center', gap: spacing.xs },
  scene: { overflow: 'hidden' },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  meters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  need: { flexGrow: 1, flexBasis: 110, gap: spacing.xs },
  needTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
  },
  shelf: { gap: spacing.sm, paddingBottom: spacing.xs },
  tile: { justifyContent: 'space-between', gap: spacing.sm, padding: spacing.sm },
  tileMain: { alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  itemImage: { width: 38, height: 38 },
});
