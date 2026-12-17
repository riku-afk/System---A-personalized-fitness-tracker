import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Pagination } from './Pagination';
import { ScreenScrollContext, type ScreenScroll } from './Screen';

describe('Pagination', () => {
  it('renders nothing for a single page', async () => {
    await render(<Pagination page={1} pageCount={1} onChange={jest.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the page and goes to the previous and next page', async () => {
    const onChange = jest.fn();
    await render(<Pagination page={2} pageCount={3} onChange={onChange} noun="workouts" />);
    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Previous page of workouts' }));
    expect(onChange).toHaveBeenLastCalledWith(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Next page of workouts' }));
    expect(onChange).toHaveBeenLastCalledWith(3);
  });

  it('disables Previous on the first page and Next on the last', async () => {
    const { rerender } = await render(<Pagination page={1} pageCount={2} onChange={jest.fn()} />);
    expect(screen.getByRole('button', { name: /^Previous page/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Next page/ })).not.toBeDisabled();

    await rerender(<Pagination page={2} pageCount={2} onChange={jest.fn()} />);
    expect(screen.getByRole('button', { name: /^Next page/ })).toBeDisabled();
  });

  describe('keeps the controls where they were after changing page', () => {
    // A stand-in for a scrolling Screen: the controls sit at `y`, the user is scrolled to `offset`.
    const setup = () => {
      const state = { y: 500, offset: 300 };
      const scrollTo = jest.fn();
      const listeners = new Set<() => void>();
      const api: ScreenScroll = {
        getOffset: () => state.offset,
        measure: (_anchor, onMeasured) => onMeasured(state.y),
        scrollTo,
        getMetrics: () => ({ offset: state.offset, viewport: 800, content: 3000 }),
        onScroll: () => () => undefined,
        setScrollLocked: () => undefined,
        onContentChange: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
      };
      const ui = (
        <ScreenScrollContext.Provider value={api}>
          <Pagination page={1} pageCount={3} onChange={jest.fn()} />
        </ScreenScrollContext.Provider>
      );
      // The first layout, and later the list changing height.
      const layout = () => fireEvent(screen.getByTestId('pagination'), 'layout', {});
      const contentChanged = async () => {
        await act(async () => listeners.forEach((l) => l()));
      };
      return { state, scrollTo, ui, layout, contentChanged };
    };

    it('scrolls by as much as the controls moved', async () => {
      const { state, scrollTo, ui, layout, contentChanged } = setup();
      await render(ui);
      await layout(); // first layout: the controls are at 500
      await fireEvent.press(screen.getByRole('button', { name: /^Next page/ }));

      state.y = 560; // the new page is 60 taller
      await contentChanged();
      expect(scrollTo).toHaveBeenCalledWith(360);
    });

    it('follows a shorter page too', async () => {
      const { state, scrollTo, ui, layout, contentChanged } = setup();
      await render(ui);
      await layout();
      await fireEvent.press(screen.getByRole('button', { name: /^Next page/ }));

      state.y = 430;
      await contentChanged();
      expect(scrollTo).toHaveBeenCalledWith(230);
    });

    it('leaves the scroll alone when the controls did not move', async () => {
      const { scrollTo, ui, layout, contentChanged } = setup();
      await render(ui);
      await layout();
      await fireEvent.press(screen.getByRole('button', { name: /^Next page/ }));
      await contentChanged();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('does not scroll when the layout changes for another reason', async () => {
      const { state, scrollTo, ui, layout, contentChanged } = setup();
      await render(ui);
      await layout();
      state.y = 700; // for example a banner appeared above
      await contentChanged();
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });
});
