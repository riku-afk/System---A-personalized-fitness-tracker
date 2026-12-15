import { render, screen } from '@testing-library/react-native';

import { ScreenHeader } from './ScreenHeader';

describe('ScreenHeader', () => {
  it('renders the eyebrow and exposes the title as the heading', async () => {
    await render(<ScreenHeader eyebrow="Training library" title="Splits" />);
    expect(screen.getByText('Training library')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Splits' })).toBeTruthy();
  });
});
