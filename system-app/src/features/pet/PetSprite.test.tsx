import { render, screen } from '@testing-library/react-native';

import { PetSprite } from './PetSprite';

describe('PetSprite', () => {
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
