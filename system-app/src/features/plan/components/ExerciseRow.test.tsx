import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { ExerciseRow } from '@/features/plan/components/ExerciseRow';
import type { PlanExercise } from '@/lib/schemas';

jest.mock('react-native-reorderable-list', () => ({ useReorderableDrag: () => jest.fn() }));

const exercise: PlanExercise = {
  id: 'ex1',
  name: 'Bench Press',
  sets: 3,
  reps: 8,
  targetWeight: 60,
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  order: 0,
};

const row = (props: Partial<React.ComponentProps<typeof ExerciseRow>> = {}) => (
  <ExerciseRow
    exercise={exercise}
    index={1}
    count={3}
    onEdit={jest.fn()}
    onRemove={jest.fn()}
    onMove={jest.fn()}
    onChange={jest.fn()}
    {...props}
  />
);

describe('ExerciseRow', () => {
  it('opens the details by tapping the card, with no separate Edit button, and no up/down buttons', async () => {
    const onEdit = jest.fn();
    await render(row({ onEdit }));
    expect(screen.queryByRole('button', { name: /Move Bench Press/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Bench Press' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Edit Bench Press, / }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('removes with an icon button', async () => {
    const onRemove = jest.fn();
    await render(row({ onRemove }));
    expect(screen.queryByText('Remove')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Bench Press' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen-reader move actions and the drag handle', async () => {
    const onMove = jest.fn();
    await render(row({ onMove }));
    expect(screen.getByRole('button', { name: 'Reorder Bench Press' })).toBeTruthy();
    const tree = screen.toJSON() as unknown as {
      props: { accessibilityActions: { name: string }[] };
    };
    expect(tree.props.accessibilityActions.map((a) => a.name)).toEqual(['moveUp', 'moveDown']);
  });
});

/** Holds the exercise the way the day editor does: what the row reports becomes its props. */
function Held({ onChange }: { onChange: (v: unknown) => void }) {
  const [held, setHeld] = useState(exercise);
  return row({
    exercise: held,
    onChange: (values) => {
      onChange(values);
      if (values) setHeld((h) => ({ ...h, ...values }));
    },
  });
}

describe('ExerciseRow inline fields', () => {
  const field = (what: string) => screen.getByLabelText(`Bench Press ${what}`);

  it('shows sets, reps and kg outside the details dialog, with no Save button of its own', async () => {
    await render(row());
    expect(field('sets').props.value).toBe('3');
    expect(field('reps').props.value).toBe('8');
    expect(field('weight in kilograms').props.value).toBe('60');
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull();
  });

  it('passes valid numbers up as they are typed', async () => {
    const onChange = jest.fn();
    await render(<Held onChange={onChange} />);
    await fireEvent.changeText(field('sets'), '4');
    expect(onChange).toHaveBeenLastCalledWith({ sets: 4, reps: 8, targetWeight: 60 });
    await fireEvent.changeText(field('weight in kilograms'), '62,5');
    expect(onChange).toHaveBeenLastCalledWith({ sets: 4, reps: 8, targetWeight: 62.5 });
  });

  it('clearing the kg makes it a bodyweight exercise', async () => {
    const onChange = jest.fn();
    await render(<Held onChange={onChange} />);
    await fireEvent.changeText(field('weight in kilograms'), '');
    expect(onChange).toHaveBeenLastCalledWith({ sets: 3, reps: 8, targetWeight: undefined });
  });

  it('reports null and says why while a number is not valid', async () => {
    const onChange = jest.fn();
    await render(row({ onChange }));
    await fireEvent.changeText(field('sets'), '0');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('Sets: a whole number from 1 to 20')).toBeTruthy();

    await fireEvent.changeText(field('sets'), '3');
    expect(screen.queryByText(/^Sets:/)).toBeNull();
    await fireEvent.changeText(field('weight in kilograms'), 'abc');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('Weight: 0 to 1000 kg')).toBeTruthy();
  });

  it('keeps what is typed, such as a trailing comma, while the day follows along', async () => {
    await render(<Held onChange={jest.fn()} />);
    await fireEvent.changeText(field('weight in kilograms'), '62,');
    // The day now holds 62; the box must not snap to "62" under the user's thumb.
    expect(field('weight in kilograms').props.value).toBe('62,');
  });

  it('follows the exercise when it changes from outside', async () => {
    const { rerender } = await render(row());
    await rerender(row({ exercise: { ...exercise, sets: 5, targetWeight: 70 } }));
    expect(field('sets').props.value).toBe('5');
    expect(field('weight in kilograms').props.value).toBe('70');
  });
});
