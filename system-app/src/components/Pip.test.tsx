import { render, screen } from '@testing-library/react-native';

import { useKeyboardVisible } from '@/lib/useKeyboardVisible';

import { AuthHero } from './AuthHero';
import { Pip } from './Pip';

jest.mock('@/lib/useKeyboardVisible', () => ({ useKeyboardVisible: jest.fn(() => false) }));
const mockKeyboard = jest.mocked(useKeyboardVisible);

describe('Pip', () => {
  it('is decorative by default: no spoken label', async () => {
    await render(<Pip pose="ready" height={100} />);
    expect(screen.queryByLabelText(/^Pip/, { includeHiddenElements: true })).toBeNull();
  });

  it.each([
    ['portrait', 'Pip the plate beetle'],
    ['ready', 'Pip, ready to train'],
    ['rest', 'Pip, resting'],
    ['celebrate', 'Pip, celebrating'],
  ] as const)('can carry a spoken label for the %s pose', async (pose, label) => {
    await render(<Pip pose={pose} height={100} decorative={false} />);
    expect(screen.getByLabelText(label)).toBeTruthy();
  });
});

describe('AuthHero', () => {
  beforeEach(() => mockKeyboard.mockReturnValue(false));

  it('renders the panel, full size or compact', async () => {
    await render(<AuthHero />);
    expect(screen.toJSON()).not.toBeNull();
    await screen.unmount();
    await render(<AuthHero compact />);
    expect(screen.toJSON()).not.toBeNull();
  });

  it('collapses while the keyboard is open', async () => {
    mockKeyboard.mockReturnValue(true);
    await render(<AuthHero />);
    expect(screen.toJSON()).toBeNull();
  });
});
