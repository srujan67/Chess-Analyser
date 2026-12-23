import { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import Chessboard from './components/Chessboard';
import SuggestionsPanel from './components/SuggestionsPanel';
import MoveHistory from './components/MoveHistory';
import ImportModal from './components/ImportModal';
import SavedGamesModal from './components/SavedGamesModal';
import {
  DEFAULT_STARTING_FEN,
  getNavigationIndex,
} from './services/chessService';
import { getEvaluationAtPly } from './services/evaluationBar';
import { analyzeGame, getGameAnalysis } from './services/gameApi';
import {
  getPanelFlexWeights,
  getPanelWidthBounds,
  resizePanelWidths,
} from './services/panelResize';
import './App.css';

export default function App() {
  const coachColumnRef = useRef(null);
  const movesColumnRef = useRef(null);
  const splitterDragRef = useRef(null);
  const [panelFlexWeights, setPanelFlexWeights] = useState({ coach: 1, moves: 0.7 });
  const [isMovesCollapsed, setIsMovesCollapsed] = useState(false);
  const [isResizingPanels, setIsResizingPanels] = useState(false);
  const [gameData, setGameData] = useState({
    moves: [],
    positions: [DEFAULT_STARTING_FEN],
    headers: {},
    totalMoves: 0,
    gameId: null,
    saveStatus: 'none',
  });
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [gameSource, setGameSource] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSavedGamesOpen, setIsSavedGamesOpen] = useState(false);
  const [gameAnalysis, setGameAnalysis] = useState(null);
  const [analysisStatus, setAnalysisStatus] = useState('empty');
  const [analysisError, setAnalysisError] = useState('');
  const analysisRequestInProgress = useRef(false);
  const activeGameId = useRef(null);
  const [analysisReloadKey, setAnalysisReloadKey] = useState(0);

  const applyCoachWidth = (coachWidth, panelTotalWidth) => {
    const weights = getPanelFlexWeights(coachWidth, panelTotalWidth);
    if (weights) setPanelFlexWeights(weights);
  };

  const handleSplitterPointerDown = (event) => {
    if (event.button !== 0 || !event.isPrimary || isMovesCollapsed) return;
    const coachWidth = coachColumnRef.current?.getBoundingClientRect().width;
    const movesWidth = movesColumnRef.current?.getBoundingClientRect().width;
    if (!Number.isFinite(coachWidth) || !Number.isFinite(movesWidth)) return;

    const panelTotalWidth = coachWidth + movesWidth;
    if (!getPanelWidthBounds(panelTotalWidth)) return;

    event.preventDefault();
    splitterDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startCoachWidth: coachWidth,
      panelTotalWidth,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizingPanels(true);
  };

  const handleSplitterPointerMove = (event) => {
    const drag = splitterDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    const widths = resizePanelWidths(
      drag.startCoachWidth,
      drag.panelTotalWidth,
      event.clientX - drag.startX,
    );
    if (widths) applyCoachWidth(widths.coachWidth, drag.panelTotalWidth);
  };

  const endSplitterDrag = (event) => {
    if (splitterDragRef.current?.pointerId !== event.pointerId) return;
    splitterDragRef.current = null;
    setIsResizingPanels(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleSplitterKeyDown = (event) => {
    const coachWidth = coachColumnRef.current?.getBoundingClientRect().width;
    const movesWidth = movesColumnRef.current?.getBoundingClientRect().width;
    if (!Number.isFinite(coachWidth) || !Number.isFinite(movesWidth)) return;

    const panelTotalWidth = coachWidth + movesWidth;
    const bounds = getPanelWidthBounds(panelTotalWidth);
    if (!bounds) return;

    let deltaX;
    if (event.key === 'ArrowLeft') deltaX = -24;
    else if (event.key === 'ArrowRight') deltaX = 24;
    else if (event.key === 'Home') deltaX = bounds.minCoachWidth - coachWidth;
    else if (event.key === 'End') deltaX = bounds.maxCoachWidth - coachWidth;
    else return;

    event.preventDefault();
    event.stopPropagation();
    const widths = resizePanelWidths(coachWidth, panelTotalWidth, deltaX);
    if (widths) applyCoachWidth(widths.coachWidth, panelTotalWidth);
  };

  const handleGameLoaded = (parsedResult, sourceName) => {
    activeGameId.current = null;
    setGameData({
      moves: parsedResult.moves || [],
      positions: parsedResult.positions || [DEFAULT_STARTING_FEN],
      headers: parsedResult.headers || {},
      totalMoves: parsedResult.totalMoves || 0,
      gameId: null,
      saveStatus: 'saving',
    });
    // Start at move 1 so the user immediately sees the first move on the board
    setCurrentMoveIndex(parsedResult.totalMoves > 0 ? 1 : 0);
    setGameSource(sourceName);
    setGameAnalysis(null);
    setAnalysisStatus('saving');
    setAnalysisError('');
  };

  const handleGameSaved = (gameId) => {
    activeGameId.current = gameId;
    setGameData((currentGame) => ({
      ...currentGame,
      gameId,
      saveStatus: 'saved',
    }));
    setAnalysisStatus('loading');
    setAnalysisReloadKey((key) => key + 1);
  };

  const handleGameSaveFailed = () => {
    setAnalysisStatus('local');
    setGameData((currentGame) => ({
      ...currentGame,
      saveStatus: 'local',
    }));
  };

  const handleSavedGameLoaded = (parsedResult, savedGame) => {
    activeGameId.current = savedGame.id;
    setGameData({
      moves: parsedResult.moves,
      positions: parsedResult.positions,
      headers: parsedResult.headers || {},
      totalMoves: parsedResult.totalMoves,
      gameId: savedGame.id,
      saveStatus: 'saved',
    });
    setCurrentMoveIndex(parsedResult.totalMoves > 0 ? 1 : 0);
    setGameSource(`Saved game #${savedGame.id}`);
    setGameAnalysis(null);
    setAnalysisStatus('loading');
    setAnalysisError('');
    setAnalysisReloadKey((key) => key + 1);
  };

  const handleOpenSavedGames = () => {
    setIsSavedGamesOpen(true);
  };

  const handleNavigate = useCallback(
    (action) => {
      setCurrentMoveIndex((prev) =>
        getNavigationIndex(action, prev, gameData.totalMoves)
      );
    },
    [gameData.totalMoves]
  );

  const handleSelectMove = (index) => {
    if (index >= 0 && index <= gameData.totalMoves) {
      setCurrentMoveIndex(index);
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (!gameData.gameId) return undefined;
    getGameAnalysis(gameData.gameId)
      .then((analysis) => {
        if (cancelled) return;
        setGameAnalysis(analysis);
        setAnalysisStatus(analysis ? 'ready' : 'not-analyzed');
      })
      .catch((error) => {
        if (cancelled) return;
        setAnalysisError(error.message);
        setAnalysisStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [gameData.gameId, analysisReloadKey]);

  const handleAnalyzeGame = async () => {
    if (
      !gameData.gameId ||
      gameAnalysis ||
      analysisRequestInProgress.current
    ) {
      return;
    }

    const requestedGameId = gameData.gameId;
    analysisRequestInProgress.current = true;
    setAnalysisStatus('analyzing');
    setAnalysisError('');
    try {
      const analysis = await analyzeGame(requestedGameId);
      if (String(activeGameId.current) === String(requestedGameId)) {
        setGameAnalysis(analysis);
        setAnalysisStatus('ready');
      }
    } catch (error) {
      if (String(activeGameId.current) === String(requestedGameId)) {
        setAnalysisError(error.message);
        setAnalysisStatus('error');
      }
    } finally {
      analysisRequestInProgress.current = false;
    }
  };

  const handleRetryAnalysisLoad = async () => {
    if (!gameData.gameId) return;
    const requestedGameId = gameData.gameId;
    setAnalysisStatus('loading');
    setAnalysisError('');
    try {
      const analysis = await getGameAnalysis(requestedGameId);
      if (String(activeGameId.current) === String(requestedGameId)) {
        setGameAnalysis(analysis);
        setAnalysisStatus(analysis ? 'ready' : 'not-analyzed');
      }
    } catch (error) {
      if (String(activeGameId.current) === String(requestedGameId)) {
        setAnalysisError(error.message);
        setAnalysisStatus('error');
      }
    }
  };

  // Keyboard shortcuts for desktop: Left (prev), Right (next), Home (start), End (last)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Avoid intercepting keystrokes when typing in textarea or input, or if modal is open
      if (
        isImportModalOpen ||
        isSavedGamesOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNavigate('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNavigate('next');
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleNavigate('start');
      } else if (e.key === 'End') {
        e.preventDefault();
        handleNavigate('end');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNavigate, isImportModalOpen, isSavedGamesOpen]);

  const currentFen =
    gameData.positions[currentMoveIndex] || DEFAULT_STARTING_FEN;
  const currentMove =
    currentMoveIndex > 0 ? gameData.moves[currentMoveIndex - 1] : null;
  const positionEvaluation = getEvaluationAtPly(gameAnalysis, currentMoveIndex);
  const coachFlexShare = Math.round(
    (panelFlexWeights.coach / (panelFlexWeights.coach + panelFlexWeights.moves)) * 100,
  );
  const dashboardStyle = {
    '--coach-panel-flex': `${panelFlexWeights.coach}fr`,
    '--moves-panel-flex': `${panelFlexWeights.moves}fr`,
    '--collapsed-coach-flex': `${panelFlexWeights.coach + panelFlexWeights.moves}fr`,
  };

  return (
    <div className="app-container">
      <Header
        onOpenImport={() => setIsImportModalOpen(true)}
        onOpenSavedGames={handleOpenSavedGames}
      />

      <main
        className={`dashboard-layout-3col ${isMovesCollapsed ? 'moves-collapsed' : ''} ${isResizingPanels ? 'is-resizing' : ''}`}
        style={dashboardStyle}
      >
        {/* Left column: Chessboard and controls (largest area) */}
        <section className="dashboard-col board-column" aria-label="Chessboard Section">
          <Chessboard
            currentFen={currentFen}
            currentMove={currentMove}
            currentMoveIndex={currentMoveIndex}
            totalMoves={gameData.totalMoves}
            headers={gameData.headers}
            positionEvaluation={positionEvaluation}
            onNavigate={handleNavigate}
          />
        </section>

        {/* Middle column: Stockfish-powered chess coaching */}
        <section
          className="dashboard-col suggestions-column"
          aria-label="Suggestions Section"
          ref={coachColumnRef}
        >
          <SuggestionsPanel
            analysis={gameAnalysis}
            analysisStatus={analysisStatus}
            analysisError={analysisError}
            currentMoveIndex={currentMoveIndex}
            moves={gameData.moves}
            headers={gameData.headers}
            isMovesCollapsed={isMovesCollapsed}
            onToggleMoves={() => setIsMovesCollapsed((collapsed) => !collapsed)}
            onSelectMove={handleSelectMove}
            onAnalyze={handleAnalyzeGame}
            onRetry={handleRetryAnalysisLoad}
          />
        </section>

        <div
          className="panel-splitter"
          role="separator"
          aria-label="Resize Chess Coach and Moves panels"
          aria-orientation="vertical"
          aria-controls="chess-coach-panel moves-panel"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={coachFlexShare}
          aria-valuetext={`${coachFlexShare}% Chess Coach, ${100 - coachFlexShare}% Moves`}
          tabIndex={isMovesCollapsed ? -1 : 0}
          onPointerDown={handleSplitterPointerDown}
          onPointerMove={handleSplitterPointerMove}
          onPointerUp={endSplitterDrag}
          onPointerCancel={endSplitterDrag}
          onLostPointerCapture={endSplitterDrag}
          onKeyDown={handleSplitterKeyDown}
        />

        {/* Right column: Move History */}
        <section
          id="moves-panel"
          className="dashboard-col moves-column"
          aria-label="Move History Section"
          ref={movesColumnRef}
          aria-hidden={isMovesCollapsed}
        >
          <MoveHistory
            moves={gameData.moves}
            analysis={analysisStatus === 'ready' ? gameAnalysis : null}
            currentMoveIndex={currentMoveIndex}
            headers={gameData.headers}
            onSelectMove={handleSelectMove}
          />
        </section>
      </main>

      <footer className="footer">
        <p>
          Chess Analyser &bull; Review your games and improve your play &bull;{' '}
          {gameSource ? (
            <>
              Loaded: {gameSource}
              {gameData.saveStatus === 'saving' && ' · Saving to database...'}
              {gameData.saveStatus === 'saved' && ` · Saved (ID: ${gameData.gameId})`}
              {gameData.saveStatus === 'local' && ' · Loaded locally (not saved)'}
            </>
          ) : (
            'No game loaded (Click "Import PGN" to start)'
          )}
        </p>
      </footer>

      {/* PGN Import Modal Dialog */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onGameLoaded={handleGameLoaded}
        onGameSaved={handleGameSaved}
        onGameSaveFailed={handleGameSaveFailed}
      />
      <SavedGamesModal
        isOpen={isSavedGamesOpen}
        onClose={() => setIsSavedGamesOpen(false)}
        onGameLoaded={handleSavedGameLoaded}
      />
    </div>
  );
}
