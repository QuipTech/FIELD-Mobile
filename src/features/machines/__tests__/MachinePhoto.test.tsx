import { fireEvent, render, screen } from '@testing-library/react-native';

import { MachineThumb } from '../MachineThumb';

const placeholder = () => screen.queryByTestId('logo-placeholder', { includeHiddenElements: true });

it('shows our logo when a machine has no photo', async () => {
  await render(<MachineThumb />);
  expect(placeholder()).toBeTruthy();
});

it('falls back to our logo when the photo fails to load', async () => {
  await render(<MachineThumb photoUrl="https://example.com/expired.jpg" />);
  expect(placeholder()).toBeNull();
  await fireEvent(screen.getByTestId('machine-photo', { includeHiddenElements: true }), 'error');
  expect(placeholder()).toBeTruthy();
});
