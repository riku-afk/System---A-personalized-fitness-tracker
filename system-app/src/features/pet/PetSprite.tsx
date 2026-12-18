import { BundledImage } from '@/components/BundledImage';
import { playSfx, sfxForMood } from '@/features/sound/sfx';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  ReducedMotionConfig,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { getItem, type ItemId, type ItemKind } from '@/features/pet/items';
import { Accessories, outfitDescription } from './Accessories';
import { EMPTY_OUTFIT, type Outfit } from './cosmetics';
import { PetFace, mouthHeight } from './PetFace';
import { useReduceMotion } from '@/features/pet/useReduceMotion';
import { usePetMotionStore } from '@/store/petMotion';
import { useTheme } from '@/theme';
import { petArt, petArtLabel, type PetMood, type PetStage } from '../../../assets/system/pet';

/** Something done to Pip. A new `id` plays the motion again, even for the same item. */
export interface PetAction {
  id: number;
  item: ItemId;
}

export interface PetSpriteProps {
  name: string;
  stage: PetStage;
  mood: PetMood;
  /** Width and height in dp. */
  size?: number;
  /** The last thing the user did: feeding, playing or grooming. */
  action?: PetAction | null;
  /** Changes when Pip has just grown up; plays the flash and pop. */
  growKey?: number;
  /** Stops the idle motion, e.g. while the screen is not in front. */
  paused?: boolean;
  interactive?: boolean;
  equipped?: Outfit;
}

const MOTION_FOR_KIND: Record<ItemKind, number> = { food: 0, play: 1, care: 2 };
/** Used instead of the above when the phone asks for less motion: the item just fades in and out. */
const MOTION_FADE = 3;

const FADE_MS = 300;
/**
 * Reanimated skips animations by itself when the phone asks for less motion. The fades below are
 * what "less motion" is meant to leave, so they opt out of that.
 */
const FADES_STAY = { reduceMotion: ReduceMotion.Never } as const;

/**
 * Pip, drawn from the stage and mood artwork and moved in code: it breathes, bounces when happy,
 * wobbles when hungry and droops when sad, and reacts to food, toys and grooming. Moods change
 * with a cross-fade. With "reduce motion" on, nothing moves: changes are only fades.
 */
export function PetSprite({
  name,
  stage,
  mood,
  size = 220,
  action = null,
  growKey = 0,
  paused = false,
  interactive = false,
  equipped = EMPTY_OUTFIT,
}: PetSpriteProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const alwaysAnimate = usePetMotionStore((s) => s.alwaysAnimate);
  const appActive = useAppActive();
  const still = reduceMotion || paused || !appActive;

  const [reaction, setReaction] = useState<'tap' | 'hold' | null>(null);
  const [blinking, setBlinking] = useState(false);
  const [feedingFace, setFeedingFace] = useState<'bite' | 'satisfied' | null>(null);
  const actionId = action?.id ?? null;
  const [finishedAction, setFinishedAction] = useState<number | null>(null);
  const itemPlaying = actionId !== null && actionId !== finishedAction && !paused && appActive;
  if (actionId !== finishedAction && (paused || !appActive)) setFinishedAction(actionId);
  if (reaction && (paused || !appActive || itemPlaying)) setReaction(null);
  const lean = useSharedValue(0);
  const touchHop = useSharedValue(0);
  const direction = useRef(1);
  const resting = !still && !reaction && !itemPlaying;

  useEffect(() => {
    if (!resting || mood === 'happy') return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          setBlinking(true);
          timer = setTimeout(() => {
            setBlinking(false);
            schedule();
          }, 145);
        },
        2300 + Math.random() * 3200,
      );
    };
    schedule();
    return () => {
      clearTimeout(timer);
      setBlinking(false);
    };
  }, [resting, mood]);

  useEffect(() => {
    if (!reaction) return;
    const hold = reaction === 'hold';
    const strength = hold ? 4 : { happy: 8, neutral: 5, hungry: 6, sad: 3 }[mood];
    const duration = mood === 'sad' ? 360 : 170;
    if (!still) {
      lean.value = withDelay(
        mood === 'sad' ? 140 : 0,
        withTiming(direction.current * strength, { duration }),
      );
      if (!hold && mood === 'happy') {
        touchHop.value = withSequence(
          withTiming(-0.18, { duration: 85 }),
          withTiming(1, { duration: 160 }),
          withTiming(0, { duration: 200 }),
        );
      }
    }
    const timer = hold
      ? undefined
      : setTimeout(() => setReaction(null), duration + (mood === 'sad' ? 330 : 220));
    return () => {
      clearTimeout(timer);
      lean.value = withTiming(0, { duration: still ? 0 : 180 });
      touchHop.value = withTiming(0, { duration: still ? 0 : 140 });
    };
  }, [reaction, mood, still, lean, touchHop]);

  // The picture on show, and the one it is fading away from.
  const [layers, setLayers] = useState<{ now: Look; before: Look | null }>({
    now: { stage, mood },
    before: null,
  });
  if (layers.now.stage !== stage || layers.now.mood !== mood) {
    setLayers({ now: { stage, mood }, before: layers.now });
  }

  const fade = useSharedValue(1);
  const breathe = useSharedValue(0);
  const bounce = useSharedValue(0);
  const wobble = useSharedValue(0);
  const droop = useSharedValue(0);
  const chomp = useSharedValue(0);
  const hop = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const pop = useSharedValue(0);
  const flash = useSharedValue(0);
  const itemT = useSharedValue(0);
  const motion = useSharedValue(0);

  // Cross-fade to the new picture, then drop the old one.
  const { now } = layers;
  useEffect(() => {
    fade.value = 0;
    fade.value = withTiming(1, { duration: FADE_MS, ...FADES_STAY });
    const timer = setTimeout(() => setLayers((l) => ({ ...l, before: null })), FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [now, fade]);

  // The idle motion for the mood.
  useEffect(() => {
    for (const value of [breathe, bounce, wobble]) {
      cancelAnimation(value);
      value.value = 0;
    }
    droop.value = withTiming(mood === 'sad' ? 1 : 0, { duration: reduceMotion ? 0 : 600 });
    if (!resting) return;
    breathe.value = withRepeat(
      withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    if (mood === 'happy') {
      bounce.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 240, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) }),
          withDelay(1100, withTiming(0, { duration: 1 })),
        ),
        -1,
      );
    }
    if (mood === 'hungry') {
      wobble.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 200 }),
          withTiming(-1, { duration: 400 }),
          withTiming(0, { duration: 200 }),
          withDelay(1500, withTiming(0, { duration: 1 })),
        ),
        -1,
      );
    }
    return () => {
      for (const value of [breathe, bounce, wobble]) cancelAnimation(value);
    };
  }, [mood, resting, reduceMotion, breathe, bounce, wobble, droop]);

  // Food, toys and grooming.
  const actionItem = action?.item ?? null;
  useEffect(() => {
    if (!itemPlaying || actionItem === null) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const stop = () => {
      timers.forEach(clearTimeout);
      setFeedingFace(null);
      for (const value of [itemT, chomp, hop, wiggle]) {
        cancelAnimation(value);
        value.value = 0;
      }
    };
    const kind = getItem(actionItem).kind;
    for (const value of [itemT, chomp, hop, wiggle]) {
      cancelAnimation(value);
      value.value = 0;
    }
    if (reduceMotion) {
      motion.value = MOTION_FADE;
      itemT.value = withTiming(1, { duration: 900, ...FADES_STAY });
      after(900, () => setFinishedAction(actionId));
      return stop;
    }
    after(1540, () => {
      setFinishedAction(actionId);
      setFeedingFace(null);
    });
    motion.value = MOTION_FOR_KIND[kind];
    if (kind === 'food') {
      for (const ms of [680, 900, 1120]) {
        after(ms, () => setFeedingFace('bite'));
        after(ms + 115, () => setFeedingFace(null));
      }
      after(1280, () => setFeedingFace('satisfied'));
      itemT.value = withTiming(1, {
        duration: actionItem === 'oats' ? 1380 : 800,
        easing: Easing.in(Easing.quad),
      });
      chomp.value = withDelay(
        720,
        withSequence(
          withTiming(1, { duration: 110 }),
          withTiming(0, { duration: 110 }),
          withTiming(1, { duration: 110 }),
          withTiming(0, { duration: 110 }),
          withTiming(1, { duration: 110 }),
          withTiming(0, { duration: 140 }),
        ),
      );
    } else if (kind === 'play') {
      itemT.value = withTiming(1, { duration: 1400, easing: Easing.linear });
      hop.value = withDelay(
        250,
        withSequence(
          withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }),
          withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }),
        ),
      );
    } else {
      itemT.value = withTiming(1, { duration: 1300, easing: Easing.linear });
      wiggle.value = withDelay(
        150,
        withSequence(
          withTiming(1, { duration: 150 }),
          withTiming(-1, { duration: 300 }),
          withTiming(1, { duration: 300 }),
          withTiming(-1, { duration: 300 }),
          withTiming(0, { duration: 150 }),
        ),
      );
    }
    return stop;
  }, [actionId, actionItem, itemPlaying, reduceMotion, itemT, chomp, hop, wiggle, motion]);

  // Growing up: a flash of light and a pop.
  useEffect(() => {
    if (growKey === 0) return;
    flash.value = 0;
    flash.value = withSequence(
      withTiming(1, { duration: reduceMotion ? 200 : 250, ...FADES_STAY }),
      withTiming(0, { duration: reduceMotion ? 400 : 700, ...FADES_STAY }),
    );
    if (reduceMotion) return;
    pop.value = 0;
    pop.value = withSequence(
      withTiming(1, { duration: 250, easing: Easing.out(Easing.back(2)) }),
      withTiming(0, { duration: 350 }),
    );
  }, [growKey, reduceMotion, flash, pop]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: lean.value * size * 0.004 },
      {
        translateY:
          -touchHop.value * size * 0.075 +
          -bounce.value * size * 0.05 -
          hop.value * size * 0.12 +
          droop.value * size * 0.02,
      },
      { rotate: `${lean.value + wobble.value * 3 + wiggle.value * 4}deg` },
      {
        scaleY:
          1 + breathe.value * 0.025 - droop.value * 0.04 - chomp.value * 0.06 + pop.value * 0.1,
      },
      { scaleX: 1 - breathe.value * 0.01 + droop.value * 0.015 + pop.value * 0.1 },
    ],
  }));

  const nowStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const beforeStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.value }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.value * 0.45,
    transform: [{ scale: 0.8 + flash.value * 0.35 }],
  }));

  const mouthY = mouthHeight(stage, mood);
  const itemStyle = useAnimatedStyle(() => {
    const t = itemT.value;
    const kind = motion.value;
    if (kind === MOTION_FADE) {
      return { opacity: t <= 0 ? 0 : Math.sin(t * Math.PI), transform: [{ scale: 1 }] };
    }
    if (kind === 0 && actionItem === 'oats') {
      return {
        opacity: interpolate(t, [0, 0.08, 0.88, 1], [0, 1, 1, 0]),
        transform: [{ translateY: size * (mouthY - 0.19) }, { scale: 0.65 }],
      };
    }
    if (kind === 0) {
      // Food drops towards Pip's mouth and shrinks away as it is eaten.
      return {
        opacity: t <= 0 ? 0 : interpolate(t, [0, 0.05, 0.8, 1], [0, 1, 1, 0]),
        transform: [
          { translateY: interpolate(t, [0, 1], [-size * 0.1, size * (mouthY - 0.27)]) },
          { scale: interpolate(t, [0, 0.6, 1], [1, 1, 0.35]) },
        ],
      };
    }
    if (kind === 1) {
      // The ball arcs across in three bounces.
      return {
        opacity: t <= 0 ? 0 : interpolate(t, [0, 0.05, 0.92, 1], [0, 1, 1, 0]),
        transform: [
          { translateX: interpolate(t, [0, 1], [-size * 0.42, size * 0.42]) },
          { translateY: size * 0.15 - Math.abs(Math.sin(t * Math.PI * 3)) * size * 0.3 },
          { rotate: `${t * 720}deg` },
        ],
      };
    }
    // The brush or towel sweeps across Pip's shell.
    return {
      opacity: t <= 0 ? 0 : interpolate(t, [0, 0.1, 0.9, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: Math.sin(t * Math.PI * 6) * size * 0.2 },
        { translateY: -size * 0.05 },
        { rotate: `${Math.sin(t * Math.PI * 6) * 12}deg` },
      ],
    };
  });

  const wearing = outfitDescription(equipped);
  const label = petArtLabel(name, stage, mood) + (wearing ? `, wearing ${wearing}` : '');
  const dim = { width: size, height: size };
  return (
    <View
      accessible={!interactive}
      accessibilityRole={interactive ? undefined : 'image'}
      accessibilityLabel={interactive ? undefined : label}
      style={dim}
    >
      {/* Reanimated skips animations on its own while the phone asks for less motion. */}
      {alwaysAnimate ? <ReducedMotionConfig mode={ReduceMotion.Never} /> : null}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.flash,
          { backgroundColor: colors.primary, borderRadius: size / 2 },
          dim,
          flashStyle,
        ]}
      />
      <Animated.View style={[dim, styles.body, bodyStyle]}>
        {layers.before ? (
          <Animated.View style={[StyleSheet.absoluteFill, beforeStyle]}>
            <BundledImage
              source={petArt[layers.before.stage][layers.before.mood]}
              style={dim}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
            <Accessories {...layers.before} size={size} outfit={equipped} />
          </Animated.View>
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, nowStyle]}>
          <BundledImage
            source={petArt[now.stage][now.mood]}
            style={dim}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <PetFace
            stage={now.stage}
            mood={now.mood}
            size={size}
            closed={
              blinking ||
              reaction === 'hold' ||
              (reduceMotion && reaction === 'tap') ||
              feedingFace === 'satisfied'
            }
            chewing={feedingFace === 'bite'}
          />
          <Accessories {...now} size={size} outfit={equipped} />
        </Animated.View>
      </Animated.View>
      {actionItem ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.item,
            { left: size * 0.35, top: size * 0.12, width: size * 0.3 },
            itemStyle,
          ]}
        >
          <BundledImage
            source={petArt.items[actionItem]}
            style={{ width: size * 0.3, height: size * 0.3 }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      ) : null}
      {interactive && (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint="Tap to say hello, or touch and hold to pet."
          disabled={paused || !appActive || itemPlaying}
          onPressIn={(event) => {
            direction.current = event.nativeEvent.locationX < size / 2 ? -1 : 1;
          }}
          onLongPress={() => {
            setReaction('hold');
            playSfx('pip-happy', { volume: 0.7 });
          }}
          onPressOut={() => setReaction((current) => (current === 'hold' ? null : current))}
          onPress={() => {
            setReaction((current) => current ?? 'tap');
            playSfx(sfxForMood(mood));
          }}
        />
      )}
    </View>
  );
}

interface Look {
  stage: PetStage;
  mood: PetMood;
}

/** False while the app is in the background, so nothing keeps animating out of sight. */
function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state !== 'background'),
    );
    return () => subscription.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  // Moves about Pip's feet, so it squashes and leans from the ground up.
  body: { transformOrigin: 'bottom' },
  flash: { position: 'absolute' },
  item: { position: 'absolute' },
});
