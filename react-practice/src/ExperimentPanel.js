import { useMemo, useState } from 'react';
import './ExperimentPanel.css';
import {
  COLLECTION_STORAGE_KEY,
  EXPERIMENT_CONFIG,
  PARTICIPANT_STORAGE_KEY,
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

function readStoredJson(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return { value: stored ? JSON.parse(stored) : fallback, error: '' };
  } catch {
    return { value: fallback, error: '브라우저 저장소를 읽지 못했습니다. 개인 정보 보호 설정을 확인해 주세요.' };
  }
}

function saveStoredJson(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function downloadFile(filename, contents, type) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function meanLabel(value, suffix = '') {
  return value === null ? '—' : `${value.toFixed(1)}${suffix}`;
}

function ExperimentPanel({ config = EXPERIMENT_CONFIG }) {
  const [windowStatus] = useState(() => getExperimentWindow(config));
  const [participantState] = useState(() => readStoredJson(PARTICIPANT_STORAGE_KEY, null));
  const [collectionState] = useState(() => readStoredJson(COLLECTION_STORAGE_KEY, []));
  const [participant, setParticipant] = useState(participantState.value);
  const [records, setRecords] = useState(Array.isArray(collectionState.value) ? collectionState.value : []);
  const [personaId, setPersonaId] = useState(PERSONAS[0].id);
  const [consentChecked, setConsentChecked] = useState(false);
  const [llmUsed, setLlmUsed] = useState(false);
  const [usefulness, setUsefulness] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(participantState.error || collectionState.error);
  const [copied, setCopied] = useState(false);
  const [importSummary, setImportSummary] = useState('');
  const summary = useMemo(() => summarizeExperiment(records, config), [records, config]);
  const persona = PERSONAS.find((item) => item.id === (participant ? participant.personaId : personaId));

  const persistParticipant = (updated) => {
    try {
      saveStoredJson(PARTICIPANT_STORAGE_KEY, updated);
      setParticipant(updated);
      setError('');
      return true;
    } catch {
      setError('브라우저에 참여 정보를 저장하지 못했습니다. 저장소 공간과 개인정보 보호 설정을 확인해 주세요.');
      return false;
    }
  };

  const handleEnroll = () => {
    setMessage('');
    if (!consentChecked) {
      setError('참여하려면 익명 수집 및 로컬 저장 안내에 동의해 주세요.');
      return;
    }
    try {
      const created = createParticipantRecord({ config, personaId });
      if (persistParticipant(created)) setMessage('참여가 시작되었습니다. 배정 기록을 다운로드해 보관해 주세요.');
    } catch (enrollmentError) {
      setError(enrollmentError.message);
    }
  };

  const updateParticipant = (updater) => {
    try {
      const updated = updater(participant);
      persistParticipant(updated);
    } catch (updateError) {
      setError(updateError.message);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(persona.prompt);
      setCopied(true);
      setError('');
    } catch {
      setError('자동 복사에 실패했습니다. 프롬프트를 직접 선택해 복사해 주세요.');
    }
  };

  const handleImport = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    try {
      const imported = [];
      for (const file of files) {
        if (file.size > 1024 * 1024) throw new Error(`${file.name}: 파일은 1 MiB 이하여야 합니다.`);
        const parsed = JSON.parse(await file.text());
        if (Array.isArray(parsed)) imported.push(...parsed);
        else if (parsed && Array.isArray(parsed.records)) imported.push(...parsed.records);
        else imported.push(parsed);
      }
      const result = mergeParticipantRecords(records, imported, config);
      if (!result.added && !result.updated && result.rejected) {
        throw new Error('가져올 유효한 참여 기록이 없습니다. 실험 ID, 동의, 참여자/페르소나 중복을 확인해 주세요.');
      }
      saveStoredJson(COLLECTION_STORAGE_KEY, result.records);
      setRecords(result.records);
      setImportSummary(`${result.added}명 추가, ${result.updated}명 갱신, ${result.rejected}개 기록 거부`);
      setError('');
    } catch (importError) {
      setError(importError.message || 'JSON 파일을 읽지 못했습니다.');
    }
  };

  const downloadParticipant = () => {
    if (!participant) return;
    downloadFile(
      `${participant.participantId}-experiment.json`,
      JSON.stringify(participant, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const downloadCsv = () => {
    downloadFile(
      'week13-experiment-participants.csv',
      exportParticipantsCsv(records),
      'text/csv;charset=utf-8',
    );
  };

  const deleteParticipant = () => {
    try {
      window.localStorage.removeItem(PARTICIPANT_STORAGE_KEY);
      setParticipant(null);
      setConsentChecked(false);
      setLlmUsed(false);
      setUsefulness(0);
      setConfidence(0);
      setComment('');
      setError('');
      setMessage('이 브라우저의 내 참여 기록을 삭제했습니다. 이미 내보내거나 공유한 파일은 삭제되지 않습니다.');
    } catch {
      setError('이 브라우저에서 참여 기록을 삭제하지 못했습니다.');
    }
  };

  const formatDate = (timestamp) => timestamp
    ? new Date(timestamp).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
    : '미설정';

  return (
    <section className="experiment-shell" aria-labelledby="experiment-title">
      <div className="experiment-header">
        <div>
          <p className="eyebrow">Week 13 · Lean Startup</p>
          <h2 id="experiment-title">대시보드 사용성 실험</h2>
          <p>14일 동안 기본 화면과 단계별 인사이트 안내를 비교합니다. 실제 참여 기록만 모으며 결과는 자동으로 만들어지지 않습니다.</p>
        </div>
        <span className={`experiment-status ${windowStatus.state}`}>{
          {
            unconfigured: '시작일 미설정',
            invalid: '기간 설정 오류',
            upcoming: '시작 전',
            active: '참여 가능',
            complete: '실험 기간 종료',
          }[windowStatus.state]
        }</span>
      </div>

      <div className="experiment-dates">
        <span>시작: {formatDate(windowStatus.start)}</span>
        <span>종료: {formatDate(windowStatus.end)}</span>
        <span>기간: {windowStatus.durationDays === null ? '—' : `${windowStatus.durationDays}일`}</span>
      </div>

      {windowStatus.state === 'unconfigured' && (
        <p className="experiment-notice" role="status">
          운영자가 GitHub Actions 변수 <code>EXPERIMENT_START_AT</code>, <code>EXPERIMENT_END_AT</code>에 정확히 14일 간격의 ISO 8601 날짜를 설정하고 배포해야 참여가 열립니다.
        </p>
      )}
      {windowStatus.state === 'invalid' && (
        <p className="experiment-error" role="alert">실험 시작일과 종료일은 정확히 14일 간격이어야 합니다. 날짜 설정을 확인해 주세요.</p>
      )}
      {error && <p className="experiment-error" role="alert">{error}</p>}
      {message && <p className="experiment-notice" role="status">{message}</p>}

      {!participant && (
        <div className="participant-enrollment">
          <label htmlFor="persona-choice">참여자 페르소나 (각 참여자는 서로 다른 하나를 배정받아야 합니다)</label>
          <select id="persona-choice" value={personaId} onChange={(event) => setPersonaId(event.target.value)} disabled={windowStatus.state !== 'active'}>
            {PERSONAS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <p className="persona-prompt"><strong>{persona.label} LLM 프롬프트</strong><br />{persona.prompt}<br />이 역할로 응답한 뒤 현재 대시보드에 보이는 지표를 직접 붙여 넣고, 핵심 문제와 다음 행동을 물어보세요. LLM에는 이름·이메일·비밀 정보를 입력하지 마세요.</p>
          <label className="consent-row">
            <input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)} disabled={windowStatus.state !== 'active'} />
            <span>동의합니다. 익명 ID, 페르소나, 배정 그룹, 작업 시간, 평점과 선택적 의견이 이 브라우저에만 저장됩니다. 서버로 자동 전송되지 않으며 기록은 제가 파일로 내보내 공유할 때만 전달됩니다. 이름·이메일·민감 정보는 수집하지 않습니다.</span>
          </label>
          <button type="button" className="experiment-button" onClick={handleEnroll} disabled={windowStatus.state !== 'active'}>
            동의하고 참여 시작
          </button>
        </div>
      )}

      {participant && (
        <div className="participant-workflow">
          <div className="assignment-banner">
            <div><span>익명 참여 ID</span><strong>{participant.participantId}</strong></div>
            <div><span>안정 배정 그룹</span><strong>{participant.assignment === 'variant' ? '변형안 · 단계별 안내' : '대조군 · 기본 화면'}</strong></div>
            <div><span>페르소나</span><strong>{persona.label}</strong></div>
          </div>

          <div className={`experiment-treatment ${participant.assignment}`}>
            <h3>{participant.assignment === 'variant' ? '변형안: 단계별 인사이트 안내' : '대조군: 기본 대시보드'}</h3>
            {participant.assignment === 'variant' ? (
              <ol>
                <li>화면의 지표 중 우선 살펴볼 하나를 고릅니다.</li>
                <li>LLM에 지표와 페르소나 프롬프트를 제공해 문제를 해석합니다.</li>
                <li>검증할 다음 행동 하나를 정하고 피드백을 제출합니다.</li>
              </ol>
            ) : (
              <p>기본 대시보드를 살펴보고, 페르소나 프롬프트를 사용해 핵심 지표와 다음 행동을 직접 정해 주세요.</p>
            )}
          </div>

          <div className="persona-prompt">
            <strong>복사해 사용할 LLM 페르소나 프롬프트</strong>
            <p>{persona.prompt}</p>
            <button type="button" className="secondary-button" onClick={handleCopyPrompt}>{copied ? '복사됨' : '프롬프트 복사'}</button>
          </div>

          {!participant.task && windowStatus.state === 'active' && (
            <button type="button" className="experiment-button" onClick={() => updateParticipant((record) => startParticipantTask(record))}>
              시나리오 시작
            </button>
          )}
          {participant.task && !participant.task.completedAt && windowStatus.state === 'active' && (
            <div className="task-completion">
              <p>LLM에서 답변을 받은 뒤, 대시보드에서 한 가지 지표와 다음 행동을 정했으면 완료를 표시하세요.</p>
              <button type="button" className="experiment-button" onClick={() => updateParticipant((record) => completeParticipantTask(record))}>
                작업 완료 표시
              </button>
            </div>
          )}
          {participant.task && participant.task.completedAt && !participant.feedback && (
            <form className="feedback-form" onSubmit={(event) => {
              event.preventDefault();
              updateParticipant((record) => submitParticipantFeedback(record, {
                usefulness, confidence, llmUsed, comment,
              }));
            }}>
              <h3>참여자 피드백</h3>
              <p>작업 시간: {participant.task.completionSeconds}초 · 설문 평점은 1(낮음)–5(높음)입니다.</p>
              <label>대시보드가 다음 행동을 정하는 데 얼마나 유용했나요?</label>
              <div className="rating-row" role="group" aria-label="유용성 평점">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button type="button" key={rating} aria-label={`유용성 ${rating}점`} aria-pressed={usefulness === rating} onClick={() => setUsefulness(rating)}>{rating}</button>
                ))}
              </div>
              <label>정한 다음 행동에 얼마나 자신이 있나요?</label>
              <div className="rating-row" role="group" aria-label="자신감 평점">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button type="button" key={rating} aria-label={`자신감 ${rating}점`} aria-pressed={confidence === rating} onClick={() => setConfidence(rating)}>{rating}</button>
                ))}
              </div>
              <label className="consent-row">
                <input type="checkbox" checked={llmUsed} onChange={(event) => setLlmUsed(event.target.checked)} />
                <span>선택한 페르소나 프롬프트를 실제 LLM에 사용했습니다. (자기 보고)</span>
              </label>
              <label htmlFor="experiment-comment">선택 의견 (선택 사항, 최대 1,000자; 개인 정보나 비밀을 쓰지 마세요)</label>
              <textarea id="experiment-comment" value={comment} maxLength={1000} onChange={(event) => setComment(event.target.value)} rows="4" />
              <button type="submit" className="experiment-button">피드백 저장</button>
            </form>
          )}
          {participant.feedback && <p className="experiment-notice" role="status">피드백을 이 브라우저에 저장했습니다. 최신 참여 기록을 다시 다운로드해 운영자에게 전달해 주세요.</p>}

          <div className="export-row">
            <button type="button" className="secondary-button" onClick={downloadParticipant}>내 익명 기록 JSON 다운로드</button>
            <button type="button" className="text-button" onClick={deleteParticipant}>내 브라우저 참여 기록 삭제</button>
          </div>
        </div>
      )}

      <details className="collection-panel">
        <summary>운영자: 익명 참여 파일 가져오기 및 지표 보기</summary>
        <p>참여자가 내보낸 JSON을 가져옵니다. 같은 ID의 후속 파일은 기존 기록을 갱신하고, 중복 ID/페르소나 및 유효하지 않은 파일은 거부합니다. 이 브라우저에만 저장됩니다.</p>
        <label htmlFor="participant-files">참여자 JSON 파일 (여러 파일 선택 가능, 각 1 MiB 이하)</label>
        <input id="participant-files" type="file" accept=".json,application/json" multiple onChange={handleImport} />
        {importSummary && <p className="import-summary" role="status">{importSummary}</p>}
        <div className="experiment-summary">
          <p><strong>{summary.participantCount}</strong>명 참여 · 서로 다른 페르소나 {summary.personaCoverage}/10 · 의사결정 증거 {summary.evidenceReady ? '조건 충족' : '대기 중'}</p>
          <table>
            <thead><tr><th>지표</th><th>대조군</th><th>변형안</th></tr></thead>
            <tbody>
              <tr><th>배정 / 작업 시작 / 완료</th><td>{summary.cohorts.control.assigned} / {summary.cohorts.control.started} / {summary.cohorts.control.completed}</td><td>{summary.cohorts.variant.assigned} / {summary.cohorts.variant.started} / {summary.cohorts.variant.completed}</td></tr>
              <tr><th>작업 완료율</th><td>{meanLabel(summary.cohorts.control.completionRate === null ? null : summary.cohorts.control.completionRate * 100, '%')}</td><td>{meanLabel(summary.cohorts.variant.completionRate === null ? null : summary.cohorts.variant.completionRate * 100, '%')}</td></tr>
              <tr><th>완료 시간 평균</th><td>{meanLabel(summary.cohorts.control.meanCompletionSeconds, '초')}</td><td>{meanLabel(summary.cohorts.variant.meanCompletionSeconds, '초')}</td></tr>
              <tr><th>설문 응답 / 유용성 평균</th><td>{summary.cohorts.control.feedbackResponses} / {meanLabel(summary.cohorts.control.meanUsefulness, '/5')}</td><td>{summary.cohorts.variant.feedbackResponses} / {meanLabel(summary.cohorts.variant.meanUsefulness, '/5')}</td></tr>
              <tr><th>자신감 평균</th><td>{meanLabel(summary.cohorts.control.meanConfidence, '/5')}</td><td>{meanLabel(summary.cohorts.variant.meanConfidence, '/5')}</td></tr>
            </tbody>
          </table>
          {summary.blockers.length > 0 && (
            <div className="evidence-blockers"><strong>결정 전 필요한 근거</strong><ul>{summary.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul></div>
          )}
          <p className="pending-decision"><strong>결정: 미정.</strong> 지표는 관찰값일 뿐입니다. 14일 종료와 최소 표본 기준을 충족해도 Pivot/Persevere는 사람이 원자료와 한계를 검토한 뒤 기록해야 합니다.</p>
        </div>
        <div className="export-row">
          <button type="button" className="secondary-button" onClick={downloadCsv}>현재 가져온 기록 CSV 다운로드</button>
          <span>{records.length}개 고유 참여자 기록 · 데이터가 없으면 지표는 표시되지 않습니다.</span>
        </div>
      </details>
    </section>
  );
}

export default ExperimentPanel;
