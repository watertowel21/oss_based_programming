import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { assignExperimentVariant, EXPERIMENT_KEY } from './featureFlags';

beforeEach(() => {
  global.fetch = jest.fn((url) => {
    let responseData = {
      full_name: 'octo/demo',
      name: 'demo',
      owner: { avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
      description: 'Demo',
      html_url: 'https://github.com/octo/demo',
    };
    if (url.includes('/pulls?') || url.includes('/issues?')
      || url.includes('/commits?') || url.includes('/deployments?')) {
      responseData = [];
    }

    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(responseData),
    });
  });
});

afterEach(() => jest.restoreAllMocks());

test('renders the dashboard controls', async () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Pulseboard' })).toBeInTheDocument();
  expect(screen.getByLabelText('Repository')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /refresh data/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /feature flags & experiment/i })).toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  expect(screen.getByText(/A\/B test · (control|treatment)/)).toBeInTheDocument();
  expect(await screen.findByText('exposure')).toBeInTheDocument();
});

test('feature controls gate their dashboard features', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'What to watch' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('checkbox', { name: 'Delivery insights panel' }));
  expect(screen.queryByRole('heading', { name: 'What to watch' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('checkbox', { name: 'Activity export' }));
  expect(await screen.findByRole('button', { name: 'Export metrics' })).toBeInTheDocument();
});

test('records an experiment interaction for the assigned user variant', async () => {
  render(<App />);
  fireEvent.change(screen.getByLabelText('Target user ID or GitHub username'), {
    target: { value: 'sample-user' },
  });
  fireEvent.click(await screen.findByRole('button', { name: /record experiment interaction/i }));

  expect(await screen.findByText('interaction')).toBeInTheDocument();
  expect(screen.getAllByText(
    `sample-user · ${assignExperimentVariant(EXPERIMENT_KEY, 'sample-user')}`,
  )).toHaveLength(2);
});

test('shows an API error to the user', async () => {
  global.fetch.mockRejectedValueOnce(new Error('Network unavailable'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
});
