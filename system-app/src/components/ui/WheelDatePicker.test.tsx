import { fireEvent, render, screen } from '@testing-library/react-native';

import { clampDate, WheelDatePicker } from './WheelDatePicker';

const MAX = new Date(2026, 11, 16);
const MIN = new Date(1900, 0, 1);

describe('clampDate', () => {
  it('moves the 31st back when the month is shorter', () => {
    expect(clampDate(2026, 1, 31, MAX, MIN)).toEqual(new Date(2026, 1, 28));
    expect(clampDate(2024, 1, 31, MAX, MIN)).toEqual(new Date(2024, 1, 29));
    expect(clampDate(2026, 3, 31, MAX, MIN)).toEqual(new Date(2026, 3, 30));
  });

  it('never goes past the latest allowed date or before the earliest', () => {
    expect(clampDate(2026, 11, 30, MAX, MIN)).toEqual(new Date(2026, 11, 16));
    expect(clampDate(1899, 5, 1, MAX, MIN)).toEqual(new Date(1900, 0, 1));
  });
});

describe('WheelDatePicker', () => {
  it('shows the month, day and year wheels at the current value', async () => {
    await render(
      <WheelDatePicker value={new Date(1995, 3, 2)} onChange={jest.fn()} maximumDate={MAX} />,
    );
    expect(screen.getByRole('button', { name: 'Month April', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Day 2', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Year 1995', selected: true })).toBeOnTheScreen();
  });

  it('reports the date when a row is tapped, keeping the day valid', async () => {
    const onChange = jest.fn();
    await render(
      <WheelDatePicker value={new Date(2026, 0, 31)} onChange={onChange} maximumDate={MAX} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Month February' }));
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 1, 28));
    await fireEvent.press(screen.getByRole('button', { name: 'Year 1990' }));
    expect(onChange).toHaveBeenLastCalledWith(new Date(1990, 1, 28));
  });

  it('does not offer years after the latest date', async () => {
    await render(
      <WheelDatePicker value={new Date(2000, 0, 1)} onChange={jest.fn()} maximumDate={MAX} />,
    );
    expect(screen.getByRole('button', { name: 'Year 2026' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Year 2027' })).toBeNull();
  });
});
