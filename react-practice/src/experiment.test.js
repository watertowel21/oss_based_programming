import {
  EXPERIMENT_CONFIG,
  PERSONAS,
  completeParticipantTask,
  createParticipantRecord,
  exportParticipantsCsv,
  getExperimentWindow,
  mergeParticipantRecords,
  startParticipantTask,
  submitParticipantFeedback,
  summarizeExperiment,
} from './experiment';

const start = new Date('2026-10-01T00:00:00.000Z');
const config = {
  ...EXPERIMENT_CONFIG,
  id: 'test-experiment',
  startAt: start.toISOString(),
  endAt: new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
};

function fakeCrypto(randomValue, idSalt = (randomValue >= 0x80000000 ? 2 : 1)) {
  return {
    getRandomValues(bytes) {
      bytes.fill(0);
      if (bytes.length === 1) bytes[0] = randomValue;
      else bytes[0] = idSalt;
      return bytes;
    },
  };
}

function completedRecord(personaId, assignmentRandomValue, seconds = 12, idSalt) {
  const consentAt = new Date(start.getTime() + 1000).toISOString();
  const enrolled = createParticipantRecord({
    config,
    personaId,
    now: new Date(consentAt),
    cryptoSource: fakeCrypto(assignmentRandomValue, idSalt),
  });
  const taskStart = new Date(start.getTime() + 2000);
  const started = startParticipantTask(enrolled, taskStart);
  const completed = completeParticipantTask(started, new Date(taskStart.getTime() + seconds * 1000));
  return submitParticipantFeedback(completed, {
    usefulness: 4,
    confidence: 3,
    llmUsed: true,
    comment: '실제 참여자 의견',
  }, new Date(taskStart.getTime() + (seconds + 1) * 1000));
}

test('requires a valid configured 14-day window and enforces its boundaries', () => {
  expect(getExperimentWindow(EXPERIMENT_CONFIG).state).toBe('unconfigured');
  expect(getExperimentWindow(config, new Date(start.getTime() - 1)).state).toBe('upcoming');
  expect(getExperimentWindow(config, start).state).toBe('active');
  expect(getExperimentWindow(config, new Date(config.endAt)).state).toBe('complete');
  expect(getExperimentWindow({ ...config, endAt: new Date(Date.parse(config.endAt) - 1).toISOString() }, start).state).toBe('invalid');
});

test('enrollment requires a real persona, active period, and secure random source', () => {
  expect(PERSONAS).toHaveLength(10);
  expect(new Set(PERSONAS.map((persona) => persona.id)).size).toBe(10);
  expect(() => createParticipantRecord({ config, personaId: 'made-up', now: start, cryptoSource: fakeCrypto(0) })).toThrow(/persona/i);
  expect(() => createParticipantRecord({ config, personaId: PERSONAS[0].id, now: new Date(config.endAt), cryptoSource: fakeCrypto(0) })).toThrow(/14-day/i);
  expect(() => createParticipantRecord({ config, personaId: PERSONAS[0].id, now: start, cryptoSource: null })).toThrow(/secure/i);
});

test('random assignment splits participants into stable control and variant groups', () => {
  const control = createParticipantRecord({
    config, personaId: PERSONAS[0].id, now: start, cryptoSource: fakeCrypto(0),
  });
  const variant = createParticipantRecord({
    config, personaId: PERSONAS[1].id, now: start, cryptoSource: fakeCrypto(0x80000000),
  });
  expect(control.assignment).toBe('control');
  expect(variant.assignment).toBe('variant');
  expect(control.consent).toBe(true);
  expect(control.participantId).not.toBe(variant.participantId);
});

test('requires scenario completion, LLM self-report, and valid ratings before feedback', () => {
  const enrolled = createParticipantRecord({
    config, personaId: PERSONAS[0].id, now: start, cryptoSource: fakeCrypto(0),
  });
  expect(() => completeParticipantTask(enrolled)).toThrow(/start/i);
  const started = startParticipantTask(enrolled, new Date(start.getTime() + 1000));
  const complete = completeParticipantTask(started, new Date(start.getTime() + 61000));
  expect(complete.task.completionSeconds).toBe(60);
  expect(() => submitParticipantFeedback(complete, { usefulness: 4, confidence: 3, llmUsed: false })).toThrow(/LLM/i);
  expect(() => submitParticipantFeedback(complete, { usefulness: 6, confidence: 3, llmUsed: true })).toThrow(/1 to 5/i);
  expect(submitParticipantFeedback(complete, {
    usefulness: 4, confidence: 3, llmUsed: true, comment: '  의견  ',
  }).feedback.comment).toBe('의견');
});

test('deduplicates imported participants, rejects repeated persona, and preserves real aggregates only', () => {
  const control = completedRecord(PERSONAS[0].id, 0);
  const variant = completedRecord(PERSONAS[1].id, 0x80000000, 20);
  let result = mergeParticipantRecords([], [control, variant], config);
  expect(result).toMatchObject({ added: 2, updated: 0, rejected: 0 });
  result = mergeParticipantRecords(result.records, [
    control,
    completedRecord(PERSONAS[0].id, 0, 12, 3),
  ], config);
  expect(result).toMatchObject({ added: 0, updated: 1, rejected: 1 });
  const summary = summarizeExperiment(result.records, config, new Date(config.endAt));
  expect(summary.participantCount).toBe(2);
  expect(summary.cohorts.control.meanCompletionSeconds).toBe(12);
  expect(summary.cohorts.variant.meanCompletionSeconds).toBe(20);
  expect(summary.evidenceReady).toBe(false);
  expect(summary.blockers).toContain('At least 10 distinct participants are required.');
});

test('CSV export quotes qualitative feedback safely', () => {
  const record = completedRecord(PERSONAS[0].id, 0);
  const csv = exportParticipantsCsv([{
    ...record,
    feedback: { ...record.feedback, comment: '좋음, "다음 단계"' },
  }]);
  expect(csv).toContain('experiment_id,participant_id,persona_id');
  expect(csv).toContain('"좋음, ""다음 단계"""');
  expect(exportParticipantsCsv([{
    ...record,
    feedback: { ...record.feedback, comment: '=HYPERLINK("https://example.com")' },
  }])).toContain(`"'=HYPERLINK(""https://example.com"")"`);
});
