import { fireEvent, render, screen } from '@testing-library/react';
import ExperimentPanel from './ExperimentPanel';
import { EXPERIMENT_CONFIG, PARTICIPANT_STORAGE_KEY, PERSONAS } from './experiment';

const startAt = '2026-10-01T00:00:00.000Z';
const config = {
  ...EXPERIMENT_CONFIG,
  startAt,
  endAt: '2026-10-15T00:00:00.000Z',
};
beforeEach(() => {
  window.localStorage.clear();
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-10-05T00:00:00.000Z'));
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: {
      getRandomValues(bytes) {
        bytes.fill(0);
        if (bytes.length > 1) bytes[0] = 1;
        return bytes;
      },
    },
  });
});

afterEach(() => {
  jest.useRealTimers();
});

test('keeps enrollment closed until an exact 14-day window is configured and active', () => {
  const { unmount } = render(<ExperimentPanel config={EXPERIMENT_CONFIG} />);
  expect(screen.getByText('시작일 미설정')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '동의하고 참여 시작' })).toBeDisabled();
  unmount();
  render(<ExperimentPanel config={{ ...config, endAt: '2026-10-16T00:00:00.000Z' }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('정확히 14일');
  expect(screen.getByRole('button', { name: '동의하고 참여 시작' })).toBeDisabled();
});

test('requires explicit consent and stores anonymous enrollment locally with a consistent treatment', () => {
  render(<ExperimentPanel config={config} />);
  expect(screen.getByText('참여 가능')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/참여자 페르소나/), {
    target: { value: PERSONAS[3].id },
  });
  fireEvent.click(screen.getByRole('button', { name: '동의하고 참여 시작' }));
  expect(screen.getByRole('alert')).toHaveTextContent('동의');
  fireEvent.click(screen.getByLabelText(/동의합니다/));
  fireEvent.click(screen.getByRole('button', { name: '동의하고 참여 시작' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  const saved = JSON.parse(window.localStorage.getItem(PARTICIPANT_STORAGE_KEY));
  expect(saved).toMatchObject({
    experimentId: config.id,
    personaId: PERSONAS[3].id,
    consent: true,
    assignment: expect.stringMatching(/control|variant/),
  });
  expect(screen.getByText(saved.participantId)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /내 익명 기록 JSON 다운로드/ })).toBeInTheDocument();
});

test('keeps the Pivot or Persevere decision explicitly pending without collected evidence', () => {
  render(<ExperimentPanel config={config} />);
  fireEvent.click(screen.getByText('운영자: 익명 참여 파일 가져오기 및 지표 보기'));
  expect(screen.getByText(/결정: 미정/)).toBeInTheDocument();
  expect(screen.getByText(/At least 10 distinct participants/)).toBeInTheDocument();
  expect(screen.getByText(/full 14-day experiment window/)).toBeInTheDocument();
});
