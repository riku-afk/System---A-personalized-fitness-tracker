import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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

type ScrollToAnchor = (anchor: RefObject<ViewHandle | null>) => void;

const ScreenScrollContext = createContext<ScrollToAnchor>(() => undefined);

/** Scrolls the surrounding Screen so `anchor` is at the top. Does nothing outside a scrolling Screen. */
export const useScreenScroll = () => useContext(ScreenScrollContext);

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
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const scrollToAnchor = useCallback<ScrollToAnchor>((anchor) => {
    const scrollView = scrollRef.current;
    const target = anchor.current;
    if (!scrollView || !target) return;
    try {
      target.measureLayout(
        scrollView as unknown as Parameters<ViewHandle['measureLayout']>[0],
        (_x, y) => scrollView.scrollTo({ y: Math.max(0, y - spacing.lg), animated: false }),
        () => undefined,
      );
    } catch {
      // Not measurable (for example in tests): leave the scroll position alone.
    }
  }, []);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <OfflineNotice />
        {scroll ? (
          <ScreenScrollContext.Provider value={scrollToAnchor}>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={contentStyle}
              keyboardShouldPersistTaps="handled"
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
