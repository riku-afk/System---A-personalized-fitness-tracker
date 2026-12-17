import { render, screen } from '@testing-library/react-native';

import { fontFamilies } from '@/theme';

import { Text } from './Text';

const styleOf = (label: string) => {
  const style = screen.getByText(label).props.style;
  return Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
};

describe('Text', () => {
  it('uses the typeface that matches the variant weight, with no weight on top', async () => {
    await render(
      <>
        <Text variant="display">Display</Text>
        <Text variant="body">Body</Text>
        <Text variant="label">Label</Text>
      </>,
    );
    expect(styleOf('Display').fontFamily).toBe(fontFamilies.extrabold);
    expect(styleOf('Body').fontFamily).toBe(fontFamilies.regular);
    expect(styleOf('Label').fontFamily).toBe(fontFamilies.semibold);
    expect(styleOf('Display').fontWeight).toBeUndefined();
  });

  it('follows a weight given in style', async () => {
    await render(<Text style={{ fontWeight: '700' }}>Heavy</Text>);
    expect(styleOf('Heavy').fontFamily).toBe(fontFamilies.bold);
  });

  it('sets small uppercase labels in the monospace face', async () => {
    await render(<Text variant="eyebrow">Account & app</Text>);
    expect(styleOf('Account & app').fontFamily).toBe(fontFamilies.monoBold);
  });

  it('keeps a family given in style', async () => {
    await render(<Text style={{ fontFamily: fontFamilies.mono }}>12:30</Text>);
    expect(styleOf('12:30').fontFamily).toBe(fontFamilies.mono);
  });
});
