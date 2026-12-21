import { BundledImage } from '@/components/BundledImage';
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
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineNotice } from '@/components/OfflineNotice';
import { RiseIn } from '@/components/ui/RiseIn';
import { useTabBarStore } from '@/store/tabBar';
import { motion } from '@/theme/motion';
import { spacing, useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
  /** Center the content in the available safe area when it fits. */
  centered?: boolean;
  /** Optional bundled artwork behind the entire page. */
  backgroundImage?: number;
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
  /** The scroll offset, the visible height and the content height (0 until laid out). */
  getMetrics: () => ScrollMetrics;
  /** Calls `listener` on every scroll. Returns a function that stops listening. */
  onScroll: (listener: () => void) => () => void;
  /** Stops the page from scrolling (true) or lets it scroll again (false), e.g. during a drag. */
  setScrollLocked: (locked: boolean) => void;
}

export interface ScrollMetrics {
  offset: number;
  viewport: number;
  content: number;
}

const NO_SCROLL: ScreenScroll = {
  getOffset: () => 0,
  measure: () => undefined,
  scrollTo: () => undefined,
  onContentChange: () => () => undefined,
  getMetrics: () => ({ offset: 0, viewport: 0, content: 0 }),
  onScroll: () => () => undefined,
  setScrollLocked: () => undefined,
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
  const viewportRef = useRef(0);
  const contentRef = useRef(0);
  const [listeners] = useState(() => new Set<() => void>());
  const [scrollListeners] = useState(() => new Set<() => void>());
  const [locked, setLocked] = useState(false);

  const [api] = useState<ScreenScroll>(() => ({
    setScrollLocked: setLocked,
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
    getMetrics: () => ({
      offset: offsetRef.current,
      viewport: viewportRef.current,
      content: contentRef.current,
    }),
    onScroll: (listener) => {
      scrollListeners.add(listener);
      return () => {
        scrollListeners.delete(listener);
      };
    },
    onContentChange: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  }));

  const [scrollProps] = useState(() => ({
    scrollEventThrottle: 16,
    onLayout: (event: LayoutChangeEvent) => {
      viewportRef.current = event.nativeEvent.layout.height;
      scrollListeners.forEach((listener) => listener());
    },
    onContentSizeChange: (_width: number, height: number) => {
      contentRef.current = height;
      listeners.forEach((listener) => listener());
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      offsetRef.current = contentOffset.y;
      // Scroll events carry the sizes too, which keeps them right if a layout event was missed.
      if (contentSize) contentRef.current = contentSize.height;
      if (layoutMeasurement) viewportRef.current = layoutMeasurement.height;
      scrollListeners.forEach((listener) => listener());
    },
  }));

  return { ref, api, scrollProps: { ...scrollProps, scrollEnabled: !locked } };
}

/** Base screen: safe area, themed background, padding and keyboard handling. */
export function Screen({
  children,
  scroll = true,
  centered = false,
  backgroundImage,
}: ScreenProps) {
  const { colors, scheme } = useTheme();
  const { width } = useWindowDimensions();
  const tabBarHeight = useTabBarStore((s) => s.height);
  const dockHeight = useTabBarStore((s) => s.dockHeight);
  // 16 dp gutters on small phones, 20 dp from 360 dp wide. Leave room for the floating tab bar.
  const gutter = width >= 360 ? spacing.screen : spacing.lg;
  const contentStyle = {
    padding: gutter,
    gap: spacing.xl,
    paddingBottom: tabBarHeight > 0 ? tabBarHeight + dockHeight + 18 : gutter,
  };
  const { ref: scrollRef, api: scrollApi, scrollProps } = useScrollKeeper();

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      {backgroundImage !== undefined && (
        <BundledImage
          source={backgroundImage}
          contentFit="cover"
          style={[StyleSheet.absoluteFill, scheme === 'dark' && styles.dimArtwork]}
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      )}
      {/* Every screen eases in when it opens. On the web, where stacks do not animate, this is the push. */}
      <RiseIn rise={motion.screen.rise} ms={motion.screen.ms} style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <OfflineNotice />
          {scroll ? (
            <ScreenScrollContext.Provider value={scrollApi}>
              <ScrollView
                ref={scrollRef}
                contentContainerStyle={[contentStyle, centered && styles.centered]}
                keyboardShouldPersistTaps="handled"
                {...scrollProps}
              >
                {children}
              </ScrollView>
            </ScreenScrollContext.Provider>
          ) : (
            <View style={[styles.flex, contentStyle, centered && styles.centered]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </RiseIn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dimArtwork: { opacity: 0.55 },
  centered: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
});
