import { fireEvent, render, screen } from '@testing-library/react-native';

import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('renders nothing for a single page', async () => {
    await render(<Pagination page={1} pageCount={1} onChange={jest.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the page and goes to the previous and next page', async () => {
    const onChange = jest.fn();
    await render(<Pagination page={2} pageCount={3} onChange={onChange} noun="workouts" />);
    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Previous page of workouts' }));
    expect(onChange).toHaveBeenLastCalledWith(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Next page of workouts' }));
    expect(onChange).toHaveBeenLastCalledWith(3);
  });

  it('disables Previous on the first page and Next on the last', async () => {
    const { rerender } = await render(<Pagination page={1} pageCount={2} onChange={jest.fn()} />);
    expect(screen.getByRole('button', { name: /^Previous page/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Next page/ })).not.toBeDisabled();

    await rerender(<Pagination page={2} pageCount={2} onChange={jest.fn()} />);
    expect(screen.getByRole('button', { name: /^Next page/ })).toBeDisabled();
  });
});
