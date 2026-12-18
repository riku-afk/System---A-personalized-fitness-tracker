import { act, renderHook } from '@testing-library/react-native';

import type { ViewHandle } from '@/components/ui';

import { ITEMS } from './items';
import { insideZone, useItemDrag } from './useItemDrag';

const zone = { x: 100, y: 100, width: 200, height: 200 };

/** A view that reports where it is in the window. */
const at = (z: { x: number; y: number; width: number; height: number }) =>
  ({
    current: {
      measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) =>
        done(z.x, z.y, z.width, z.height),
    },
  }) as unknown as { current: ViewHandle };

describe('insideZone', () => {
  it('is true on the zone and a little around it, false further away', () => {
    expect(insideZone(zone, 200, 200)).toBe(true);
    expect(insideZone(zone, 90, 200)).toBe(true);
    expect(insideZone(zone, 60, 200)).toBe(false);
    expect(insideZone(zone, 200, 400)).toBe(false);
  });

  it('is false when the zone is not known', () => {
    expect(insideZone(null, 0, 0)).toBe(false);
  });
});

describe('useItemDrag', () => {
  const onActiveChange = jest.fn();
  beforeEach(() => onActiveChange.mockClear());
  const setup = async () => {
    const onDrop = jest.fn();
    const view = await renderHook(() =>
      useItemDrag({
        onActiveChange,
        target: at(zone),
        area: at({ x: 0, y: 50, width: 400, height: 200 }),
        onDrop,
      }),
    );
    return { onDrop, view };
  };

  it('gives the item when it is let go over the target', async () => {
    const { onDrop, view } = await setup();
    await act(async () => view.result.current.begin(ITEMS[0], 40, 500));
    expect(view.result.current.item).toBe(ITEMS[0]);
    expect(view.result.current.hover).toBe(false);

    await act(async () => view.result.current.move(200, 200));
    expect(view.result.current.hover).toBe(true);

    await act(async () => view.result.current.end(200, 200));
    expect(onDrop).toHaveBeenCalledWith(ITEMS[0]);
    expect(view.result.current.item).toBeNull();
    expect(view.result.current.hover).toBe(false);
  });

  it('puts the item back when it is let go anywhere else', async () => {
    const { onDrop, view } = await setup();
    await act(async () => view.result.current.begin(ITEMS[1], 40, 500));
    await act(async () => view.result.current.move(40, 480));
    await act(async () => view.result.current.end(40, 480));
    expect(onDrop).not.toHaveBeenCalled();
    expect(view.result.current.item).toBeNull();
  });

  it('puts the item back when the gesture is cancelled', async () => {
    const { onDrop, view } = await setup();
    await act(async () => view.result.current.begin(ITEMS[0], 200, 200));
    await act(async () => view.result.current.cancel());
    await act(async () => view.result.current.end(200, 200));
    expect(onDrop).not.toHaveBeenCalled();
    expect(view.result.current.item).toBeNull();
  });

  it('plays a sound when an item is lifted, and another when it goes back', async () => {
    const onLift = jest.fn();
    const onReturn = jest.fn();
    const onDrop = jest.fn();
    const view = await renderHook(() =>
      useItemDrag({
        target: at(zone),
        area: at({ x: 0, y: 50, width: 400, height: 200 }),
        onDrop,
        onLift,
        onReturn,
      }),
    );
    await act(async () => view.result.current.begin(ITEMS[0], 40, 500));
    expect(onLift).toHaveBeenCalledTimes(1);
    await act(async () => view.result.current.end(40, 500));
    expect(onReturn).toHaveBeenCalledTimes(1);

    // Dropped on Pip: the item is given, which has its own sound, so nothing goes "back".
    await act(async () => view.result.current.begin(ITEMS[0], 200, 200));
    await act(async () => view.result.current.end(200, 200));
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onReturn).toHaveBeenCalledTimes(1);
  });

  it('tells the screen to stop scrolling while an item is held', async () => {
    const { view } = await setup();
    await act(async () => view.result.current.begin(ITEMS[0], 40, 500));
    expect(onActiveChange).toHaveBeenLastCalledWith(true);
    await act(async () => view.result.current.end(40, 500));
    expect(onActiveChange).toHaveBeenLastCalledWith(false);

    await act(async () => view.result.current.begin(ITEMS[0], 40, 500));
    await act(async () => view.result.current.cancel());
    expect(onActiveChange).toHaveBeenLastCalledWith(false);
  });
});
