import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('opens Atelier PDF from the personal projects page', async () => {
  render(<App />);

  fireEvent.click(screen.getByRole('link', { name: 'Personal Projects' }));
  expect(await screen.findByRole('heading', { name: 'Personal projects' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: 'Open Atelier PDF' }));
  expect(await screen.findByRole('heading', { name: 'Atelier PDF' })).toBeInTheDocument();
});
