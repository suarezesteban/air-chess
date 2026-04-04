'use client';

import { useRef, useCallback, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { NormalizedLandmark } from '@mediapipe/tasks-vision';
import HandTracker from '@/components/HandTracker';
import { useChessInteraction } from '@/hooks/useChessInteraction';
import { getCursorState } from '@/lib/gestures';
import { CursorSmoother } from '@/lib/smoothing';
import { BOARD_PX } from '@/lib/constants';

const ChessBoard3D = dynamic(() => import('@/components/ChessBoard3D'), { ssr: false });

export default function Home() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const smootherRef = useRef(new CursorSmoother());
  const { state, frameRef, update, resetGame } = useChessInteraction();
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [webcamVisible, setWebcamVisible] = useState(true);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const webcamContainerRef = useRef<HTMLDivElement>(null);
  const draggingWebcam = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const moveLogRef = useRef<HTMLDivElement>(null);

  // Sound effects
  const moveSoundRef = useRef<HTMLAudioElement | null>(null);
  const captureSoundRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    moveSoundRef.current = new Audio('/sounds/piece-move.mp3');
    captureSoundRef.current = new Audio('/sounds/piece-capture.mp3');
  }, []);

  // Play sound on move
  const prevMoveCount = useRef(0);
  useEffect(() => {
    if (state.moveCount > prevMoveCount.current) {
      const sound = state.lastMoveWasCapture ? captureSoundRef.current : moveSoundRef.current;
      if (sound) { sound.currentTime = 0; sound.play().catch(() => {}); }
      prevMoveCount.current = state.moveCount;
    }
  }, [state.moveCount, state.lastMoveWasCapture]);

  // Auto-scroll move log
  useEffect(() => {
    moveLogRef.current?.scrollTo({ top: moveLogRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.moveLog.length]);

  const handleResults = useCallback(
    (landmarks: NormalizedLandmark[]) => {
      const raw = getCursorState(landmarks, BOARD_PX, BOARD_PX, 0, 0);
      const smoothed = smootherRef.current.update(raw);
      update(smoothed);
    },
    [update]
  );

  const handleCameraError = useCallback((error: string) => {
    setCameraError(error);
  }, []);

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">
      {/* 3D Chess Board */}
      <div className="absolute inset-0">
        <ChessBoard3D state={state} frameRef={frameRef} />
      </div>

      {/* Webcam */}
      <div
        ref={webcamContainerRef}
        className="fixed z-40 select-none cursor-grab active:cursor-grabbing"
        style={{ left: 8, bottom: 40 }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          draggingWebcam.current = true;
          const rect = e.currentTarget.getBoundingClientRect();
          dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingWebcam.current || !webcamContainerRef.current) return;
          const el = webcamContainerRef.current;
          el.style.left = `${Math.max(0, e.clientX - dragOffset.current.x)}px`;
          el.style.bottom = `${Math.max(0, window.innerHeight - e.clientY - (el.offsetHeight - dragOffset.current.y))}px`;
        }}
        onPointerUp={() => { draggingWebcam.current = false; }}
      >
        <div className={`rounded-lg overflow-hidden transition-all duration-300 ${webcamVisible ? 'w-28 h-20 sm:w-64 sm:h-48' : 'w-0 h-0'}`}>
          <video
            ref={videoRef}
            className="w-full h-full object-cover pointer-events-none"
            style={{ transform: 'scaleX(-1)' }}
            playsInline
            muted
          />
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); setWebcamVisible(v => !v); }}
          className={`flex items-center justify-center text-zinc-500 hover:text-white transition-colors cursor-pointer ${webcamVisible ? 'mt-1' : ''}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {webcamVisible ? (
              <>
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </>
            ) : (
              <>
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </>
            )}
          </svg>
        </button>
      </div>

      <HandTracker onResults={handleResults} videoRef={videoRef} onError={handleCameraError} />

      {/* Camera error */}
      {cameraError && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/80">
          <div className="text-center font-[GeistPixel] tracking-wider">
            <div className="text-red-400 text-sm mb-2">Camera error</div>
            <div className="text-zinc-400 text-xs max-w-xs">{cameraError}</div>
          </div>
        </div>
      )}

      {/* Top bar — title left, turn center, moves right — all aligned */}
      <div className="fixed top-0 left-0 right-0 z-30 flex items-start justify-between px-3 pt-3 sm:px-4 sm:pt-4 pointer-events-none">
        {/* Title */}
        <div className="font-[GeistPixel] pointer-events-auto">
          <h1 className="text-xl sm:text-2xl text-white tracking-widest">AIR CHESS</h1>
          <div className="text-[10px] sm:text-xs text-zinc-600 tracking-widest">vs Grok 4.20 Beta</div>
        </div>

        {/* Turn indicator */}
        <div className="font-[GeistPixel] text-center pt-1">
          {state.thinking ? (
            <div className="text-yellow-400 text-sm sm:text-base tracking-widest animate-pulse">Grok is thinking...</div>
          ) : (
            <div className="text-zinc-300 text-sm sm:text-base tracking-widest">
              {state.turn === 'white' ? '○' : '●'} {state.turn}&apos;s turn
            </div>
          )}
          {state.isCheck && (
            <div className="text-red-400 text-xs sm:text-sm tracking-widest mt-1">Check</div>
          )}
        </div>

        {/* Move log */}
        <div className="pointer-events-auto">
          <div className="w-28 sm:w-44">
            {state.moveLog.length > 0 && (
              <div ref={moveLogRef} className="max-h-40 sm:max-h-64 overflow-y-auto bg-black/60 border border-white/10 rounded-lg p-2 sm:p-3 font-mono text-[10px] sm:text-xs">
                <div className="flex justify-between items-center mb-1 sm:mb-2">
                  <span className="text-zinc-500 text-[9px] sm:text-[10px] tracking-widest font-[GeistPixel]">Moves</span>
                  <button onClick={resetGame} className="text-zinc-600 hover:text-white text-[9px] sm:text-[10px] tracking-widest font-[GeistPixel] cursor-pointer transition-colors">New game</button>
                </div>
                <div className="flex flex-col gap-0.5">
                  {Array.from({ length: Math.ceil(state.moveLog.length / 2) }, (_, i) => (
                    <div key={i} className="flex gap-1 sm:gap-2">
                      <span className="text-zinc-600 w-4 sm:w-5 text-right">{i + 1}.</span>
                      <span className="text-zinc-300 w-10 sm:w-12">{state.moveLog[i * 2]}</span>
                      {state.moveLog[i * 2 + 1] && <span className="text-zinc-500 w-10 sm:w-12">{state.moveLog[i * 2 + 1]}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Instructions — hidden on mobile */}
      <div className="hidden sm:block fixed bottom-12 right-4 w-44 bg-black/40 border border-white/5 rounded-lg p-3 font-[GeistPixel] text-[10px] text-zinc-600 leading-relaxed">
        <div className="flex flex-col gap-1.5">
          <div><span className="text-zinc-400">Pinch</span> to grab a piece</div>
          <div><span className="text-zinc-400">Drag</span> to move it</div>
          <div><span className="text-zinc-400">Release</span> to place</div>
          <div><span className="text-zinc-400">Flick</span> in a direction to auto-place</div>
          <div><span className="text-zinc-400">Drop on origin</span> to cancel</div>
        </div>
      </div>

      {/* Rate limited modal */}
      {state.rateLimited && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
          <div className="text-center font-[GeistPixel] max-w-sm mx-4">
            <div className="text-xl sm:text-2xl text-white tracking-widest mb-3">You&apos;ve reached the limit</div>
            <div className="text-zinc-400 text-xs sm:text-sm leading-relaxed mb-2">
              You&apos;ve used all 40 moves available in this demo.
            </div>
            <div className="text-zinc-500 text-xs sm:text-sm leading-relaxed mb-6">
              Want to keep playing? Fork this app on v0, add your own API key, and make it yours.
            </div>
            <a
              href="https://v0.app/templates/air-chess-f7Ir4nwiRLc"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-6 py-2.5 bg-white text-black text-sm tracking-widest hover:bg-zinc-200 transition-all"
            >
              Fork on v0
            </a>
          </div>
        </div>
      )}

      {/* Game over modal */}
      {state.gameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="text-center font-[GeistPixel]">
            <div className="text-2xl sm:text-3xl text-white tracking-widest mb-2">
              {state.gameOver === 'checkmate' ? (state.turn === 'white' ? 'Grok wins' : 'You win!') : 'Draw'}
            </div>
            <div className="text-zinc-500 text-sm tracking-widest mb-6">
              {state.gameOver === 'checkmate' ? 'Checkmate' : state.gameOver === 'stalemate' ? 'Stalemate' : 'Draw'}
            </div>
            <button
              onClick={resetGame}
              className="px-6 py-2 border border-white/20 text-zinc-300 text-sm tracking-widest hover:bg-white hover:text-black transition-all cursor-pointer"
            >
              New game
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="fixed bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 sm:gap-5 text-zinc-600 text-[10px] sm:text-xs font-[GeistPixel] whitespace-nowrap">
        <a href="https://x.com/estebansuarez" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">@estebansuarez</a>
        <span className="text-zinc-800">|</span>
        <button onClick={() => setShowHowItWorks(true)} className="hover:text-white transition-colors cursor-pointer">How it works</button>
        <span className="text-zinc-800">|</span>
        <a href="https://v0.app/templates/air-chess-f7Ir4nwiRLc" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Open in v0</a>
      </div>

      {/* How It Works modal */}
      {showHowItWorks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85" onClick={() => setShowHowItWorks(false)}>
          <div className="bg-zinc-950 border border-white/10 rounded-xl p-6 sm:p-8 max-w-md mx-4 font-[GeistPixel]" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <h2 className="text-white text-base sm:text-lg tracking-wider">How it works</h2>
              <button onClick={() => setShowHowItWorks(false)} className="text-zinc-500 hover:text-white text-lg cursor-pointer">&times;</button>
            </div>
            <div className="flex flex-col gap-4 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              <div>
                <div className="text-zinc-200 text-xs tracking-widest mb-1">Hand tracking</div>
                <div>MediaPipe detects hand landmarks in real-time. Pinch to grab, drag, release to place.</div>
              </div>
              <div>
                <div className="text-zinc-200 text-xs tracking-widest mb-1">3D board</div>
                <div>Three.js + React Three Fiber. Models from <a href="https://github.com/Sushant-Coder-01/chess3d" target="_blank" rel="noopener noreferrer" className="text-zinc-300 underline underline-offset-2 hover:text-white">chess3d</a> by Sushant Coder.</div>
              </div>
              <div>
                <div className="text-zinc-200 text-xs tracking-widest mb-1">AI opponent</div>
                <div>Grok 4.20 Reasoning Beta via Vercel AI Gateway.</div>
              </div>
              <div>
                <div className="text-zinc-200 text-xs tracking-widest mb-1">Stack</div>
                <div className="text-zinc-500">Next.js · React Three Fiber · MediaPipe · chess.js · Vercel AI SDK · Grok</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
