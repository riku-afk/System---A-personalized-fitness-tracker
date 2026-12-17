import { fireEvent, render, screen } from '@testing-library/react-native';

import { PetSprite } from './PetSprite';

describe('PetSprite', () => {
  it('closes its eyes while held and opens them on release', async () => {
    await render(<PetSprite name="Pip" stage="teen" mood="neutral" interactive />);
    const pip = screen.getByRole('button', { name: 'Pip, teen, feeling neutral' });
    await fireEvent(pip, 'longPress');
    expect(screen.getByTestId('pet-expression')).toBeTruthy();
    await fireEvent(pip, 'pressOut');
    expect(screen.queryByTestId('pet-expression')).toBeNull();
  });
  it('describes Pip for a screen reader', async () => {
    await render(<PetSprite name="Mochi" stage="child" mood="hungry" />);
    expect(screen.getByLabelText('Mochi, child, feeling hungry')).toBeTruthy();
  });

  it('follows a change of mood, and plays an action and a growth without crashing', async () => {
    const { rerender } = await render(<PetSprite name="Pip" stage="baby" mood="neutral" />);
    await rerender(
      <PetSprite
        name="Pip"
        stage="child"
        mood="happy"
        action={{ id: 1, item: 'pear' }}
        growKey={1}
      />,
    );
    expect(screen.getByLabelText('Pip, child, feeling happy')).toBeTruthy();
    await rerender(
      <PetSprite name="Pip" stage="child" mood="happy" action={{ id: 2, item: 'ball' }} paused />,
    );
    await rerender(
      <PetSprite name="Pip" stage="child" mood="sad" action={{ id: 3, item: 'brush' }} />,
    );
    expect(screen.getByLabelText('Pip, child, feeling sad')).toBeTruthy();
  });
});

it('describes an outfit across all three slots', async () => {
  await render(
    <PetSprite
      name="Mochi"
      stage="adult"
      mood="happy"
      equipped={{ face: 'shades', neck: 'chain', head: 'crown' }}
    />,
  );
  expect(
    screen.getByLabelText(
      'Mochi, adult, feeling happy, wearing sunglasses, gold chain, small crown',
    ),
  ).toBeTruthy();
});
