import { fireEvent, render, screen } from '@testing-library/react-native';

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

describe('ExerciseRow', () => {
  it('has an Edit button and no up/down buttons', async () => {
    const onEdit = jest.fn();
    await render(
      <ExerciseRow
        exercise={exercise}
        index={1}
        count={3}
        onEdit={onEdit}
        onRemove={jest.fn()}
        onMove={jest.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Move Bench Press/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Bench Press' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen-reader move actions and the drag handle', async () => {
    const onMove = jest.fn();
    await render(
      <ExerciseRow
        exercise={exercise}
        index={1}
        count={3}
        onEdit={jest.fn()}
        onRemove={jest.fn()}
        onMove={onMove}
      />,
    );
    expect(screen.getByRole('button', { name: 'Reorder Bench Press' })).toBeTruthy();
    const tree = screen.toJSON() as unknown as {
      props: { accessibilityActions: { name: string }[] };
    };
    expect(tree.props.accessibilityActions.map((a) => a.name)).toEqual(['moveUp', 'moveDown']);
  });
});
