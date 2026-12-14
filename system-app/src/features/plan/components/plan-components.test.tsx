import { fireEvent, render, screen } from '@testing-library/react-native';

import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { PlanExercise } from '@/lib/schemas';

import { ExerciseEditorModal } from './ExerciseEditorModal';
import { MusclePicker } from './MusclePicker';
import { WeekStrip } from './WeekStrip';

describe('MusclePicker', () => {
  it('cycles none -> primary -> secondary -> none', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(
      <MusclePicker primary={[]} secondary={[]} onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Chest, not targeted' }));
    expect(onChange).toHaveBeenLastCalledWith({ primary: ['chest'], secondary: [] });

    await rerender(<MusclePicker primary={['chest']} secondary={[]} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Chest, primary' }));
    expect(onChange).toHaveBeenLastCalledWith({ primary: [], secondary: ['chest'] });

    await rerender(<MusclePicker primary={[]} secondary={['chest']} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Chest, secondary' }));
    expect(onChange).toHaveBeenLastCalledWith({ primary: [], secondary: [] });
  });
});

describe('ExerciseEditorModal', () => {
  const blank: PlanExercise = {
    id: 'x1',
    name: '',
    sets: 3,
    reps: 10,
    primaryMuscles: [],
    secondaryMuscles: [],
    order: 0,
  };

  it('shows validation errors and does not save an incomplete exercise', async () => {
    const onSave = jest.fn();
    await render(
      <ExerciseEditorModal exercise={blank} isNew onSave={onSave} onClose={jest.fn()} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Add to day' }));

    expect(await screen.findByText('Enter a name')).toBeTruthy();
    expect(screen.getByText('Pick at least one primary muscle')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a valid custom exercise with parsed numbers', async () => {
    const onSave = jest.fn();
    await render(
      <ExerciseEditorModal exercise={blank} isNew onSave={onSave} onClose={jest.fn()} />,
    );

    await fireEvent.changeText(screen.getByLabelText('Exercise name'), 'Cable Pullover');
    await fireEvent.changeText(screen.getByLabelText('Sets'), '4');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '12');
    await fireEvent.changeText(screen.getByLabelText('Weight (kg)'), '22,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Lats, not targeted' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add to day' }));

    expect(onSave).toHaveBeenCalledWith({
      id: 'x1',
      name: 'Cable Pullover',
      sets: 4,
      reps: 12,
      targetWeight: 22.5,
      primaryMuscles: ['lats'],
      secondaryMuscles: [],
      order: 0,
    });
  });

  it('rejects non-numeric sets', async () => {
    const onSave = jest.fn();
    await render(
      <ExerciseEditorModal
        exercise={{ ...blank, name: 'Curl', primaryMuscles: ['biceps'] }}
        isNew={false}
        onSave={onSave}
        onClose={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Sets'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter the number of sets')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('WeekStrip', () => {
  it('lists all seven days, marks the selected one and reports taps', async () => {
    const onSelect = jest.fn();
    const plan = {
      ...emptyWeekPlan(),
      mon: { title: 'Push', restDay: false, exercises: [] },
      sun: { title: 'Rest', restDay: true, exercises: [] },
    };
    await render(<WeekStrip plan={plan} selected="mon" today="wed" onSelect={onSelect} />);

    expect(screen.getAllByRole('tab')).toHaveLength(7);
    expect(screen.getByRole('tab', { name: 'Monday, Push' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Wednesday, today, nothing planned' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Sunday, rest day' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Sunday, rest day' }));
    expect(onSelect).toHaveBeenCalledWith('sun');
  });
});
