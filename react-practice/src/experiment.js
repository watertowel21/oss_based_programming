export const EXPERIMENT_CONFIG = Object.freeze({
  id: 'week13-lean-startup-v1',
  startAt: process.env.REACT_APP_EXPERIMENT_START_AT || '',
  endAt: process.env.REACT_APP_EXPERIMENT_END_AT || '',
  requiredDurationDays: 14,
  minimumParticipants: 10,
  minimumPerArm: 5,
  minimumFeedbackPerArm: 5,
});

export const PARTICIPANT_STORAGE_KEY = 'pulseboard.week13.participant.v1';
export const COLLECTION_STORAGE_KEY = 'pulseboard.week13.collection.v1';
export const EXPECTED_DURATION_MS = EXPERIMENT_CONFIG.requiredDurationDays * 24 * 60 * 60 * 1000;

export const PERSONAS = Object.freeze([
  {
    id: 'first-time-founder',
    label: '첫 창업자',
    prompt: '당신은 첫 창업자입니다. 제한된 시간과 예산에서 가장 먼저 검증할 가설과 작고 측정 가능한 다음 행동을 우선합니다.',
  },
  {
    id: 'product-manager',
    label: '프로덕트 매니저',
    prompt: '당신은 프로덕트 매니저입니다. 사용자 문제, 성공 지표, 우선순위가 연결되는지 확인하고 명확한 후속 질문을 합니다.',
  },
  {
    id: 'frontend-engineer',
    label: '프론트엔드 엔지니어',
    prompt: '당신은 프론트엔드 엔지니어입니다. 사용 흐름과 인터페이스에서 관찰 가능한 문제를 찾고 구현 가능한 개선안을 제시합니다.',
  },
  {
    id: 'backend-engineer',
    label: '백엔드 엔지니어',
    prompt: '당신은 백엔드 엔지니어입니다. 데이터의 신뢰성, 요청 흐름, 장애 가능성을 살펴보고 근거가 있는 점검 항목을 제안합니다.',
  },
  {
    id: 'qa-tester',
    label: 'QA 테스터',
    prompt: '당신은 QA 테스터입니다. 재현 가능한 조건, 누락된 상태, 사용자가 혼동할 수 있는 동작을 찾아 구체적인 테스트를 제안합니다.',
  },
  {
    id: 'data-analyst',
    label: '데이터 분석가',
    prompt: '당신은 데이터 분석가입니다. 지표의 분모와 기간, 표본 크기, 인과 해석의 한계를 확인하고 검증 가능한 결론만 냅니다.',
  },
  {
    id: 'accessibility-advocate',
    label: '접근성 옹호자',
    prompt: '당신은 접근성 옹호자입니다. 키보드·스크린 리더·저시력 사용자가 핵심 작업을 완료할 수 있는지 확인합니다.',
  },
  {
    id: 'security-reviewer',
    label: '보안 검토자',
    prompt: '당신은 보안 검토자입니다. 민감 정보 노출과 데이터 최소 수집 관점에서 위험을 식별하고 안전한 기본값을 제안합니다.',
  },
  {
    id: 'small-team-lead',
    label: '소규모 팀 리드',
    prompt: '당신은 소규모 팀 리드입니다. 팀의 실제 처리 용량과 협업 비용을 고려해 지속 가능한 개선 한 가지를 제안합니다.',
  },
  {
    id: 'new-dashboard-user',
    label: '대시보드 초보 사용자',
    prompt: '당신은 소프트웨어 지표 대시보드를 처음 쓰는 사용자입니다. 전문 용어를 쉬운 말로 풀고 다음에 할 행동을 한 단계씩 안내합니다.',
  },
]);

const PERSONA_IDS = new Set(PERSONAS.map((persona) => persona.id));
const EVENT_TYPES = new Set(['enrolled', 'task_started', 'task_completed', 'feedback_submitted']);
const DAY_MS = 24 * 60 * 60 * 1000;

export function getExperimentWindow(config = EXPERIMENT_CONFIG, now = new Date()) {
  const start = Date.parse(config.startAt);
  const end = Date.parse(config.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { state: 'unconfigured', start: null, end: null, durationDays: null };
  }

  const durationMs = end - start;
  const durationDays = durationMs / DAY_MS;
  if (durationMs !== config.requiredDurationDays * DAY_MS) {
    return { state: 'invalid', start, end, durationDays };
  }
  if (now.getTime() < start) return { state: 'upcoming', start, end, durationDays };
  if (now.getTime() >= end) return { state: 'complete', start, end, durationDays };
  return { state: 'active', start, end, durationDays };
}

function randomHexId(cryptoSource) {
  const bytes = cryptoSource.getRandomValues(new Uint8Array(16));
  return `p-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function createParticipantRecord({
  config = EXPERIMENT_CONFIG,
  personaId,
  now = new Date(),
  cryptoSource = typeof window !== 'undefined' ? window.crypto : null,
}) {
  if (!PERSONA_IDS.has(personaId)) throw new Error('Choose one of the ten experiment personas.');
  if (getExperimentWindow(config, now).state !== 'active') {
    throw new Error('Enrollment is available only during the configured 14-day experiment.');
  }
  if (!cryptoSource || typeof cryptoSource.getRandomValues !== 'function') {
    throw new Error('This browser cannot create a secure anonymous participant ID.');
  }

  const randomValue = cryptoSource.getRandomValues(new Uint32Array(1))[0];
  const assignedAt = now.toISOString();
  return {
    schemaVersion: 1,
    experimentId: config.id,
    participantId: randomHexId(cryptoSource),
    personaId,
    assignment: randomValue < 0x80000000 ? 'control' : 'variant',
    consent: true,
    consentAt: assignedAt,
    assignedAt,
    events: [{ type: 'enrolled', at: assignedAt }],
    task: null,
    feedback: null,
  };
}

function appendEvent(record, type, now) {
  return { ...record, events: [...record.events, { type, at: now.toISOString() }] };
}

export function startParticipantTask(record, now = new Date()) {
  if (record.task && record.task.startedAt) throw new Error('This participant task has already started.');
  return appendEvent({ ...record, task: { startedAt: now.toISOString(), completedAt: null, completionSeconds: null } }, 'task_started', now);
}

export function completeParticipantTask(record, now = new Date()) {
  if (!record.task || !record.task.startedAt) throw new Error('Start the scenario before completing it.');
  if (record.task.completedAt) throw new Error('This participant task is already complete.');
  const elapsedMs = now.getTime() - Date.parse(record.task.startedAt);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new Error('The task completion time is invalid.');
  return appendEvent({
    ...record,
    task: {
      ...record.task,
      completedAt: now.toISOString(),
      completionSeconds: Math.round((elapsedMs / 1000) * 10) / 10,
    },
  }, 'task_completed', now);
}

export function submitParticipantFeedback(record, {
  usefulness,
  confidence,
  llmUsed,
  comment = '',
}, now = new Date()) {
  if (!record.task || !record.task.completedAt) throw new Error('Complete the scenario before submitting feedback.');
  if (!llmUsed) throw new Error('Confirm that you used the persona prompt with an LLM.');
  if (![usefulness, confidence].every((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5)) {
    throw new Error('Choose a usefulness and confidence rating from 1 to 5.');
  }
  if (typeof comment !== 'string' || comment.length > 1000) {
    throw new Error('Qualitative feedback must be 1,000 characters or fewer.');
  }

  const updated = appendEvent({
    ...record,
    feedback: {
      usefulness,
      confidence,
      llmUsed: true,
      comment: comment.trim(),
      submittedAt: now.toISOString(),
    },
  }, 'feedback_submitted', now);
  return updated;
}

function isIsoDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

export function isValidParticipantRecord(record, config = EXPERIMENT_CONFIG) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return false;
  if (record.schemaVersion !== 1 || record.experimentId !== config.id || record.consent !== true) return false;
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(record.participantId || '') || !PERSONA_IDS.has(record.personaId)) return false;
  if (!['control', 'variant'].includes(record.assignment)) return false;
  if (!isIsoDate(record.consentAt) || !isIsoDate(record.assignedAt)) return false;
  if (!Array.isArray(record.events) || !record.events.every((event) => (
    event && EVENT_TYPES.has(event.type) && isIsoDate(event.at)
  ))) return false;
  if (record.task !== null) {
    if (!record.task || !isIsoDate(record.task.startedAt)) return false;
    if (record.task.completedAt === null) {
      if (record.task.completionSeconds !== null) return false;
    } else if (
      !isIsoDate(record.task.completedAt)
      || !Number.isFinite(record.task.completionSeconds)
      || record.task.completionSeconds < 0
    ) return false;
  }
  if (record.feedback !== null) {
    if (
      !record.feedback
      || !record.task
      || !record.task.completedAt
      || !isIsoDate(record.feedback.submittedAt)
      || !Number.isInteger(record.feedback.usefulness)
      || record.feedback.usefulness < 1
      || record.feedback.usefulness > 5
      || !Number.isInteger(record.feedback.confidence)
      || record.feedback.confidence < 1
      || record.feedback.confidence > 5
      || record.feedback.llmUsed !== true
      || typeof record.feedback.comment !== 'string'
      || record.feedback.comment.length > 1000
    ) return false;
  }
  return true;
}

function uniqueEvents(events) {
  const byType = new Map();
  events.forEach((event) => {
    const previous = byType.get(event.type);
    if (!previous || Date.parse(event.at) > Date.parse(previous.at)) byType.set(event.type, event);
  });
  return Array.from(byType.values()).sort((left, right) => Date.parse(left.at) - Date.parse(right.at));
}

function mergeParticipantRecord(previous, incoming) {
  return {
    ...previous,
    ...incoming,
    events: uniqueEvents([...previous.events, ...incoming.events]),
    task: incoming.task && incoming.task.completedAt ? incoming.task : (previous.task || incoming.task),
    feedback: incoming.feedback || previous.feedback,
  };
}

export function mergeParticipantRecords(existing, imported, config = EXPERIMENT_CONFIG) {
  const incomingRecords = Array.isArray(imported)
    ? imported
    : (Array.isArray(imported && imported.records) ? imported.records : [imported]);
  const records = [...existing];
  let added = 0;
  let updated = 0;
  let rejected = 0;

  incomingRecords.forEach((candidate) => {
    if (!isValidParticipantRecord(candidate, config)) {
      rejected += 1;
      return;
    }

    const participantIndex = records.findIndex((record) => record.participantId === candidate.participantId);
    if (participantIndex >= 0) {
      const previous = records[participantIndex];
      if (previous.personaId !== candidate.personaId || previous.assignment !== candidate.assignment) {
        rejected += 1;
        return;
      }
      records[participantIndex] = mergeParticipantRecord(previous, candidate);
      updated += 1;
      return;
    }

    if (records.some((record) => record.personaId === candidate.personaId)) {
      rejected += 1;
      return;
    }
    records.push(candidate);
    added += 1;
  });

  return { records, added, updated, rejected };
}

function mean(values) {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
}

function hasEvent(record, eventType) {
  return record.events.some((event) => event.type === eventType);
}

export function summarizeExperiment(records, config = EXPERIMENT_CONFIG, now = new Date()) {
  const cohorts = ['control', 'variant'].reduce((result, assignment) => {
    const members = records.filter((record) => record.assignment === assignment);
    const completed = members.filter((record) => record.task && record.task.completedAt);
    const respondents = members.filter((record) => record.feedback);
    result[assignment] = {
      assigned: members.length,
      started: members.filter((record) => hasEvent(record, 'task_started')).length,
      completed: completed.length,
      completionRate: members.length ? completed.length / members.length : null,
      meanCompletionSeconds: mean(completed.map((record) => record.task.completionSeconds)),
      feedbackResponses: respondents.length,
      meanUsefulness: mean(respondents.map((record) => record.feedback.usefulness)),
      meanConfidence: mean(respondents.map((record) => record.feedback.confidence)),
    };
    return result;
  }, {});
  const window = getExperimentWindow(config, now);
  const personaCoverage = new Set(records.map((record) => record.personaId)).size;
  const blockers = [];
  if (window.state !== 'complete') blockers.push('The full 14-day experiment window has not ended.');
  if (records.length < config.minimumParticipants) blockers.push(`At least ${config.minimumParticipants} distinct participants are required.`);
  if (personaCoverage < config.minimumParticipants) blockers.push(`At least ${config.minimumParticipants} distinct persona patterns are required.`);
  ['control', 'variant'].forEach((assignment) => {
    const cohort = cohorts[assignment];
    if (cohort.assigned < config.minimumPerArm) blockers.push(`At least ${config.minimumPerArm} participants are required in ${assignment}.`);
    if (cohort.feedbackResponses < config.minimumFeedbackPerArm) blockers.push(`At least ${config.minimumFeedbackPerArm} feedback responses are required in ${assignment}.`);
  });

  return {
    participantCount: records.length,
    personaCoverage,
    cohorts,
    blockers,
    evidenceReady: blockers.length === 0,
  };
}

const CSV_COLUMNS = [
  'experiment_id',
  'participant_id',
  'persona_id',
  'assignment',
  'consented_at',
  'assigned_at',
  'task_started_at',
  'task_completed_at',
  'completion_seconds',
  'llm_used',
  'usefulness_rating',
  'confidence_rating',
  'qualitative_feedback',
];

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export function exportParticipantsCsv(records) {
  const rows = records.map((record) => [
    record.experimentId,
    record.participantId,
    record.personaId,
    record.assignment,
    record.consentAt,
    record.assignedAt,
    record.task ? record.task.startedAt : '',
    record.task ? record.task.completedAt : '',
    record.task ? record.task.completionSeconds : '',
    record.feedback ? record.feedback.llmUsed : '',
    record.feedback ? record.feedback.usefulness : '',
    record.feedback ? record.feedback.confidence : '',
    record.feedback ? record.feedback.comment : '',
  ].map(csvCell).join(','));
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n');
}
