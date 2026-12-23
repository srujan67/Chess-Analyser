import { useMemo } from 'react';
import { buildGameCoaching } from '../services/coachingService';
import { getClassificationPresentation } from '../services/classificationPresentation';

function classificationStyle(classification) {
  const presentation = getClassificationPresentation(classification);
  return presentation ? `coach-event-${presentation.style}` : '';
}

function getNavigationTargets(events, currentMoveIndex) {
  const selectedIndex = events.findIndex(
    (event) => event.plyNumber === currentMoveIndex,
  );
  if (selectedIndex >= 0) {
    return {
      selectedIndex,
      previousIndex: selectedIndex > 0 ? selectedIndex - 1 : -1,
      nextIndex: selectedIndex < events.length - 1 ? selectedIndex + 1 : -1,
    };
  }

  let previousIndex = -1;
  for (let index = 0; index < events.length; index += 1) {
    if (events[index].plyNumber < currentMoveIndex) previousIndex = index;
  }

  return {
    selectedIndex: -1,
    previousIndex,
    nextIndex: events.findIndex((event) => event.plyNumber > currentMoveIndex),
  };
}

function EmptyState({ status, error, onAnalyze, onRetry }) {
  if (status === 'saving') {
    return (
      <p className="coach-state-message" role="status">
        Saving the game to your library before opening its engine coaching…
      </p>
    );
  }
  if (status === 'loading') {
    return <p className="coach-state-message" role="status">Checking the engine’s notes…</p>;
  }
  if (status === 'analyzing') {
    return (
      <div className="coach-state-message" role="status">
        <span className="coach-loading-dot" aria-hidden="true" />
        Stockfish is reviewing the moves. Its tiny calculator brain is on the case…
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="coach-state-message coach-state-error" role="alert">
        <p>{error || 'Could not load this game’s analysis.'}</p>
        <button type="button" className="btn btn-secondary coach-action" onClick={onRetry}>
          Retry loading
        </button>
      </div>
    );
  }
  if (status === 'not-analyzed') {
    return (
      <div className="coach-state-message">
        <span className="coach-state-icon" aria-hidden="true">♟</span>
        <h3>No engine notes yet</h3>
        <p>Ask Stockfish to review this saved game. We’ll use that completed analysis for the coaching cards.</p>
        <button type="button" className="btn btn-primary coach-action" onClick={onAnalyze}>
          Analyze game
        </button>
      </div>
    );
  }
  if (status === 'local') {
    return (
      <div className="coach-state-message">
        <span className="coach-state-icon" aria-hidden="true">♟</span>
        <h3>Game is loaded locally</h3>
        <p>Save the game to your library first, then Stockfish can build coaching notes from its stored analysis.</p>
      </div>
    );
  }
  return (
    <div className="coach-state-message">
      <span className="coach-state-icon" aria-hidden="true">♟</span>
      <h3>Your coach is ready</h3>
      <p>Load a saved game to review the strong moves, the wobbly ones, and everything Stockfish can actually prove.</p>
    </div>
  );
}

function MovesVisibilityControl({ isCollapsed, onToggle }) {
  return (
    <button
      type="button"
      className="moves-visibility-control"
      onClick={onToggle}
      aria-controls="moves-panel"
      aria-expanded={!isCollapsed}
      aria-label={isCollapsed ? 'Show Moves panel' : 'Hide Moves panel'}
      title={isCollapsed ? 'Show Moves panel' : 'Hide Moves panel'}
    >
      <span aria-hidden="true">{isCollapsed ? '+' : '−'}</span>
      <span>{isCollapsed ? 'Show Moves' : 'Hide Moves'}</span>
    </button>
  );
}

export default function SuggestionsPanel({
  analysis = null,
  analysisStatus = 'empty',
  analysisError = '',
  currentMoveIndex = 0,
  moves = [],
  headers = {},
  isMovesCollapsed = false,
  onToggleMoves,
  onSelectMove,
  onAnalyze,
  onRetry,
}) {
  const coaching = useMemo(
    () => buildGameCoaching(analysis, moves),
    [analysis, moves],
  );
  const events = coaching.events;
  const summary = coaching.summary;
  const { selectedIndex, previousIndex, nextIndex } = getNavigationTargets(
    events,
    currentMoveIndex,
  );
  const selectedMove = coaching.moves.find(
    (move) => move.plyNumber === currentMoveIndex,
  );

  if (analysisStatus !== 'ready' || !analysis) {
    return (
      <section id="chess-coach-panel" className="panel suggestions-panel" aria-labelledby="suggestions-panel-title">
        <div className="panel-header">
          <div className="panel-header-title-group">
            <span className="panel-icon coach-header-icon" aria-hidden="true">♟</span>
            <h2 id="suggestions-panel-title" className="panel-title">Chess Coach</h2>
          </div>
          <div className="panel-header-actions">
            <span className="badge badge-subtle">Stockfish</span>
            <MovesVisibilityControl
              isCollapsed={isMovesCollapsed}
              onToggle={onToggleMoves}
            />
          </div>
        </div>
        <div className="panel-body suggestions-body">
          <EmptyState
            status={analysisStatus}
            error={analysisError}
            onAnalyze={onAnalyze}
            onRetry={onRetry}
          />
        </div>
      </section>
    );
  }

  if (!summary || summary.totalMovesAnalyzed === 0) {
    return (
      <section id="chess-coach-panel" className="panel suggestions-panel" aria-labelledby="suggestions-panel-title">
        <div className="panel-header">
          <div className="panel-header-title-group">
            <span className="panel-icon coach-header-icon" aria-hidden="true">♟</span>
            <h2 id="suggestions-panel-title" className="panel-title">Chess Coach</h2>
          </div>
          <div className="panel-header-actions">
            <span className="badge badge-subtle">Depth {analysis.depth ?? '—'}</span>
            <MovesVisibilityControl
              isCollapsed={isMovesCollapsed}
              onToggle={onToggleMoves}
            />
          </div>
        </div>
        <div className="panel-body suggestions-body">
          <div className="coach-state-message">
            <h3>No move results were returned</h3>
            <p>This completed analysis does not contain usable per-move classifications.</p>
          </div>
        </div>
      </section>
    );
  }

  const counts = summary.counts;
  const bestOrAcceptable = coaching.moves.filter(
    (move) => move.classification === 'best_or_acceptable',
  ).length;
  const result = headers.Result && headers.Result !== '*'
    ? headers.Result
    : 'Result not recorded';
  const selectedColor = selectedMove?.color;
  const playerName = selectedColor === 'w'
    ? headers.White || 'White'
    : selectedColor === 'b'
      ? headers.Black || 'Black'
      : 'Player';
  const selectedMoveNumber = selectedMove
    ? `${Math.ceil(selectedMove.plyNumber / 2)}.${selectedMove.color === 'b' ? '..' : ''}`
    : null;

  return (
    <section id="chess-coach-panel" className="panel suggestions-panel" aria-labelledby="suggestions-panel-title">
      <div className="panel-header">
        <div className="panel-header-title-group">
          <span className="panel-icon coach-header-icon" aria-hidden="true">♟</span>
          <h2 id="suggestions-panel-title" className="panel-title">Chess Coach</h2>
        </div>
        <div className="panel-header-actions">
          <span className="badge badge-subtle">
            {analysis.engineVersion || 'Stockfish'} · depth {analysis.depth ?? '—'}
          </span>
          <MovesVisibilityControl
            isCollapsed={isMovesCollapsed}
            onToggle={onToggleMoves}
          />
        </div>
      </div>

      <div className="panel-body suggestions-body">
        <div className="coach-results">
          <div className="coach-overview">
            <div className="coach-game-meta">
              <strong>{headers.White || 'White'}</strong>
              <span aria-hidden="true">vs</span>
              <strong>{headers.Black || 'Black'}</strong>
              <span className="game-result-badge">{result}</span>
            </div>
            <div className="coach-stat-grid" aria-label="Game review summary">
              <div className="coach-stat coach-stat-good">
                <strong>{bestOrAcceptable}</strong>
                <span>Best / acceptable</span>
              </div>
              <div className="coach-stat coach-stat-inaccuracy">
                <strong>{counts.white.inaccuracy + counts.black.inaccuracy}</strong>
                <span>Inaccuracies</span>
              </div>
              <div className="coach-stat coach-stat-mistake">
                <strong>{counts.white.mistake + counts.black.mistake}</strong>
                <span>Mistakes</span>
              </div>
              <div className="coach-stat coach-stat-blunder">
                <strong>{counts.white.blunder + counts.black.blunder}</strong>
                <span>Blunders</span>
              </div>
            </div>
          </div>

          <div className="coach-events-heading">
            <div>
              <h3>Move insight</h3>
              <p>{events.length} coaching {events.length === 1 ? 'moment' : 'moments'}</p>
            </div>
            <div className="coach-event-navigation" aria-label="Coaching event navigation">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onSelectMove?.(events[previousIndex]?.plyNumber)}
                disabled={previousIndex < 0}
                aria-label="Previous coaching event"
                title="Previous coaching event"
              >
                <span aria-hidden="true">←</span>
              </button>
              <span aria-live="polite" aria-atomic="true">
                {selectedIndex >= 0 ? `${selectedIndex + 1}/${events.length}` : '—'}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onSelectMove?.(events[nextIndex]?.plyNumber)}
                disabled={nextIndex < 0}
                aria-label="Next coaching event"
                title="Next coaching event"
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          {selectedMove ? (
            <article
              className={`coach-active-insight ${classificationStyle(selectedMove.classification)}`}
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="coach-event-topline">
                <span className={`coach-event-side coach-side-${selectedMove.color || 'unknown'}`}>
                  <span className="coach-player-dot" aria-hidden="true" />
                  {playerName}
                </span>
                <span className="coach-event-move-number">{selectedMoveNumber}</span>
                <span className="coach-classification">
                  <span aria-hidden="true">{selectedMove.symbol}</span> {selectedMove.label}
                </span>
              </div>
              <p className="coach-active-move">
                Played <strong>{selectedMove.playedSan || 'Move unavailable'}</strong>
              </p>
              <h4>{selectedMove.explanation.headline}</h4>
              <p className="coach-evaluation">{selectedMove.explanation.shortInsight}</p>
              {selectedMove.explanation.coachingTip && (
                <p className="coach-insight-lesson">
                  <strong>Try next time:</strong> {selectedMove.explanation.coachingTip}
                </p>
              )}
              <details className="coach-why-details">
                <summary>Why?</summary>
                <div className="coach-why-content">
                  <p>{selectedMove.explanation.whatHappened}</p>
                  {selectedMove.explanation.whyItWasProblematic && (
                    <p>{selectedMove.explanation.whyItWasProblematic}</p>
                  )}
                  <p>{selectedMove.explanation.betterIdea}</p>
                </div>
              </details>
            </article>
          ) : (
            <div className="coach-no-insight" aria-live="polite">
              {currentMoveIndex === 0
                ? 'Starting position — choose a move to see its engine notes.'
                : 'No stored classification is available for this move.'}
            </div>
          )}

          {events.length === 0 ? (
            <div className="coach-all-good">
              <span aria-hidden="true">✨</span>
              <div>
                <strong>Nothing flagged by Stockfish</strong>
                <p>Your analyzed moves stayed in its best-or-acceptable category.</p>
              </div>
            </div>
          ) : (
            <div className="coach-moment-list" aria-label="Coaching moments">
              {events.map((event) => {
                const active = event.plyNumber === currentMoveIndex;
                const color = event.color === 'w' ? 'White' : event.color === 'b' ? 'Black' : 'Player';
                const moveName = event.playedSan || 'Move';

                return (
                  <button
                    type="button"
                    key={`${event.moveId ?? event.plyNumber}-${event.classification}`}
                    className={`coach-moment ${classificationStyle(event.classification)} ${active ? 'active' : ''}`}
                    onClick={() => onSelectMove?.(event.plyNumber)}
                    aria-pressed={active}
                    aria-label={`${color}, move ${Math.ceil(event.plyNumber / 2)}, ${event.label}: ${moveName}${active ? ', currently selected' : ', select to show on board'}`}
                  >
                    <span className="coach-moment-move">
                      <span>{Math.ceil(event.plyNumber / 2)}.{event.color === 'b' ? '..' : ''} {moveName}</span>
                      <span className="coach-classification">
                        <span aria-hidden="true">{event.symbol}</span> {event.label}
                      </span>
                    </span>
                    <span className="coach-moment-player">{color}</span>
                    <span className="coach-moment-headline">{event.explanation.headline}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
