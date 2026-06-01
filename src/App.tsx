/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CHARACTERS, Character, GameSettings, ItemType } from './types';
import { TetrisBoard } from './components/TetrisBoard';
import { audio } from './utils/audio';
import { 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Users, 
  Laptop, 
  HelpCircle, 
  ShieldCheck, 
  Trophy, 
  ArrowRight, 
  RotateCcw, 
  Info, 
  LogOut, 
  Play, 
  Pause,
  Wand2 
} from 'lucide-react';

export default function App() {
  // Screens: 'MAIN' | 'SELECT_CHARS' | 'BATTLE' | 'RESULT'
  const [screen, setScreen] = useState<'MAIN' | 'SELECT_CHARS' | 'BATTLE' | 'RESULT'>('MAIN');
  
  // Game Configuration Settings
  const [settings, setSettings] = useState<GameSettings>({
    mode: 'ai',
    aiDifficulty: 'medium',
    useItems: true,
    soundEnabled: true
  });

  // Sound Sync
  const [soundOn, setSoundOn] = useState<boolean>(true);

  // Character selection states
  const [selectedP1Char, setSelectedP1Char] = useState<Character>(CHARACTERS[0]);
  const [selectedP2Char, setSelectedP2Char] = useState<Character>(CHARACTERS[1]);
  const [charSelectStep, setCharSelectStep] = useState<1 | 2>(1); // Step 1 for P1, Step 2 for P2 in PVP

  // Live Game States
  const [gameActive, setGameActive] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [p1Garbage, setP1Garbage] = useState<number>(0);
  const [p2Garbage, setP2Garbage] = useState<number>(0);
  
  // Item active transit pipelines between boards
  const [p1AttackPipeline, setP1AttackPipeline] = useState<ItemType | null>(null);
  const [p2AttackPipeline, setP2AttackPipeline] = useState<ItemType | null>(null);

  // Result display attributes
  const [gameWinner, setGameWinner] = useState<{ id: 'p1' | 'p2'; name: string; charEmoji: string } | null>(null);

  // Persistent wins tracker
  const [stats, setStats] = useState({
    p1Wins: 0,
    p2Wins: 0,
    aiWins: 0
  });

  // Sound enable effect
  useEffect(() => {
    audio.setEnabled(soundOn);
  }, [soundOn]);

  // Load wins from local storage
  useEffect(() => {
    const saved = localStorage.getItem('battle_tetris_score_stats');
    if (saved) {
      try {
        setStats(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse scoreboard stats", e);
      }
    }
  }, []);

  const saveStats = (newStats: { p1Wins: number; p2Wins: number; aiWins: number }) => {
    setStats(newStats);
    localStorage.setItem('battle_tetris_score_stats', JSON.stringify(newStats));
  };

  const handleStartButton = (mode: 'pvp' | 'ai') => {
    audio.playMove();
    setSettings((prev) => ({ ...prev, mode }));
    setScreen('SELECT_CHARS');
    setCharSelectStep(1);
  };

  const selectCharacter = (char: Character) => {
    audio.playHold();
    if (charSelectStep === 1) {
      setSelectedP1Char(char);
      if (settings.mode === 'pvp') {
        // Move to P2 Character selection
        setCharSelectStep(2);
      } else {
        // AI chooses characters randomly from remains
        const remains = CHARACTERS.filter((c) => c.id !== char.id);
        const randomChar = remains[Math.floor(Math.random() * remains.length)];
        setSelectedP2Char(randomChar);
        // Start Game straight away
        startGame(char, randomChar);
      }
    } else {
      // P2 Selected character in Local PVP
      setSelectedP2Char(char);
      startGame(selectedP1Char, char);
    }
  };

  const startGame = (p1c: Character, p2c: Character) => {
    audio.playStart();
    setP1Garbage(0);
    setP2Garbage(0);
    setP1AttackPipeline(null);
    setP2AttackPipeline(null);
    setGameWinner(null);
    setIsPaused(false);
    setGameActive(true);
    setScreen('BATTLE');
  };

  const handleGameOver = (winnerId: 'p1' | 'p2') => {
    audio.playVictory();
    setGameActive(false);
    
    // Compute metrics
    const winnerName = winnerId === 'p1' ? 'P1 플레이어' : (settings.mode === 'ai' ? '인공지능 AI' : 'P2 플레이어');
    const winnerChar = winnerId === 'p1' ? selectedP1Char : selectedP2Char;
    
    setGameWinner({
      id: winnerId,
      name: winnerName,
      charEmoji: winnerChar.emoji
    });

    // Update scoreboard
    const newStats = { ...stats };
    if (winnerId === 'p1') {
      newStats.p1Wins += 1;
    } else {
      if (settings.mode === 'ai') {
        newStats.aiWins += 1;
      } else {
        newStats.p2Wins += 1;
      }
    }
    saveStats(newStats);
    setScreen('RESULT');
  };

  // Combat system pipeline: routes clears and combos to garbage force
  const handleClearLines = (attackerId: 'p1' | 'p2', count: number, combo: number, items: ItemType[]) => {
    // Attack power configuration
    // 2 lines: 1 garbage, 3 lines: 2 garbage, 4 lines (TETRIS): 4 garbage
    let power = 0;
    if (count === 2) power = 1;
    else if (count === 3) power = 2;
    else if (count === 4) power = 4;

    // Combo multiplier: if combo is 2+, add additional lines
    if (combo >= 2) {
      power += Math.floor(combo / 2);
    }

    // Character passive ability Bear (gom) bonus: heavy clears give +1 garbage lines
    const activeChar = attackerId === 'p1' ? selectedP1Char : selectedP2Char;
    if (activeChar.id === 'gom' && count >= 2) {
      power += 1;
    }

    if (power > 0) {
      if (attackerId === 'p1') {
        setP2Garbage((prev) => prev + power);
      } else {
        setP1Garbage((prev) => prev + power);
      }
    }
  };

  // Item trigger pipeline: routes active items to the other player
  const handleItemAttack = (item: ItemType, attackerId: 'p1' | 'p2') => {
    if (attackerId === 'p1') {
      setP2AttackPipeline(item);
    } else {
      setP1AttackPipeline(item);
    }
  };

  const toggleSound = () => {
    setSoundOn(!soundOn);
  };

  const resetAllScores = () => {
    audio.playHold();
    saveStats({ p1Wins: 0, p2Wins: 0, aiWins: 0 });
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col justify-between font-sans selection:bg-white/10 selection:text-white">
      
      {/* Top Header Panel */}
      <header className="px-6 py-4 bg-zinc-900/60 border-b border-zinc-800 flex items-center justify-between backdrop-blur-md sticky top-0 z-15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-none border border-zinc-700 bg-zinc-900/80 flex items-center justify-center font-mono font-bold text-lg tracking-wider text-white shadow-md">
            T
          </div>
          <div>
            <h1 className="font-sans font-extrabold text-sm tracking-tight text-white uppercase flex items-center gap-2">
              BATTLE TETRIS <span className="text-[10px] bg-zinc-800 text-zinc-300 font-mono py-0.5 px-2 rounded-xs border border-zinc-700">2P DUEL</span>
            </h1>
            <p className="text-[11px] text-zinc-400 font-mono tracking-tight">CASUAL ARCADE ACTION DUEL GAME</p>
          </div>
        </div>

        {/* Global Sound and Score Utilities */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-none border border-zinc-800 text-[11px] text-zinc-300 font-mono">
            <Trophy className="w-3.5 h-3.5 text-zinc-400" />
            <span>P1: <b className="text-white font-bold">{stats.p1Wins}W</b></span>
            <span className="text-zinc-700">|</span>
            <span>P2: <b className="text-white font-bold">{stats.p2Wins}W</b></span>
            <span className="text-zinc-700">|</span>
            <span>AI: <b className="text-white font-bold">{stats.aiWins}W</b></span>
          </div>

          <button 
            onClick={toggleSound}
            className="p-2.5 rounded-none bg-zinc-900 border border-zinc-800 hover:border-zinc-500 hover:bg-zinc-800 text-zinc-300 transition duration-150 cursor-pointer"
            title="소리 변경"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-white" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
          </button>
        </div>
      </header>

      {/* Main Container / Router */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 lg:p-8 flex items-center justify-center">
        
        <AnimatePresence mode="wait">
          
          {/* SCREEN 1: TITLE SCREEN (MAIN) */}
          {screen === 'MAIN' && (
            <motion.div
              key="main-screen"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full max-w-4xl grid md:grid-cols-12 gap-8 items-stretch py-6"
            >
              
              {/* Graphic Banner & Intro */}
              <div className="md:col-span-7 flex flex-col justify-between gap-6 text-center md:text-left select-none">
                <div className="flex flex-col gap-5">
                  <div className="inline-flex self-center md:self-start items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-none text-xs font-mono font-semibold text-zinc-300">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse text-white" />
                    <span>ARCADE 2P ARENA OPERATIONAL</span>
                  </div>

                  <h1 className="text-4xl md:text-6xl font-sans font-extrabold tracking-tight text-white leading-tight uppercase">
                    <span className="block text-white">전투 테트리스</span>
                    <span className="text-zinc-400 font-sans font-light">BATTLE ARENA</span>
                  </h1>

                  <p className="text-sm text-zinc-400 leading-relaxed max-w-lg font-sans">
                    동일 키보드를 좌우로 분할하여 벌이는 극단의 대전 격투 테트리스! 
                    지능적인 로봇 AI와의 1:1 디오라마 대결도 가능합니다. 라인을 소거하고 콤보를 누적하여 상대방에게 극심한 쓰레기 줄을 배출하십시오.
                  </p>
                </div>

                {/* Passive skills overview widget */}
                <div className="bg-zinc-900/40 p-4 rounded-none border border-zinc-800 grid grid-cols-2 gap-4 text-left">
                  <div className="flex gap-3 items-start">
                    <span className="text-xl bg-zinc-900 p-1.5 border border-zinc-800 leading-none">🐰</span>
                    <div>
                      <h4 className="text-xs font-bold text-white font-sans uppercase tracking-tight">CARROT SHIELD (RABBIT)</h4>
                      <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">대미지 피격 시 20% 확률로 무효화 실드 구축</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="text-xl bg-zinc-900 p-1.5 border border-zinc-800 leading-none">🐻</span>
                    <div>
                      <h4 className="text-xs font-bold text-white font-sans uppercase tracking-tight">BULLDOZER (BEAR)</h4>
                      <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">다중 라인 제거 시 보너스 쓰레기 발송 강화</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="text-xl bg-zinc-900 p-1.5 border border-zinc-800 leading-none">🐱</span>
                    <div>
                      <h4 className="text-xs font-bold text-white font-sans uppercase tracking-tight">FORTUNE CHEST (CAT)</h4>
                      <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">아이템전에서 기습용 무기 획득 배율 축척</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="text-xl bg-zinc-900 p-1.5 border border-zinc-800 leading-none">🦊</span>
                    <div>
                      <h4 className="text-xs font-bold text-white font-sans uppercase tracking-tight">COMBO FOCUS (FOX)</h4>
                      <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">연속 콤보 홀딩 시 강력한 콤보 보너스 발휘</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Selection Controls Menu */}
              <div className="md:col-span-5 bg-zinc-900/60 p-6 rounded-none border border-zinc-800 shadow-xl flex flex-col gap-6 justify-between">
                <div>
                  <h3 className="text-white font-bold text-xs uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-zinc-800 pb-3 font-mono">
                    <Wand2 className="w-4 h-4 text-white" />
                    <span>CHOOSE PLAY MODE</span>
                  </h3>

                  {/* Mode items selections */}
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => handleStartButton('ai')}
                      className="group p-4 rounded-none bg-zinc-900/40 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-500 transition duration-205 flex items-center gap-4 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 bg-zinc-900 border border-zinc-700 rounded-none flex items-center justify-center text-zinc-400 group-hover:bg-zinc-800 group-hover:text-white transition duration-200">
                        <Laptop className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">SINGLE VS CYBER AI</h4>
                        <p className="text-[10px] text-zinc-400 mt-0.5">인공지능 가상 머신과의 수치 경쟁</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-white group-hover:translate-x-1 transition" />
                    </button>

                    <button
                      onClick={() => handleStartButton('pvp')}
                      className="group p-4 rounded-none bg-zinc-900/40 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-500 transition duration-205 flex items-center gap-4 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 bg-zinc-900 border border-zinc-700 rounded-none flex items-center justify-center text-zinc-400 group-hover:bg-zinc-800 group-hover:text-white transition duration-200">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">LOCAL DUAL PVP [1v1]</h4>
                        <p className="text-[10px] text-zinc-400 mt-0.5">하나의 키보드로 양측 전술 제어</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-white group-hover:translate-x-1 transition" />
                    </button>
                  </div>
                </div>

                <div className="border-t border-zinc-800 pt-4 flex flex-col gap-4">
                  
                  {/* Item selection options */}
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold font-sans uppercase tracking-wide block text-zinc-200">RULE SETTING</span>
                      <span className="text-[10px] text-zinc-400">아이템 배틀 유무 조절</span>
                    </div>
                    <div className="flex bg-zinc-950 p-1 rounded-none border border-zinc-800 font-mono">
                      <button
                        onClick={() => { audio.playMove(); setSettings({...settings, useItems: true}); }}
                        className={`px-3 py-1 rounded-none text-[10px] font-bold transition uppercase cursor-pointer ${settings.useItems ? 'bg-white text-zinc-950 font-bold' : 'text-zinc-500 hover:text-white'}`}
                      >
                        ITEMS
                      </button>
                      <button
                        onClick={() => { audio.playMove(); setSettings({...settings, useItems: false}); }}
                        className={`px-3 py-1 rounded-none text-[10px] font-bold transition uppercase cursor-pointer ${!settings.useItems ? 'bg-white text-zinc-950 font-bold' : 'text-zinc-500 hover:text-white'}`}
                      >
                        CLASSIC
                      </button>
                    </div>
                  </div>

                  {/* AI Difficulty Select panel */}
                  {settings.mode === 'ai' && (
                    <div className="bg-zinc-950 p-3 rounded-none border border-zinc-800 flex flex-col gap-2">
                      <span className="text-[10px] font-mono tracking-wider text-zinc-400 font-bold">AI DIFFICULTY MATRIX</span>
                      <div className="grid grid-cols-3 gap-1 p-0.5 bg-zinc-900 border border-zinc-850">
                        {(['easy', 'medium', 'hard'] as const).map((diff) => (
                          <button
                            key={diff}
                            onClick={() => { audio.playMove(); setSettings({...settings, aiDifficulty: diff}); }}
                            className={`py-1 px-2 text-[10px] rounded-none font-mono font-medium transition uppercase cursor-pointer ${settings.aiDifficulty === diff ? 'bg-zinc-800 text-white font-bold border border-zinc-700' : 'text-zinc-550 hover:text-white'}`}
                          >
                            {diff === 'easy' ? 'LOW' : diff === 'medium' ? 'MID' : 'HIGH'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Score reset helper */}
                  <div className="flex items-center justify-between mt-1 pt-1 border-t border-zinc-800/40 text-[10px] text-zinc-500 font-mono">
                    <span className="flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-zinc-650 shrink-0" />
                      DATA SAVED IN LOCAL STORAGE.
                    </span>
                    <button 
                      onClick={resetAllScores}
                      className="text-zinc-400 hover:text-white transition uppercase font-bold decoration-dotted underline cursor-pointer"
                    >
                      RESET STATS
                    </button>
                  </div>

                </div>

              </div>
            </motion.div>
          )}

          {/* SCREEN 2: CHARACTER SELECTION */}
          {screen === 'SELECT_CHARS' && (
            <motion.div
              key="select-screen"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full max-w-3xl flex flex-col items-center gap-6 py-4"
            >
              <div className="text-center font-sans select-none">
                <span className="text-[10px] uppercase bg-zinc-900 text-zinc-300 px-3 py-1 rounded-none border border-zinc-800 block w-max mx-auto mb-3 tracking-widest font-mono font-bold">
                  STEP {charSelectStep === 1 ? '01' : '02'} / 02
                </span>
                <h2 className="text-2xl md:text-3xl font-extrabold text-white uppercase tracking-tight">
                  {settings.mode === 'pvp' && charSelectStep === 2 ? (
                    <span>SELECT PLAYER 2 CHARACTER</span>
                  ) : (
                    <span>SELECT PLAYER 1 CHARACTER</span>
                  )}
                </h2>
                <p className="text-xs text-zinc-400 mt-1.5 max-w-md mx-auto">
                  모든 캐릭터는 대전 양상에 지대한 영향을 주는 고유의 패시브 연산 능력을 탑재하고 있습니다.
                </p>
              </div>

              {/* Characters Grid */}
              <div className="grid sm:grid-cols-2 gap-4 w-full">
                {CHARACTERS.map((char) => {
                  const isP1SelectedThis = selectedP1Char.id === char.id && screen !== 'MAIN';
                  return (
                    <button
                      key={char.id}
                      onClick={() => selectCharacter(char)}
                      className={`group relative p-5 rounded-none text-left bg-zinc-900 border transition duration-150 cursor-pointer overflow-hidden flex flex-col justify-between h-44 shadow-md ${
                        isP1SelectedThis && settings.mode === 'pvp' && charSelectStep === 2
                          ? 'border-zinc-800 bg-zinc-950/40 cursor-not-allowed opacity-40' 
                          : 'border-zinc-800 hover:border-zinc-400 hover:bg-zinc-900/80'
                      }`}
                      disabled={isP1SelectedThis && settings.mode === 'pvp' && charSelectStep === 2}
                    >
                      <div className="flex items-center justify-between w-full z-10">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl filter drop-shadow-md group-hover:scale-105 transition duration-150 block">
                            {char.emoji}
                          </span>
                          <div>
                            <h3 className="text-sm font-bold text-white uppercase font-sans tracking-wide">{char.name}</h3>
                            <span className="text-[10px] text-zinc-400 block mt-0.5">{char.description}</span>
                          </div>
                        </div>
                      </div>

                      {/* Passive details bubble */}
                      <div className="mt-3 p-3 rounded-none bg-zinc-950 border border-zinc-800 text-zinc-100 z-10 w-full">
                        <div className="flex items-center gap-1.5 mb-1.5 text-white">
                          <ShieldCheck className="w-3.5 h-3.5 text-zinc-350" />
                          <span className="text-xs font-bold leading-none font-sans uppercase tracking-wider">{char.abilityName}</span>
                        </div>
                        <p className="text-[10px] leading-relaxed text-zinc-400 font-sans">
                          {char.abilityDesc}
                        </p>
                      </div>

                      {/* selected marker label */}
                      {isP1SelectedThis && (
                        <div className="absolute top-3 right-3 bg-white text-zinc-950 text-[8px] font-mono font-bold px-2 py-0.5 rounded-none uppercase">
                          P1 SELECTED
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Navigation Back */}
              <button
                onClick={() => { audio.playMove(); setScreen('MAIN'); }}
                className="mt-4 text-xs font-mono font-bold uppercase text-zinc-500 hover:text-white flex items-center gap-1.5 transition underline decoration-dotted cursor-pointer"
              >
                BACK TO MAIN TERMINAL
              </button>
            </motion.div>
          )}

          {/* SCREEN 3: ACTIVE PLAY BATTLE ARENA */}
          {screen === 'BATTLE' && (
            <motion.div
              key="battle-screen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full flex flex-col items-center gap-6"
            >
              
              {/* Top info and controllers */}
              <div className="w-full flex flex-wrap items-center justify-between bg-zinc-900/60 px-6 py-3.5 rounded-none border border-zinc-800 shadow-md">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-mono tracking-wider bg-zinc-950 px-3 py-1.5 text-zinc-100 border border-zinc-800 rounded-none uppercase font-bold">
                      {settings.useItems ? 'ITEMS GAME ARENA' : 'CLASSIC SYSTEM'}
                    </span>
                  </div>
                  {settings.mode === 'ai' && (
                    <span className="text-[10px] font-mono uppercase text-zinc-400">
                      AI LEVEL: <b className="text-white font-bold">{settings.aiDifficulty}</b>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { audio.playHold(); setIsPaused(!isPaused); }}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-zinc-950 hover:bg-zinc-850 rounded-none border border-zinc-800 hover:border-zinc-500 transition text-[10px] text-zinc-300 font-mono font-bold cursor-pointer uppercase"
                  >
                    {isPaused ? <Play className="w-3.5 h-3.5 text-white" /> : <Pause className="w-3.5 h-3.5 text-white" />}
                    <span>{isPaused ? 'RESUME' : 'PAUSE'}</span>
                  </button>

                  <button
                    onClick={() => { audio.playMove(); setGameActive(false); setScreen('MAIN'); }}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-zinc-950 hover:bg-zinc-850 rounded-none border border-zinc-800 hover:border-red-900 transition text-[10px] text-zinc-300 font-mono font-bold cursor-pointer uppercase"
                  >
                    <LogOut className="w-3.5 h-3.5 text-zinc-400" />
                    <span>FORFEIT</span>
                  </button>
                </div>
              </div>

              {/* Main Duel Grid */}
              <div className="w-full flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-6 xl:gap-14 py-2 relative">
                
                {/* Board 1: Player 1 (Left) */}
                <div className="w-full max-w-sm flex flex-col items-center">
                  <TetrisBoard
                    id="p1"
                    name={settings.mode === 'pvp' ? 'Player 1' : 'PLAYER (YOU)'}
                    isAI={false}
                    aiDifficulty="easy"
                    character={selectedP1Char}
                    useItems={settings.useItems}
                    gameActive={gameActive}
                    onGameOver={() => handleGameOver('p2')}
                    onClearLines={(count, combo, foundItems) => handleClearLines('p1', count, combo, foundItems)}
                    onItemAttack={(item) => handleItemAttack(item, 'p1')}
                    externalAttackEffect={p2AttackPipeline}
                    clearAttackEffect={() => setP2AttackPipeline(null)}
                    garbagePending={p1Garbage}
                    consumePendingGarbage={(amount) => setP1Garbage((prev) => Math.max(0, prev - amount))}
                    isPaused={isPaused}
                  />
                </div>

                {/* Center Dual Divider */}
                <div className="hidden lg:flex flex-col items-center justify-center shrink-0 w-16 relative">
                  <div className="absolute top-0 bottom-0 w-[1px] bg-zinc-800" />
                  
                  {/* Glowing VS Indicator inside Diamond */}
                  <div className="w-12 h-12 bg-zinc-900 border border-zinc-700 rotate-45 flex items-center justify-center shadow-lg z-10">
                    <span className="text-white font-mono font-extrabold text-sm -rotate-45 block tracking-wider">VS</span>
                  </div>

                  {/* Active combat stat indicator */}
                  <div className="mt-10 flex flex-col gap-6 text-center text-[9px] text-zinc-450 font-mono z-10 select-none">
                    <div className="bg-zinc-950/60 p-2 border border-zinc-850">
                      <span className="block text-zinc-550 uppercase tracking-tight">P1 ATTACK</span>
                      <span className="text-zinc-200 font-bold text-xs block h-4 mt-0.5">{p2Garbage > 0 ? `+${p2Garbage} L` : '-'}</span>
                    </div>
                    <div className="bg-zinc-950/60 p-2 border border-zinc-850">
                      <span className="block text-zinc-550 uppercase tracking-tight">P2 ATTACK</span>
                      <span className="text-zinc-200 font-bold text-xs block h-4 mt-0.5">{p1Garbage > 0 ? `+${p1Garbage} L` : '-'}</span>
                    </div>
                  </div>
                </div>

                {/* Board 2: Player 2 or AI (Right) */}
                <div className="w-full max-w-sm flex flex-col items-center">
                  <TetrisBoard
                    id="p2"
                    name={settings.mode === 'ai' ? `CYBER BOT [AI]` : 'PLAYER 2'}
                    isAI={settings.mode === 'ai'}
                    aiDifficulty={settings.aiDifficulty}
                    character={selectedP2Char}
                    useItems={settings.useItems}
                    gameActive={gameActive}
                    onGameOver={() => handleGameOver('p1')}
                    onClearLines={(count, combo, foundItems) => handleClearLines('p2', count, combo, foundItems)}
                    onItemAttack={(item) => handleItemAttack(item, 'p2')}
                    externalAttackEffect={p1AttackPipeline}
                    clearAttackEffect={() => setP1AttackPipeline(null)}
                    garbagePending={p2Garbage}
                    consumePendingGarbage={(amount) => setP2Garbage((prev) => Math.max(0, prev - amount))}
                    isPaused={isPaused}
                  />
                </div>

              </div>

              {/* Pause Backdrop Overlay */}
              {isPaused && (
                <div className="absolute inset-x-0 inset-y-12 bg-zinc-950/95 backdrop-blur-sm z-30 flex flex-col items-center justify-center gap-4 rounded-none border border-zinc-800">
                  <HelpCircle className="w-12 h-12 text-zinc-450 animate-pulse" />
                  <h2 className="text-2xl font-extrabold text-white font-sans uppercase tracking-tight">SYSTEM PAUSED</h2>
                  <p className="text-zinc-400 text-xs font-mono">PRESS RESUME TO CONTINUE TO THE GRID MATCH</p>
                  <button
                    onClick={() => { audio.playHold(); setIsPaused(false); }}
                    className="mt-2 px-6 py-2.5 bg-white text-zinc-950 text-xs font-bold font-mono tracking-widest hover:bg-zinc-200 transition rounded-none border border-white cursor-pointer"
                  >
                    CONTINUE MATCH
                  </button>
                </div>
              )}

            </motion.div>
          )}

          {/* SCREEN 4: GAME RESULT */}
          {screen === 'RESULT' && gameWinner && (
            <motion.div
              key="result-screen"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full max-w-lg bg-zinc-900 border border-zinc-800 p-8 rounded-none text-center shadow-2xl flex flex-col items-center gap-6"
            >
              
              <div className="w-16 h-16 bg-zinc-950 border border-zinc-700 flex items-center justify-center text-3xl animate-bounce">
                👑
              </div>

              <div className="font-sans">
                <span className="text-[10px] text-zinc-450 font-mono font-bold tracking-widest uppercase block">MATCH ROUND COMPLETE</span>
                <h1 className="text-white text-2.5xl font-extrabold mt-1.5 uppercase tracking-tight">
                  {gameWinner.charEmoji} {gameWinner.name} VICTORY!
                </h1>
                <p className="text-zinc-400 text-xs mt-3 leading-relaxed">
                  치열했던 배틀 테트리스의 대결이 승자로 마침표를 장식했습니다.
                  패배한 도전자도 새로운 능력의 캐릭터를 조율해 다시 승부를 시작해 보십시오.
                </p>
              </div>

              {/* Scoreboard stats detailed */}
              <div className="w-full bg-zinc-950/80 p-4 rounded-none border border-zinc-850 text-left font-mono">
                <h3 className="text-white text-xs font-bold font-sans border-b border-zinc-800 pb-2 mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                  <Trophy className="w-4 h-4 text-zinc-400" />
                  <span>CUMULATIVE SCOREBOARD</span>
                </h3>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex justify-between items-center text-zinc-300">
                    <span>PLAYER 1 (HUMAN)</span>
                    <span className="font-bold text-white">{stats.p1Wins} WINS</span>
                  </div>
                  {settings.mode === 'pvp' ? (
                    <div className="flex justify-between items-center text-zinc-300 border-t border-zinc-900/60 pt-1.5">
                      <span>PLAYER 2 (HUMAN)</span>
                      <span className="font-bold text-white">{stats.p2Wins} WINS</span>
                    </div>
                  ) : (
                    <div className="flex justify-between items-center text-zinc-300 border-t border-zinc-900/60 pt-1.5">
                      <span>CYBER BOT (AI)</span>
                      <span className="font-bold text-white">{stats.aiWins} WINS</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Next game triggers */}
              <div className="flex flex-col sm:flex-row gap-3 w-full font-mono">
                <button
                  onClick={() => startGame(selectedP1Char, selectedP2Char)}
                  className="flex-1 py-3 px-6 bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs uppercase tracking-wider transition cursor-pointer border border-white rounded-none flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>REMATCH SAME</span>
                </button>

                <button
                  onClick={() => { audio.playMove(); setScreen('MAIN'); }}
                  className="flex-1 py-3 px-6 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 font-bold text-xs uppercase tracking-wider transition cursor-pointer border border-zinc-800 rounded-none"
                >
                  RETURN HOME
                </button>
              </div>

            </motion.div>
          )}

        </AnimatePresence>

      </main>

      {/* Footer copyright */}
      <footer className="py-5 bg-zinc-950 text-zinc-650 text-center text-[10px] select-none font-mono tracking-wider uppercase border-t border-zinc-900/40">
        <p>© 2026 BATTLE TETRIS CASUAL ARENA. INTEGRATED ON WEB AUDIO GRAPH.</p>
      </footer>

    </div>
  );
}
