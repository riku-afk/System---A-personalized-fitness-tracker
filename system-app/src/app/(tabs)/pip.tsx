import { BundledImage } from '@/components/BundledImage';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { Button, Card, Glyph, IconButton, Screen, Text, type ViewHandle } from '@/components/ui';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { isPetError, updatePetMeta, giveItem } from '@/features/pet/api';
import { CareGuide } from '@/features/pet/CareGuide';
import { nextHint } from '@/features/pet/guideContent';
import { CoinPop } from '@/features/pet/CoinPop';
import { ITEMS, type ItemId, type PetItem } from '@/features/pet/items';
import { ItemSheet } from '@/features/pet/ItemSheet';
import { ItemShelf } from '@/features/pet/ItemShelf';
import {
  canUseItem,
  FULL_FROM,
  nextStage,
  STAGE_FROM_LEVEL,
  type PetMood,
  type PetStage,
} from '@/features/pet/pet';
import { PipHabitatBackground } from '@/features/pet/PipHabitat';
import { Wardrobe } from '@/features/pet/Wardrobe';
import { PetSprite, type PetAction } from '@/features/pet/PetSprite';
import { usePet } from '@/features/pet/usePet';
import { playSfx, sfxForItem } from '@/features/sound/sfx';
import { useGoBack } from '@/lib/useGoBack';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { featurePanel, radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../assets/system/pet';

const MOOD_LABEL: Record<PetMood, string> = {
  happy: 'Happy',
  neutral: 'Neutral',
  hungry: 'Hungry',
  sad: 'Sad',
};

const STAGE_LABEL: Record<PetStage, string> = {
  baby: 'Baby',
  child: 'Child',
  teen: 'Teen',
  adult: 'Adult',
};

/** What the scene's top meters take up, so Pip stands clear of them. */
const METERS_CLEARANCE = 84;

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
  const { height, width } = useWindowDimensions();
  const spriteSize = Math.min(224, Math.max(100, Math.round(height * 0.24)), width * 0.62);
  const { colors } = useTheme();
  const goBack = useGoBack('/');
  const focused = useIsFocused();
  const uid = useAuthStore((s) => s.user?.uid);
  const view = usePet();

  const [wardrobe, setWardrobe] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideAt, setGuideAt] = useState(0);
  const [guideDismissed, setGuideDismissed] = useState(false);
  const [selected, setSelected] = useState<ItemId | null>(null);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<PetAction | null>(null);
  const [pop, setPop] = useState({ id: 0, text: '' });
  const counter = useRef(0);
  const sceneRef = useRef<ViewHandle>(null);
  // A dragged item is over Pip.
  const [over, setOver] = useState(false);

  // Pip grows up while this screen is open: flash and pop. Not on first open.
  const [seenStage, setSeenStage] = useState(view?.stage);
  const [growKey, setGrowKey] = useState(0);
  if (view && seenStage !== view.stage) {
    setSeenStage(view.stage);
    if (seenStage) setGrowKey((k) => k + 1);
  }

  // Pip grew up while this screen was open.
  useEffect(() => {
    if (growKey > 0) playSfx('grow');
  }, [growKey]);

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
      playSfx(sfxForItem(chosen.kind));
      // The coins leave a moment after the treat lands.
      setTimeout(() => playSfx('coin', { volume: 0.7 }), 450);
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
        <View style={styles.title}>
          <Text variant="title" accessibilityRole="header" numberOfLines={1}>
            {pet.name}
          </Text>
          <Text variant="caption" color="textSecondary">
            {STAGE_LABEL[stage]}
          </Text>
        </View>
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

      <View ref={sceneRef} collapsable={false}>
        <Card
          style={[
            styles.panel,
            styles.scene,
            over && { borderColor: colors.primary, borderWidth: 3 },
          ]}
        >
          <PipHabitatBackground now={now} />
          <View style={[styles.stage, { minHeight: spriteSize + METERS_CLEARANCE + spacing.xl }]}>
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
          <View
            style={[
              styles.meters,
              { backgroundColor: `${colors.surface}E6`, borderColor: colors.border },
            ]}
          >
            <Need label="Fullness" value={fullness} />
            <Need label="Happiness" value={happiness} />
          </View>
          <View style={[styles.badge, { backgroundColor: colors.surface }]}>
            <Text
              variant="label"
              accessibilityLiveRegion="polite"
              accessibilityLabel={`${pet.name} feels ${mood}`}
            >
              {MOOD_LABEL[mood]}
            </Text>
          </View>
        </Card>
      </View>
      <View style={styles.grow}>
        <Text variant="caption" color="textSecondary" style={styles.growText}>
          <Text variant="caption" style={styles.growStage}>
            {STAGE_LABEL[stage]}
          </Text>
          {upcoming ? ` · grows up at level ${STAGE_FROM_LEVEL[upcoming]}` : ' · fully grown'}
        </Text>
        {upcoming ? (
          <View style={styles.growBar}>
            <ProgressBar
              value={level - STAGE_FROM_LEVEL[stage]}
              goal={STAGE_FROM_LEVEL[upcoming] - STAGE_FROM_LEVEL[stage]}
              accessibilityLabel={`Level ${level} of ${STAGE_FROM_LEVEL[upcoming]} for ${STAGE_LABEL[upcoming]}`}
            />
          </View>
        ) : null}
        <Text variant="caption" color="textSecondary">{`Lv ${level}`}</Text>
      </View>

      <ItemShelf
        pet={pet}
        coins={coins}
        now={now}
        busy={busy}
        target={sceneRef}
        onDetails={(each) => setSelected(each.id)}
        onGive={(each) => void give(each)}
        onHoverChange={setOver}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Wardrobe"
        onPress={() => setWardrobe(true)}
      >
        <Card style={styles.wardrobe}>
          <Text variant="label" style={styles.wardrobeText}>
            Wardrobe
          </Text>
          <Glyph name="chevronRight" size={16} color={colors.textSecondary} />
        </Card>
      </Pressable>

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
  scene: { overflow: 'hidden', padding: 0 },
  stage: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: METERS_CLEARANCE },
  badge: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  meters: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  need: { flexGrow: 1, flexBasis: 110, gap: spacing.xs },
  needTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
  },
  grow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  growText: { flexShrink: 1 },
  growStage: { fontWeight: '700' },
  growBar: { flex: 1, maxWidth: 120 },
  wardrobeText: { flex: 1 },
  wardrobe: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
