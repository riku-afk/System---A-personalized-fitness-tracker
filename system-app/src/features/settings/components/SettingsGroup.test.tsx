import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { SettingsGroup, SettingsLink } from './SettingsGroup';

describe('SettingsGroup', () => {
  it('titles the group and renders every row', async () => {
    await render(
      <SettingsGroup title="Account">
        <Text>One</Text>
        <Text>Two</Text>
      </SettingsGroup>,
    );
    expect(screen.getByRole('header', { name: 'Account' })).toBeTruthy();
    expect(screen.getByText('One')).toBeTruthy();
    expect(screen.getByText('Two')).toBeTruthy();
  });

  it('SettingsLink is a button that shows its detail and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<SettingsLink title="Edit profile" detail="Name, goal" onPress={onPress} />);
    expect(screen.getByText('Name, goal')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
