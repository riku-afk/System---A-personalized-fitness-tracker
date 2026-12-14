import { fireEvent, render, screen } from '@testing-library/react-native';

import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { PlanExercise } from '@/lib/schemas';

import { ExerciseEditorModal } from './ExerciseEditorModal';
import { ExercisePickerModal } from './ExercisePickerModal';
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

describe('ExercisePickerModal categories', () => {
  const open = async (props: { limit?: number; onCustom?: () => void } = {}) => {
    const onAdd = jest.fn();
    await render(
      <ExercisePickerModal
        visible
        onAdd={onAdd}
        onCustom={props.onCustom ?? jest.fn()}
        onClose={jest.fn()}
        limit={props.limit}
      />,
    );
    return onAdd;
  };

  it('starts on All, grouped under a heading per category', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'All categories' })).toBeSelected();
    // The list renders lazily, so only the first category is on screen up front.
    expect(screen.getByRole('header', { name: 'Chest' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /^Barbell Bench Press/ })).toBeTruthy();
  });

  it('shows only arm exercises after choosing Arms', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Arms exercises' }));

    expect(screen.getByRole('button', { name: 'Arms exercises' })).toBeSelected();
    expect(screen.getByRole('checkbox', { name: /^Barbell Curl/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /^Triceps Pushdown/ })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Barbell Bench Press/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /^Back Squat/ })).toBeNull();
    expect(screen.queryByRole('header', { name: 'Chest' })).toBeNull();
  });

  it('combines a category with the search box', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Legs exercises' }));
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'curl');

    expect(screen.getByRole('checkbox', { name: /^Lying Leg Curl/ })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Barbell Curl/ })).toBeNull();
  });

  it('explains an empty category search', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Chest exercises' }));
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'squat');
    expect(await screen.findByText(/No chest exercises match/)).toBeTruthy();
  });

  const tick = (name: RegExp) => fireEvent.press(screen.getByRole('checkbox', { name }));
  const category = (label: string) =>
    fireEvent.press(screen.getByRole('button', { name: `${label} exercises` }));
  const addButton = (name: string | RegExp) => screen.getByRole('button', { name });

  it('adds nothing until something is ticked', async () => {
    await open();
    expect(addButton('Select exercises to add')).toBeDisabled();
  });

  it('collects several exercises and adds them in one go, in tick order', async () => {
    const onAdd = await open();

    await tick(/^Barbell Bench Press/);
    await category('Legs');
    await tick(/^Back Squat/);
    await category('Arms');
    await tick(/^Barbell Curl/);

    expect(screen.getByRole('checkbox', { name: /^Barbell Curl/ })).toBeChecked();
    await fireEvent.press(addButton('Add 3 exercises'));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0][0].map((x: { id: string }) => x.id)).toEqual([
      'barbell-bench-press',
      'back-squat',
      'barbell-curl',
    ]);
  });

  it('keeps the selection while switching category and searching', async () => {
    const onAdd = await open();

    await tick(/^Barbell Bench Press/);
    await fireEvent.press(screen.getByRole('button', { name: 'Arms exercises' }));
    expect(screen.queryByRole('checkbox', { name: /^Barbell Bench Press/ })).toBeNull();
    await tick(/^Barbell Curl/);
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'pushdown');
    await tick(/^Triceps Pushdown/);

    expect(addButton('Add 3 exercises')).toBeTruthy();
    await fireEvent.press(addButton('Add 3 exercises'));
    expect(onAdd.mock.calls[0][0]).toHaveLength(3);
  });

  it('unticks an exercise and clears the whole selection', async () => {
    await open();
    await tick(/^Incline Barbell Bench Press/);
    await tick(/^Barbell Bench Press/);
    await tick(/^Incline Barbell Bench Press/);
    expect(addButton('Add 1 exercise')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));
    expect(addButton('Select exercises to add')).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /^Barbell Bench Press/ })).not.toBeChecked();
  });

  it('stops at the limit', async () => {
    const onAdd = await open({ limit: 2 });
    await tick(/^Barbell Bench Press/);
    await tick(/^Incline Barbell Bench Press/);
    await tick(/^Dumbbell Bench Press/); // over the limit: ignored

    expect(screen.getByText(/the most you can add here \(2\)/)).toBeTruthy();
    await fireEvent.press(addButton('Add 2 exercises'));
    expect(onAdd.mock.calls[0][0]).toHaveLength(2);
  });

  it('starts empty again after adding', async () => {
    await open();
    await tick(/^Barbell Bench Press/);
    await fireEvent.press(addButton('Add 1 exercise'));
    expect(addButton('Select exercises to add')).toBeDisabled();
  });

  it('only offers a custom exercise while nothing is ticked', async () => {
    const onCustom = jest.fn();
    await open({ onCustom });
    await fireEvent.press(screen.getByRole('button', { name: 'Create custom exercise' }));
    expect(onCustom).toHaveBeenCalledTimes(1);

    await tick(/^Barbell Bench Press/);
    expect(screen.getByRole('button', { name: 'Create custom exercise' })).toBeDisabled();
  });
});
