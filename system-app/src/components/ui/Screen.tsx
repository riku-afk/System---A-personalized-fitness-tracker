import {
  createContext,
  useContext,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineNotice } from '@/components/OfflineNotice';
import { useTabBarStore } from '@/store/tabBar';
import { spacing, useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
}

/** What a ref to a `View` holds. */
export type ViewHandle = ComponentRef<typeof View>;

/** What a screen lets its content do with the scroll position. */
export interface ScreenScroll {
  /** The current scroll offset. */
  getOffset: () => number;
  /** Reports where `anchor` sits inside the scrolling content, once it has been laid out. */
  measure: (anchor: RefObject<ViewHandle | null>, onMeasured: (y: number) => void) => void;
  scrollTo: (y: number) => void;
  /**
   * Calls `listener` whenever the scrolling content changes size (a longer or shorter list).
   * Returns a function that stops listening.
   */
  onContentChange: (listener: () => void) => () => void;
}

const NO_SCROLL: ScreenScroll = {
  getOffset: () => 0,
  measure: () => undefined,
  scrollTo: () => undefined,
  onContentChange: () => () => undefined,
};

/** Exported for tests, which stand in for a scrolling Screen. */
export const ScreenScrollContext = createContext<ScreenScroll>(NO_SCROLL);

/** The surrounding Screen's scroll position. Does nothing outside a scrolling Screen. */
export const useScreenScroll = () => useContext(ScreenScrollContext);

/**
 * Gives a ScrollView an API for its content to read and set the scroll position (see
 * `useScreenScroll`). Spread `scrollProps` onto the ScrollView, give it `ref`, and provide
 * `api` through `ScreenScrollContext`. `Screen` does this itself; use it directly only for a
 * screen that lays out its own ScrollView.
 */
export function useScrollKeeper() {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsetRef = useRef(0);
  const [listeners] = useState(() => new Set<() => void>());

  const [api] = useState<ScreenScroll>(() => ({
    getOffset: () => offsetRef.current,
    measure: (anchor, onMeasured) => {
      const scrollView = ref.current;
      const target = anchor.current;
      if (!scrollView || !target) return;
      try {
        target.measureLayout(
          scrollView as unknown as Parameters<ViewHandle['measureLayout']>[0],
          (_x, y) => onMeasured(y),
          () => undefined,
        );
      } catch {
        // Not measurable (for example in tests): leave the scroll position alone.
      }
    },
    scrollTo: (y) => ref.current?.scrollTo({ y: Math.max(0, y), animated: false }),
    onContentChange: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  }));

  const [scrollProps] = useState(() => ({
    scrollEventThrottle: 16,
    onContentSizeChange: () => listeners.forEach((listener) => listener()),
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      offsetRef.current = event.nativeEvent.contentOffset.y;
    },
  }));

  return { ref, api, scrollProps };
}

/** Base screen: safe area, themed background, padding and keyboard handling. */
export function Screen({ children, scroll = true }: ScreenProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const tabBarHeight = useTabBarStore((s) => s.height);
  // 16 dp gutters on small phones, 20 dp from 360 dp wide. Leave room for the floating tab bar.
  const gutter = width >= 360 ? spacing.screen : spacing.lg;
  const contentStyle = {
    padding: gutter,
    gap: spacing.xl,
    paddingBottom: tabBarHeight > 0 ? tabBarHeight + 18 : gutter,
  };
  const { ref: scrollRef, api: scrollApi, scrollProps } = useScrollKeeper();

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <OfflineNotice />
        {scroll ? (
          <ScreenScrollContext.Provider value={scrollApi}>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={contentStyle}
              keyboardShouldPersistTaps="handled"
              {...scrollProps}
            >
              {children}
            </ScrollView>
          </ScreenScrollContext.Provider>
        ) : (
          <View style={[styles.flex, contentStyle]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
