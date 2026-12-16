import { Image } from 'expo-image';
import type { Tabs } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { useTabBarStore } from '@/store/tabBar';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, number> = {
  index: require('../../../assets/system/navigation/home.png'),
  workouts: require('../../../assets/system/navigation/workouts.png'),
  splits: require('../../../assets/system/navigation/splits.png'),
  progress: require('../../../assets/system/navigation/progress.png'),
  settings: require('../../../assets/system/navigation/settings.png'),
};

/** True when the user asked the OS to reduce transparency (iOS). */
function useReduceTransparency(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let live = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((v) => live && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/**
 * Five-tab capsule floating above the content. The selected tab sits in a tinted
 * pill and is marked selected for assistive technology. Content scrolls behind
 * the bar: screens read its height from `useTabBarStore`.
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { colors, scheme } = useTheme();
  const keyboardVisible = useKeyboardVisible();
  const reduceTransparency = useReduceTransparency();
  const setHeight = useTabBarStore((s) => s.setHeight);

  // Screens stop reserving room when the bar goes away.
  useEffect(() => {
    if (keyboardVisible) setHeight(0);
    return () => setHeight(0);
  }, [keyboardVisible, setHeight]);

  if (keyboardVisible) return null;

  return (
    <View
      pointerEvents="box-none"
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[styles.wrap, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Main navigation"
        style={[
          styles.bar,
          {
            // No blur library: a nearly opaque surface keeps labels readable over content.
            backgroundColor: reduceTransparency ? colors.surface : `${colors.surface}F2`,
            // A soft edge: the shadow, not an outline, lifts the bar off the screen.
            borderColor: `${colors.border}B3`,
            ...(scheme === 'dark' ? DARK_SHADOW : LIGHT_SHADOW),
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const icon = ICONS[route.name];
          if (!icon) return null;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const focused = state.index === index;
          const tint = focused ? colors.primary : colors.textSecondary;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={[styles.tab, focused && { backgroundColor: `${colors.primary}29` }]}
            >
              <Image
                source={icon}
                tintColor={tint}
                contentFit="contain"
                cachePolicy="memory-disk"
                style={styles.icon}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <Text
                variant="caption"
                style={{
                  color: tint,
                  fontSize: 10,
                  lineHeight: 12,
                  fontWeight: focused ? '800' : '600',
                }}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Lighter and wider on a light screen, deeper on a dark one, so both read as raised. */
const LIGHT_SHADOW = {
  shadowColor: '#1B2A1C',
  shadowOpacity: 0.16,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 8 },
} as const;
const DARK_SHADOW = {
  shadowColor: '#000',
  shadowOpacity: 0.55,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
} as const;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: 0 },
  bar: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
    elevation: 8,
  },
  tab: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  icon: { width: 22, height: 22 },
});
