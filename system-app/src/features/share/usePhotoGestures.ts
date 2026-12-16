import { useEffect, useMemo, useRef } from 'react';
import {
  PanResponder,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';

import type { CardShape } from '@/features/share/cardData';
import { moveBy, zoomBy, type Photo, type PhotoView } from '@/features/share/photoFrame';

interface Options {
  /** Gestures only count while the user is adjusting the photo. */
  enabled: boolean;
  photo: Photo | null;
  view: PhotoView;
  shape: CardShape;
  /** Width of the preview on screen, in dp. */
  previewWidth: number;
  onChange: (view: PhotoView) => void;
}

const distance = (event: GestureResponderEvent): number | null => {
  const [a, b] = event.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : null;
};

/**
 * Drag with one finger to move the photo, pinch with two to zoom. Handlers go on a view laid over
 * the preview. The latest props are read through a ref, so the responder is made only once.
 */
export function usePhotoGestures(options: Options) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  // What the gesture started from, so every move is measured from there.
  const base = useRef({
    view: options.view,
    dx: 0,
    dy: 0,
    spread: null as number | null,
    touches: 0,
  });

  return useMemo(() => {
    const rebase = (event: GestureResponderEvent, gesture: PanResponderGestureState) => {
      base.current = {
        view: latest.current.view,
        dx: gesture.dx,
        dy: gesture.dy,
        spread: distance(event),
        touches: event.nativeEvent.touches.length,
      };
    };
    // The refs are only read when a finger moves, never while drawing.
    // eslint-disable-next-line react-hooks/refs
    return PanResponder.create({
      onStartShouldSetPanResponder: () => latest.current.enabled && latest.current.photo !== null,
      onMoveShouldSetPanResponder: () => latest.current.enabled && latest.current.photo !== null,
      // Once the photo is being dragged, a scroll view behind must not take it over.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: rebase,
      onPanResponderMove: (event, gesture) => {
        const { photo, shape, previewWidth, onChange } = latest.current;
        if (!photo) return;
        // A finger was added or lifted: start measuring again from where the photo is now.
        if (event.nativeEvent.touches.length !== base.current.touches) {
          rebase(event, gesture);
          return;
        }
        let next = moveBy(
          photo,
          base.current.view,
          gesture.dx - base.current.dx,
          gesture.dy - base.current.dy,
          previewWidth,
          shape,
        );
        const spread = distance(event);
        if (spread !== null && base.current.spread) {
          next = zoomBy(photo, next, spread / base.current.spread, shape);
        }
        onChange(next);
      },
    }).panHandlers;
  }, []);
}
