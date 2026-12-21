/**
 * Motion tuning for the app. Times are in milliseconds, distances in dp.
 * Change a number here to change the feel everywhere it is used.
 *
 * Only transforms and opacity are animated, on the UI thread. The system "reduce motion"
 * setting turns the animations off by itself (Reanimated's default).
 */
export const motion = {
  /** Buttons, toggles and rows while a finger is down. */
  press: {
    /** Small controls. */
    scale: 0.97,
    /** Wide rows and cards, where 0.97 would move the edges too far. */
    scaleWide: 0.985,
    /** From this width (dp) a pressable counts as wide. */
    wideFrom: 240,
    inMs: 120,
    outMs: 160,
  },
  /** Ticking a set: the tick pops and the "done" colour fades in. */
  tick: { popScale: 1.14, popInMs: 70, popOutMs: 110, fadeMs: 160 },
  /** Moving between screens. */
  screen: {
    /** A screen arriving (a push, or a tab shown for the first time): fade in and rise a little. */
    ms: 200,
    rise: 8,
    /** Switching tabs: the old one slides and fades out as the new one slides in. */
    tabMs: 240,
  },
  /** Sheets and dialogs. They spring in without bouncing and ease out faster than they came. */
  modal: {
    damping: 20,
    stiffness: 200,
    exitMs: 180,
    /** A dialog starts this size and grows to full size. */
    dialogFrom: 0.96,
  },
  /** A list item arriving: fades in and rises a little, each one a beat after the last. */
  enter: { ms: 220, rise: 10, staggerMs: 40, maxStaggered: 8 },
  /** The set table fading in as an exercise card opens. */
  body: { ms: 200, rise: 8 },
  /** The rest timer arriving under the list. */
  rest: { ms: 200, rise: 12 },
} as const;
