import { format } from 'date-fns';

import { formatMuscles } from '@/features/plan/exercises';
import type { Session } from '@/features/sessions/logic';
import { MUSCLE_IDS, type MuscleId } from '@/lib/muscles';

/**
 * Everything the share card shows, worked out from a saved workout and the profile. Pure, so the
 * wording and the show/hide toggles are tested without drawing anything.
 */

export type CardTemplate = 'summary' | 'minimal' | 'muscles';
export type CardShape = 'story' | 'post' | 'square';
export type CardBackground = 'photo' | 'dark' | 'light' | 'lime';
export type CardField = 'duration' | 'volume' | 'sets' | 'xp' | 'level' | 'streak' | 'username';

export const CARD_TEMPLATES: readonly CardTemplate[] = ['summary', 'minimal', 'muscles'];
export const CARD_SHAPES: readonly CardShape[] = ['story', 'post', 'square'];
export const CARD_BACKGROUNDS: readonly CardBackground[] = ['photo', 'dark', 'light', 'lime'];
export const CARD_FIELDS: readonly CardField[] = [
  'duration',
  'volume',
  'sets',
  'xp',
  'level',
  'streak',
  'username',
];

export interface CardOptions {
  template: CardTemplate;
  shape: CardShape;
  background: CardBackground;
  /** Transparent PNG with no background, to lay over the user's own picture. */
  sticker: boolean;
  show: Record<CardField, boolean>;
}

export const DEFAULT_CARD_OPTIONS: CardOptions = {
  template: 'summary',
  shape: 'story',
  background: 'dark',
  sticker: false,
  // The username is off by default: nobody should post their name by accident.
  show: {
    duration: true,
    volume: true,
    sets: true,
    xp: true,
    level: true,
    streak: true,
    username: false,
  },
};

/** Height divided by width of each shape. */
export const SHAPE_RATIO: Record<CardShape, number> = {
  story: 16 / 9,
  post: 5 / 4,
  square: 1,
};

/** Width of the file that is shared, in pixels. The height follows the shape. */
export const EXPORT_WIDTH = 1080;

export type StatId = 'duration' | 'volume' | 'sets' | 'xp' | 'level' | 'streak';

export interface CardStat {
  id: StatId;
  label: string;
  /** The big number, such as "3,140" or "1h 02m". */
  value: string;
  /** A small word after the number, such as "kg" or "days". */
  unit?: string;
}

/** "42 min" or "1h 02m", short enough for a big number. */
export function cardDuration(seconds: number): Pick<CardStat, 'value' | 'unit'> {
  const minutes = Math.max(0, Math.round(seconds / 60));
  if (minutes < 60) return { value: String(minutes), unit: 'min' };
  return { value: `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` };
}

/** A stat as one phrase, for screen readers and tests: "Volume 3,140 kg". */
export function statText(stat: CardStat): string {
  return `${stat.label} ${stat.value}${stat.unit ? ` ${stat.unit}` : ''}`;
}

export interface CardData {
  title: string;
  /** "Monday, 14 December". */
  date: string;
  /** The numbers to show, in a fixed order, minus anything switched off or not worth showing. */
  stats: CardStat[];
  /** The one big number of the Minimal layout. */
  headline: CardStat | null;
  /** Muscles the workout trained (primary), in body order. */
  muscles: MuscleId[];
  /** Muscle names for the Muscles layout. */
  muscleNames: string;
  username: string | null;
  /** One sentence for screen readers. */
  summary: string;
}

export interface CardProfile {
  username: string;
  level: number;
  streak: { current: number };
}

export interface CardContext {
  /** The workout is on this device but Firestore has not confirmed it, so its XP is not final. */
  waiting?: boolean;
}

export function buildCardData(
  session: Session,
  profile: CardProfile | null,
  options: Pick<CardOptions, 'show'>,
  context: CardContext = {},
): CardData {
  const { show } = options;
  const seconds = Math.max(0, (session.endedAt - session.startedAt) / 1000);
  const days = profile?.streak.current ?? 0;

  const all: (CardStat | null)[] = [
    show.duration ? { id: 'duration', label: 'Time', ...cardDuration(seconds) } : null,
    show.volume && session.totalVolume > 0
      ? {
          id: 'volume',
          label: 'Volume',
          value: Math.round(session.totalVolume).toLocaleString('en-US'),
          unit: 'kg',
        }
      : null,
    show.sets ? { id: 'sets', label: 'Sets', value: String(session.totalSets) } : null,
    show.xp && !context.waiting && session.xpEarned > 0
      ? { id: 'xp', label: 'XP earned', value: `+${session.xpEarned}` }
      : null,
    show.level && profile ? { id: 'level', label: 'Level', value: String(profile.level) } : null,
    show.streak && days > 0
      ? { id: 'streak', label: 'Streak', value: String(days), unit: days === 1 ? 'day' : 'days' }
      : null,
  ];
  const stats = all.filter((stat): stat is CardStat => stat !== null);

  const muscles = MUSCLE_IDS.filter((muscle) =>
    session.exercises.some((e) => e.primaryMuscles.includes(muscle)),
  );
  const username = show.username && profile ? profile.username : null;
  const date = format(session.startedAt, 'EEEE, d MMMM');
  const headline = stats.find((s) => s.id === 'volume') ?? stats[0] ?? null;

  const facts = stats.map(statText).join(', ');
  const summary = [
    `Workout card: ${session.title}, ${date}.`,
    facts ? `${facts}.` : '',
    username ? `By ${username}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    title: session.title,
    date,
    stats,
    headline,
    muscles,
    muscleNames: formatMuscles(muscles),
    username,
    summary,
  };
}
