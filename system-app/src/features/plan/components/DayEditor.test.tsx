import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { DayEditor } from '@/features/plan/components/DayEditor';
import { showError } from '@/lib/toast';
import type { PlanDay } from '@/lib/schemas';

jest.mock('@/lib/toast', () => ({
  showError: jest.fn(),
  showSuccess: jest.fn(),
  showInfo: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('react-native-gesture-handler', () => ({ Gesture: { Pan: () => ({ config: {} }) } }));
// The drag-to-reorder list is native; a plain list is enough to test what the rows do.
jest.mock('react-native-reorderable-list', () => {
  const { ScrollView, View } = jest.requireActual('react-native');
  const { Fragment } = jest.requireActual('react');
  const list = ({
    data,
    renderItem,
  }: {
    data: unknown[];
    renderItem: (info: { item: unknown; index: number }) => unknown;
  }) => (
    <View>
      {data.map((item, index) => (
        <Fragment key={(item as { id: string }).id}>
          {renderItem({ item, index }) as never}
        </Fragment>
      ))}
    </View>
  );
  return {
    __esModule: true,
    default: list,
    NestedReorderableList: list,
    ScrollViewContainer: ScrollView,
    reorderItems: (items: unknown[]) => items,
    useReorderableDrag: () => jest.fn(),
  };
});

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets: 3,
      reps: 8,
      targetWeight: 60,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
    {
      id: 'b',
      name: 'Squat',
      sets: 4,
      reps: 5,
      targetWeight: 100,
      primaryMuscles: ['quads'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
};

const open = async (
  existing: PlanDay | null,
  onPersist = jest.fn().mockResolvedValue(undefined),
) => {
  await render(
    <DayEditor dayLabel="Monday" existing={existing} onSubmit={jest.fn()} onPersist={onPersist} />,
  );
  return onPersist;
};

describe('DayEditor saving', () => {
  const sets = () => screen.getByLabelText('Bench Press sets');
  const saveBar = () => screen.queryByRole('button', { name: 'Save' });

  it('shows one Save button only once something changed, and saves the whole day with it', async () => {
    const onPersist = await open(day);
    expect(saveBar()).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Bench Press weight in kilograms'), '65');
    await fireEvent.changeText(screen.getByLabelText('Squat sets'), '5');
    expect(screen.getByText('Unsaved changes')).toBeTruthy();

    await fireEvent.press(saveBar()!);
    await waitFor(() => expect(onPersist).toHaveBeenCalledTimes(1));
    // Both exercises go in a single save.
    expect(onPersist.mock.calls[0][0]).toMatchObject({
      title: 'Push',
      exercises: [
        { id: 'a', sets: 3, reps: 8, targetWeight: 65 },
        { id: 'b', sets: 5, reps: 5, targetWeight: 100 },
      ],
    });
    await waitFor(() => expect(saveBar()).toBeNull());
  });

  it('hides Save again when a value is put back', async () => {
    await open(day);
    await fireEvent.changeText(sets(), '4');
    expect(saveBar()).toBeTruthy();
    await fireEvent.changeText(sets(), '3');
    expect(saveBar()).toBeNull();
  });

  it('counts removing an exercise as a change', async () => {
    const onPersist = await open(day);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Squat' }));
    await fireEvent.press(saveBar()!);
    await waitFor(() => expect(onPersist).toHaveBeenCalled());
    expect(onPersist.mock.calls[0][0].exercises).toHaveLength(1);
  });

  it('does not save while a number is half typed', async () => {
    const onPersist = await open(day);
    await fireEvent.changeText(sets(), '0');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(onPersist).not.toHaveBeenCalled();

    await fireEvent.changeText(sets(), '6');
    expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();
  });

  it('keeps the changes unsaved when the day has no title yet', async () => {
    const onPersist = await open({ ...day, title: '' });
    await fireEvent.changeText(sets(), '4');
    await fireEvent.press(saveBar()!);

    expect(await screen.findByText('Give this day a title')).toBeTruthy();
    expect(onPersist).not.toHaveBeenCalled();
    expect(saveBar()).toBeTruthy();
  });

  it('keeps the changes unsaved when storing the day fails', async () => {
    await open(day, jest.fn().mockRejectedValue(new Error('offline')));
    await fireEvent.changeText(sets(), '4');
    await fireEvent.press(saveBar()!);

    await waitFor(() => expect(showError).toHaveBeenCalled());
    expect(saveBar()).toBeTruthy();
  });
});
