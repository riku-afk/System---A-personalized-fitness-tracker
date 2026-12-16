import { fireEvent, render, screen } from '@testing-library/react-native';

import { AVATARS } from '@/features/avatars/avatars';
import { AvatarPicker } from '@/features/avatars/components/AvatarPicker';

describe('AvatarPicker', () => {
  it('offers every avatar and marks the chosen one', async () => {
    await render(<AvatarPicker value="laurel" onChange={jest.fn()} />);
    expect(screen.getAllByRole('radio')).toHaveLength(AVATARS.length);
    expect(screen.getByRole('radio', { name: 'Laurel' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Classic' })).not.toBeChecked();
  });

  it('reports the avatar that was pressed', async () => {
    const onChange = jest.fn();
    await render(<AvatarPicker value="classic" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Sunrise' }));
    expect(onChange).toHaveBeenCalledWith('sunrise');
  });
});
