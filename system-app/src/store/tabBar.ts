import { create } from 'zustand';

/**
 * Height of the floating tab bar including the space below it, or 0 while it is
 * hidden (signed out, keyboard open). Screens add it to their bottom padding so
 * the last control can scroll clear of the bar.
 */
interface TabBarState {
  height: number;
  setHeight: (height: number) => void;
}

export const useTabBarStore = create<TabBarState>((set) => ({
  height: 0,
  setHeight: (height) => set({ height }),
}));
