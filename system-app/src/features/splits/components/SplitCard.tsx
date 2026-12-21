import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import { VoteButtons } from '@/features/splits/components/VoteButtons';
import { formatSummary, summarizeSplit, type VoteValue } from '@/features/splits/logic';
import { DAY_KEYS, DAY_LABELS } from '@/lib/dates';
import type { SplitDays } from '@/lib/schemas';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface SplitCardProps {
  name: string;
  description: string;
  days: SplitDays;
  /** "by someone" line. Omit for built-in presets. */
  author?: string;
  tags?: readonly string[];
  /** The weekly plan is this split right now. */
  inUse?: boolean;
  /** Vote controls. Omit for presets and private splits. */
  voting?: {
    score: number;
    vote: VoteValue;
    onVote: (next: VoteValue) => void;
    disabled?: boolean;
    disabledHint?: string;
  };
  onPress: () => void;
}

/** One row in the Presets / Community / Mine lists. */
export function SplitCard({
  name,
  description,
  days,
  author,
  tags,
  inUse = false,
  voting,
  onPress,
}: SplitCardProps) {
  const { colors } = useTheme();
  const summary = summarizeSplit(days);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${name}${inUse ? ', in use' : ''}. ${formatSummary(summary)}`}
          onPress={onPress}
          style={styles.main}
        >
          {inUse ? (
            <View style={[styles.inUse, { backgroundColor: colors.primarySoft }]}>
              <Glyph name="check" size={12} color={colors.primary} />
              <Text variant="eyebrow" style={{ color: colors.primary }}>
                In use
              </Text>
            </View>
          ) : null}
          {tags && tags.length > 0 ? (
            <Text variant="eyebrow" color="textSecondary">
              {tags.join(' · ')}
            </Text>
          ) : null}
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          {author ? (
            <Text variant="caption" color="textSecondary">
              by {author}
            </Text>
          ) : null}
          {description ? (
            <Text color="textSecondary" numberOfLines={2} style={styles.description}>
              {description}
            </Text>
          ) : null}
        </PressableScale>
        {voting ? <VoteButtons {...voting} /> : null}
      </View>

      {/* The same card again as one big target: the week at a glance, and where it leads. */}
      <PressableScale
        onPress={onPress}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={styles.glance}
      >
        <View style={styles.cells}>
          {DAY_KEYS.map((key) => (
            <Text
              key={key}
              variant="eyebrow"
              color="textSecondary"
              style={styles.letter}
              numberOfLines={1}
            >
              {DAY_LABELS[key].short.charAt(0)}
            </Text>
          ))}
        </View>
        <View style={styles.cells}>
          {DAY_KEYS.map((key) => {
            const day = days[key];
            const training = day && !day.restDay;
            return (
              <View
                key={key}
                style={[
                  styles.cell,
                  { backgroundColor: training ? colors.primarySoft : colors.surfaceAlt },
                ]}
              >
                <Text
                  variant="caption"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.cellText,
                    { color: training ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {training ? day.title.slice(0, 4) : '–'}
                </Text>
              </View>
            );
          })}
        </View>
        <View style={styles.foot}>
          <Text variant="caption" color="textSecondary">
            {`${summary.trainingDays} ${summary.trainingDays === 1 ? 'day' : 'days'} a week`}
          </Text>
          <View style={styles.preview}>
            <Text variant="caption" color="textSecondary">
              Preview
            </Text>
            <Glyph name="chevronRight" size={12} color={colors.textSecondary} />
          </View>
        </View>
      </PressableScale>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg, padding: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  main: { flex: 1, minWidth: 0, gap: spacing.xs },
  inUse: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  name: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  description: { fontSize: 13.5, lineHeight: 19 },
  glance: { gap: 5 },
  cells: { flexDirection: 'row', gap: 6 },
  letter: { flex: 1, textAlign: 'center', fontSize: 9.5, letterSpacing: 0 },
  cell: {
    flex: 1,
    height: 34,
    borderRadius: radius.md - 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  cellText: { fontWeight: '800', fontSize: 12 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
