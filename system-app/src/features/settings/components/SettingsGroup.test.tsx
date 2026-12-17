import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import {
  SettingsAction,
  SettingsChoice,
  SettingsGroup,
  SettingsLink,
  SettingsStatus,
  SettingsSwitch,
} from './SettingsGroup';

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

  it('SettingsLink is a button that shows its value and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<SettingsLink title="Name" value="Mochi" onPress={onPress} />);
    expect(screen.getByText('Mochi')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Name' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('SettingsLink can be announced differently from how it reads', async () => {
    await render(<SettingsLink title="Name" accessibilityLabel="Rename Pip" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Rename Pip' })).toBeTruthy();
  });

  it('SettingsSwitch shows its small line and flips with a press', async () => {
    const onValueChange = jest.fn();
    await render(
      <SettingsSwitch
        title="Always animate Pip"
        caption="Even when your phone reduces motion"
        value={false}
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByText('Even when your phone reduces motion')).toBeTruthy();
    const toggle = screen.getByRole('switch', { name: 'Always animate Pip' });
    expect(toggle).not.toBeChecked();
    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('SettingsSwitch reports being on, and cannot be pressed when disabled', async () => {
    const onValueChange = jest.fn();
    await render(<SettingsSwitch title="Reminders" value disabled onValueChange={onValueChange} />);
    const toggle = screen.getByRole('switch', { name: 'Reminders' });
    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
    await fireEvent.press(toggle);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('SettingsChoice puts its control under the title and small line', async () => {
    await render(
      <SettingsChoice title="Theme" caption="Same accent in both">
        <Text>control</Text>
      </SettingsChoice>,
    );
    expect(screen.getByText('Theme')).toBeTruthy();
    expect(screen.getByText('Same accent in both')).toBeTruthy();
    expect(screen.getByText('control')).toBeTruthy();
  });

  it('SettingsAction and SettingsStatus show their text', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <SettingsAction title="Log out" danger onPress={onPress} />
        <SettingsStatus title="Sync" caption="All saved" status={<Text>Up to date</Text>} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('All saved')).toBeTruthy();
    expect(screen.getByText('Up to date')).toBeTruthy();
  });
});
