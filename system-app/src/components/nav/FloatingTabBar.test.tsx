import { fireEvent, render, screen } from '@testing-library/react-native';

import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { useTabBarStore } from '@/store/tabBar';

import { FloatingTabBar } from './FloatingTabBar';

jest.mock('@/lib/useKeyboardVisible', () => ({ useKeyboardVisible: jest.fn(() => false) }));
const mockKeyboard = jest.mocked(useKeyboardVisible);

type Props = Parameters<typeof FloatingTabBar>[0];

const NAMES = ['index', 'workouts', 'splits', 'progress', 'settings'];
const TITLES: Record<string, string> = {
  index: 'Home',
  workouts: 'Workouts',
  splits: 'Splits',
  progress: 'Progress',
  settings: 'Settings',
};

function setup(index = 0, defaultPrevented = false) {
  const routes = NAMES.map((name) => ({ key: `${name}-key`, name }));
  const emit = jest.fn(() => ({ defaultPrevented }));
  const navigateToTab = jest.fn();
  const props = {
    state: { index, routes },
    descriptors: Object.fromEntries(
      routes.map((route) => [route.key, { options: { title: TITLES[route.name] } }]),
    ),
    emitter: { emit },
    navigateToTab,
    insets: { top: 0, bottom: 20, left: 0, right: 0 },
  } as unknown as Props;
  return { props, emit, navigateToTab };
}

describe('FloatingTabBar', () => {
  beforeEach(() => {
    mockKeyboard.mockReturnValue(false);
    useTabBarStore.getState().setHeight(0);
  });

  it('shows the five tabs and marks only the current one as selected', async () => {
    await render(<FloatingTabBar {...setup(1).props} />);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: 'Workouts' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Home' })).not.toBeSelected();
  });

  it('emits tabPress and navigates to another tab', async () => {
    const { props, emit, navigateToTab } = setup(0);
    await render(<FloatingTabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    expect(emit).toHaveBeenCalledWith({
      type: 'tabPress',
      target: 'progress-key',
      canPreventDefault: true,
    });
    expect(navigateToTab).toHaveBeenCalledWith('progress-key');
  });

  it('does not navigate when the tab is already selected or the press was prevented', async () => {
    const same = setup(0);
    await render(<FloatingTabBar {...same.props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(same.navigateToTab).not.toHaveBeenCalled();

    const prevented = setup(0, true);
    await render(<FloatingTabBar {...prevented.props} />);
    await fireEvent.press(screen.getAllByRole('tab', { name: 'Splits' })[0]);
    expect(prevented.navigateToTab).not.toHaveBeenCalled();
  });

  it('publishes its height for screens to pad against', async () => {
    await render(<FloatingTabBar {...setup().props} />);
    await fireEvent(screen.getByLabelText('Main navigation').parent!, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 74 } },
    });
    expect(useTabBarStore.getState().height).toBe(74);
  });

  it('hides while the keyboard is open', async () => {
    mockKeyboard.mockReturnValue(true);
    await render(<FloatingTabBar {...setup().props} />);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(useTabBarStore.getState().height).toBe(0);
  });
});
