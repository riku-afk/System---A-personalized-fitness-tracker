import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Href } from 'expo-router';

import { BackButton } from '@/components/nav/BackButton';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockStackIndex = 1;

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
  }),
  useNavigation: () => ({ getState: () => ({ index: mockStackIndex }) }),
}));

const fallback = '/workouts' as Href;

beforeEach(() => {
  jest.clearAllMocks();
  mockStackIndex = 1;
});

describe('BackButton', () => {
  it('goes back one screen', async () => {
    await render(<BackButton fallback={fallback} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('goes to the fallback when this is the first screen in its stack', async () => {
    mockStackIndex = 0;
    await render(<BackButton fallback={fallback} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockReplace).toHaveBeenCalledWith(fallback);
    expect(mockBack).not.toHaveBeenCalled();
  });
});
