import { useRef, useState, type RefObject } from 'react';
import { useSharedValue } from 'react-native-reanimated';

import type { ViewHandle } from '@/components/ui';
import type { PetItem } from '@/features/pet/items';

export interface Zone {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far outside the drop area (dp) a finger still counts as on it: a forgiving target. */
const SLACK = 16;

/** True when the point (window coordinates) is on the zone, give or take `SLACK`. */
export function insideZone(zone: Zone | null, x: number, y: number): boolean {
  if (!zone) return false;
  return (
    x >= zone.x - SLACK &&
    x <= zone.x + zone.width + SLACK &&
    y >= zone.y - SLACK &&
    y <= zone.y + zone.height + SLACK
  );
}

function measure(ref: RefObject<ViewHandle | null>): Promise<Zone | null> {
  return new Promise((resolve) => {
    const node = ref.current;
    if (!node || typeof node.measureInWindow !== 'function') {
      resolve(null);
      return;
    }
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

export interface ItemDrag {
  /** The item being dragged, or null. */
  item: PetItem | null;
  /** The finger is over the drop area. */
  hover: boolean;
  /** Where the dragged item is drawn, relative to the `area` (shared so it follows the finger). */
  x: ReturnType<typeof useSharedValue<number>>;
  y: ReturnType<typeof useSharedValue<number>>;
  begin: (item: PetItem, absoluteX: number, absoluteY: number) => void;
  move: (absoluteX: number, absoluteY: number) => void;
  /** Lets go. Calls `onDrop` when that was over the drop area. */
  end: (absoluteX: number, absoluteY: number) => void;
  /** The gesture was interrupted: put the item back. */
  cancel: () => void;
}

/**
 * Dragging an item from the shelf onto Pip. `target` is what counts as Pip (the scene), `area`
 * is the view the dragged item is drawn in, so its position can be turned into window
 * coordinates and back.
 */
export function useItemDrag({
  target,
  area,
  onDrop,
  onActiveChange,
  onLift,
  onReturn,
}: {
  target: RefObject<ViewHandle | null>;
  area: RefObject<ViewHandle | null>;
  onDrop: (item: PetItem) => void;
  /** True when an item is picked up, false when it is let go or the drag is cancelled. */
  onActiveChange?: (active: boolean) => void;
  /** The item left the shelf under the finger. */
  onLift?: () => void;
  /** The item was let go anywhere but on the target, or the drag was cancelled. */
  onReturn?: () => void;
}): ItemDrag {
  const [item, setItem] = useState<PetItem | null>(null);
  const [hover, setHover] = useState(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const zone = useRef<Zone | null>(null);
  const origin = useRef<Zone | null>(null);
  const over = useRef(false);
  // The gesture callbacks may be a render behind, so the held item is kept here too.
  const held = useRef<PetItem | null>(null);

  const place = (absoluteX: number, absoluteY: number) => {
    x.value = absoluteX - (origin.current?.x ?? 0);
    y.value = absoluteY - (origin.current?.y ?? 0);
  };

  const track = (absoluteX: number, absoluteY: number) => {
    const now = insideZone(zone.current, absoluteX, absoluteY);
    if (now !== over.current) {
      over.current = now;
      setHover(now);
    }
  };

  return {
    item,
    hover,
    x,
    y,
    begin: (picked, absoluteX, absoluteY) => {
      over.current = false;
      setHover(false);
      held.current = picked;
      onActiveChange?.(true);
      onLift?.();
      setItem(picked);
      place(absoluteX, absoluteY);
      // Measured when the drag starts: the screen may have been scrolled since it opened.
      void Promise.all([measure(target), measure(area)]).then(([t, a]) => {
        zone.current = t;
        origin.current = a;
      });
    },
    move: (absoluteX, absoluteY) => {
      place(absoluteX, absoluteY);
      track(absoluteX, absoluteY);
    },
    end: (absoluteX, absoluteY) => {
      const dropped = held.current;
      held.current = null;
      const onPip = insideZone(zone.current, absoluteX, absoluteY);
      over.current = false;
      setHover(false);
      setItem(null);
      onActiveChange?.(false);
      if (dropped && onPip) onDrop(dropped);
      else if (dropped) onReturn?.();
    },
    cancel: () => {
      const wasHeld = held.current !== null;
      held.current = null;
      over.current = false;
      setHover(false);
      setItem(null);
      onActiveChange?.(false);
      if (wasHeld) onReturn?.();
    },
  };
}
