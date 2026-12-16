import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Body, { type ExtendedBodyPart } from 'react-native-body-highlighter';

import { Pip } from '@/components/Pip';
import {
  DEFAULT_PHOTO_VIEW,
  photoPlacement,
  type Photo,
  type PhotoView,
} from '@/features/share/photoFrame';
import {
  SHAPE_RATIO,
  type CardBackground,
  type CardData,
  type CardOptions,
  type CardShape,
  type CardStat,
} from '@/features/share/cardData';
import { muscleSlug, type MuscleId } from '@/lib/muscles';
import type { Sex } from '@/lib/schemas';
import { darkPalette, featurePanel, lightPalette } from '@/theme';

/**
 * The picture that is shared. It is drawn at a fixed design width of 360 and every size is scaled
 * by `width / 360`, so the preview on screen and the exported file look the same. It has its own
 * colors per background (not the app theme), so a card never changes with light or dark mode.
 */

export const DESIGN_WIDTH = 360;

interface CardColors {
  background: string;
  text: string;
  muted: string;
  accent: string;
  /** Behind each number tile. */
  panel: string;
  /** Idle muscles on the body diagram. */
  idle: string;
}

const COLORS: Record<CardBackground | 'sticker', CardColors> = {
  dark: {
    background: darkPalette.background,
    text: '#F4F8EB',
    muted: '#A9B8A5',
    accent: featurePanel.background,
    panel: 'rgba(255,255,255,0.07)',
    idle: darkPalette.muscleIdle,
  },
  light: {
    background: lightPalette.background,
    text: lightPalette.text,
    muted: lightPalette.textSecondary,
    accent: lightPalette.primary,
    panel: 'rgba(24,35,25,0.06)',
    idle: lightPalette.muscleIdle,
  },
  lime: {
    background: featurePanel.background,
    text: featurePanel.text,
    muted: featurePanel.textSecondary,
    accent: featurePanel.action,
    panel: 'rgba(23,33,13,0.1)',
    idle: 'rgba(23,33,13,0.18)',
  },
  // On a photo the text is white, with a dark scrim behind it.
  photo: {
    background: darkPalette.background,
    text: '#FFFFFF',
    muted: 'rgba(255,255,255,0.82)',
    accent: featurePanel.background,
    panel: 'rgba(0,0,0,0.32)',
    idle: 'rgba(255,255,255,0.28)',
  },
  sticker: {
    background: 'transparent',
    text: '#FFFFFF',
    muted: 'rgba(255,255,255,0.88)',
    accent: featurePanel.background,
    panel: 'rgba(0,0,0,0.38)',
    idle: 'rgba(255,255,255,0.34)',
  },
};

const PRIMARY_MUSCLE = lightPalette.musclePrimary;

// Design-unit budget of the Muscles layout (see `bodyScale`).
const PAD = 24;
const HEADER = 56;
const FOOTER = 44;
const GAP = 12;
const STATS_ROW = 54;
const BODY_HEIGHT = 400;
const MAX_BODY_SCALE = 0.7;
const INNER_WIDTH = DESIGN_WIDTH - 2 * PAD;
/** Cell padding (4 + 4) and tile padding (12 + 12) around a number in the summary grid. */
const TILE_SPACE = 32;
const HEADLINE_SIZE: Record<CardShape, number> = { story: 80, post: 72, square: 60 };

/**
 * Font size that keeps a number and its unit inside `available` design units of width. Text
 * cannot be measured before it is drawn (and "shrink to fit" is missing on the web), so this
 * estimates the width from the characters: digits are about 0.6 of the font size wide.
 */
function fitSize(stat: CardStat, available: number, max: number): number {
  const width = stat.value.length * 0.6 + (stat.unit ? (stat.unit.length + 1) * 0.3 : 0);
  return Math.max(14, Math.min(max, Math.floor(available / width)));
}

/** Design height of the whole card. */
export function cardHeight(shape: CardShape): number {
  return DESIGN_WIDTH * SHAPE_RATIO[shape];
}

/** Scale of the body diagrams so both fit above the numbers, whatever the shape. */
export function bodyScale(shape: CardShape): number {
  const room = cardHeight(shape) - 2 * PAD - HEADER - FOOTER - 2 * GAP - STATS_ROW;
  return Math.min(MAX_BODY_SCALE, room / BODY_HEIGHT);
}

function highlights(muscles: readonly MuscleId[], side: 'front' | 'back'): ExtendedBodyPart[] {
  const slugs = new Set<NonNullable<ExtendedBodyPart['slug']>>();
  for (const id of muscles) {
    const slug = muscleSlug(id, side);
    if (slug) slugs.add(slug);
  }
  return [...slugs].map((slug) => ({ slug, intensity: 1 }));
}

export interface ShareCardProps {
  data: CardData;
  options: CardOptions;
  /** Width on screen in dp. The height follows the shape. */
  width: number;
  /** The picked picture, used when the background is `photo`. */
  photo?: Photo | null;
  /** How the picture is moved and zoomed. Defaults to covering the card. */
  photoView?: PhotoView;
  sex: Sex;
}

export function ShareCard({ data, options, width, photo, photoView, sex }: ShareCardProps) {
  const { template, shape, background, sticker } = options;
  const u = width / DESIGN_WIDTH;
  const colors = COLORS[sticker ? 'sticker' : background];
  const usePhoto = !sticker && background === 'photo' && Boolean(photo);
  const shadow: TextStyle | undefined = sticker
    ? {
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowRadius: 6 * u,
        textShadowOffset: { width: 0, height: 1 * u },
      }
    : undefined;

  const text = (size: number, weight: TextStyle['fontWeight'], color: string): TextStyle => ({
    fontSize: size * u,
    lineHeight: size * 1.18 * u,
    fontWeight: weight,
    color,
    fontVariant: ['tabular-nums'],
    ...shadow,
  });

  const eyebrow = (color: string): TextStyle => ({
    ...text(11, '700', color),
    letterSpacing: 1 * u,
    textTransform: 'uppercase',
  });

  /** A number with its small unit, sized so it fits `available` design units of width. */
  const value = (stat: CardStat, available: number, max: number, color: string) => {
    const size = fitSize(stat, available, max);
    return (
      <Text style={text(size, '800', color)} numberOfLines={1}>
        {stat.value}
        {stat.unit ? (
          <Text style={text(size * 0.5, '700', colors.muted)}>{` ${stat.unit}`}</Text>
        ) : null}
      </Text>
    );
  };

  const tile = (stat: CardStat, available: number, max: number, key: string) => (
    <View key={key} style={[styles.tile, tileStyle(u, colors.panel)]}>
      <Text style={eyebrow(colors.muted)} numberOfLines={1}>
        {stat.label}
      </Text>
      {value(stat, available, max, colors.text)}
    </View>
  );

  const { stats, headline } = data;
  const cols = stats.length > 4 && shape !== 'story' ? 3 : 2;
  const rest = stats.filter((s) => s !== headline);

  let body: ReactNode;
  if (template === 'minimal') {
    body = (
      <View style={styles.minimal}>
        {headline ? (
          <>
            <Text style={eyebrow(colors.accent)}>{headline.label}</Text>
            {value(headline, INNER_WIDTH, HEADLINE_SIZE[shape], colors.text)}
          </>
        ) : null}
        <View style={[styles.minimalRow, { gap: 18 * u, marginTop: 14 * u }]}>
          {rest.map((s) => (
            <View key={s.id}>
              <Text style={eyebrow(colors.muted)}>{s.label}</Text>
              {value(s, 70, 19, colors.text)}
            </View>
          ))}
        </View>
      </View>
    );
  } else if (template === 'muscles') {
    const scale = bodyScale(shape) * u;
    const common = {
      colors: [PRIMARY_MUSCLE],
      gender: sex,
      scale,
      border: 'none',
      defaultFill: colors.idle,
    } as const;
    body = (
      <View style={styles.musclesBody}>
        <View
          style={[styles.bodies, { gap: 10 * u }]}
          accessibilityLabel={`Muscles trained: ${data.muscleNames || 'none'}`}
        >
          <Body {...common} side="front" data={highlights(data.muscles, 'front')} />
          <Body {...common} side="back" data={highlights(data.muscles, 'back')} />
        </View>
        <View style={[styles.minimalRow, { gap: 16 * u, marginTop: 8 * u }]}>
          {stats.slice(0, 4).map((s) => (
            <View key={s.id}>
              <Text style={eyebrow(colors.muted)}>{s.label}</Text>
              {value(s, 70, 18, colors.text)}
            </View>
          ))}
        </View>
      </View>
    );
  } else {
    body = (
      <View style={styles.summary}>
        <View style={styles.grid}>
          {stats.map((s) => (
            <View key={s.id} style={{ width: `${100 / cols}%`, padding: 4 * u }}>
              {tile(s, INNER_WIDTH / cols - TILE_SPACE, cols === 3 ? 24 : 34, s.id)}
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      collapsable={false}
      accessible
      accessibilityRole="image"
      accessibilityLabel={data.summary}
      style={{
        width,
        height: cardHeight(shape) * u,
        backgroundColor: colors.background,
        overflow: 'hidden',
      }}
    >
      {usePhoto ? (
        <>
          {photo ? <PlacedPhoto photo={photo} view={photoView} shape={shape} u={u} /> : null}
          <LinearGradient
            colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.7)']}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}

      <View style={{ flex: 1, padding: PAD * u, gap: GAP * u }}>
        <View style={{ minHeight: HEADER * u }}>
          <Text style={eyebrow(colors.accent)} numberOfLines={1}>
            {data.date}
          </Text>
          <Text
            style={text(template === 'muscles' ? 26 : 30, '800', colors.text)}
            numberOfLines={template === 'summary' ? 2 : 1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {data.title}
          </Text>
        </View>

        <View style={styles.flex}>{body}</View>

        <View style={[styles.footer, { height: FOOTER * u, gap: 10 * u }]}>
          <Pip pose="celebrate" height={FOOTER * u} />
          <View style={styles.flex}>
            {data.username ? (
              <Text style={text(15, '700', colors.text)} numberOfLines={1}>
                {data.username}
              </Text>
            ) : null}
            <Text style={eyebrow(colors.muted)} numberOfLines={1}>
              Logged with System
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/** The photo at the size and place the user chose. Anything outside the card is cut off. */
function PlacedPhoto({
  photo,
  view,
  shape,
  u,
}: {
  photo: Photo;
  view: PhotoView | undefined;
  shape: CardShape;
  u: number;
}) {
  const { width, height, left, top } = photoPlacement(photo, view ?? DEFAULT_PHOTO_VIEW, shape);
  return (
    <Image
      source={{ uri: photo.uri }}
      cachePolicy="memory"
      contentFit="fill"
      style={{
        position: 'absolute',
        width: width * u,
        height: height * u,
        left: left * u,
        top: top * u,
      }}
    />
  );
}

function tileStyle(u: number, panel: string) {
  return { backgroundColor: panel, borderRadius: 14 * u, padding: 12 * u };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tile: { gap: 2 },
  summary: { flex: 1, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  minimal: { flex: 1, justifyContent: 'flex-end' },
  minimalRow: { flexDirection: 'row', flexWrap: 'wrap' },
  musclesBody: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bodies: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center' },
});
