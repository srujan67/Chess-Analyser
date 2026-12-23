import {
  describePositionEvaluation,
  getWhiteAdvantagePercent,
} from '../services/evaluationBar';

export default function EvaluationBar({ evaluation = null, fen = '' }) {
  const whitePercent = getWhiteAdvantagePercent(evaluation, fen);
  const description = describePositionEvaluation(evaluation, fen);

  return (
    <aside className="board-evaluation" aria-label="Position evaluation">
      <span className="board-evaluation-label" aria-hidden="true">B</span>
      <div
        className={`board-evaluation-track ${whitePercent === null ? 'unavailable' : ''}`}
        role="img"
        aria-label={description}
      >
        {whitePercent !== null && (
          <span
            className="board-evaluation-white"
            style={{ height: `${whitePercent}%` }}
          />
        )}
      </div>
      <span className="board-evaluation-label" aria-hidden="true">W</span>
    </aside>
  );
}
