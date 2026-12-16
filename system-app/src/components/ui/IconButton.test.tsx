import { fireEvent, render, screen } from '@testing-library/react-native';

import { IconButton } from '@/components/ui/IconButton';

describe('IconButton', () => {
  it('is a button named by its label and presses', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="history" label="History" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'History' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('can be disabled', async () => {
    await render(<IconButton icon="back" label="Back" disabled />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });
});
