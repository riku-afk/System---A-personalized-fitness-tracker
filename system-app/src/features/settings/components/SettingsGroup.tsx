import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Glyph, Text, Toggle } from '@/components/ui';
import { fontFamilies, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** Height of a one-line row. */
const ROW_HEIGHT = 54;

/** A titled list of rows separated by hairlines: "Appearance", "Training"... */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text variant="eyebrow" color="textSecondary" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {rows.map((row, index) => (
          <View
            key={index}
            style={index > 0 && { borderTopColor: colors.border, borderTopWidth: 1 }}
          >
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Padded room inside a group for content that is not one line: a control, a notice. */
export function SettingsBlock({ children }: { children: ReactNode }) {
  return <View style={styles.block}>{children}</View>;
}

/** A row's title with a small line under it. */
function RowText({ title, caption }: { title: string; caption?: string }) {
  return (
    <View style={styles.rowText}>
      <Text style={styles.rowTitle}>{title}</Text>
      {caption ? (
        <Text variant="caption" color="textSecondary" style={styles.rowCaption}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/** A row whose title and small line sit on top of a control that needs the full width. */
export function SettingsChoice({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.block}>
      <RowText title={title} caption={caption} />
      {children}
    </View>
  );
}

/** A row with an on/off switch at its end. */
export function SettingsSwitch({
  title,
  caption,
  value,
  disabled,
  onValueChange,
}: {
  title: string;
  caption?: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={[styles.row, caption ? styles.rowWithCaption : null]}>
      <RowText title={title} caption={caption} />
      <Toggle
        accessibilityLabel={title}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
      />
    </View>
  );
}

/** A tappable row: the title, an optional value on the right, and a chevron. */
export function SettingsLink({
  title,
  value,
  caption,
  accessibilityLabel,
  onPress,
}: {
  title: string;
  /** Shown at the end of the row: the current choice, such as Pip's name. */
  value?: string;
  caption?: string;
  /** What a screen reader says when it differs from the title. */
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={value}
      onPress={onPress}
      style={[styles.row, caption ? styles.rowWithCaption : null]}
    >
      <RowText title={title} caption={caption} />
      {value ? (
        <Text color="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      <Glyph name="chevronRight" size={16} color={colors.textSecondary} />
    </PressableScale>
  );
}

/** A row that is a plain label, red for actions like logging out. */
export function SettingsAction({
  title,
  onPress,
  danger = false,
}: {
  title: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={styles.row}
    >
      <Text color={danger ? 'danger' : 'text'} style={[styles.rowTitle, styles.rowText]}>
        {title}
      </Text>
    </PressableScale>
  );
}

/** A row that only reports something: the title, a small line, and a status at the end. */
export function SettingsStatus({
  title,
  caption,
  status,
}: {
  title: string;
  caption?: string;
  status: ReactNode;
}) {
  return (
    <View style={[styles.row, caption ? styles.rowWithCaption : null]}>
      <RowText title={title} caption={caption} />
      {status}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  title: { marginHorizontal: 6 },
  list: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  block: { paddingHorizontal: spacing.lg, paddingVertical: 14, gap: 10 },
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowWithCaption: { paddingVertical: spacing.sm },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15.5, lineHeight: 21, fontFamily: fontFamilies.medium },
  rowCaption: { fontSize: 12.5, lineHeight: 17 },
  value: { fontSize: 14, flexShrink: 1, maxWidth: '45%' },
});
