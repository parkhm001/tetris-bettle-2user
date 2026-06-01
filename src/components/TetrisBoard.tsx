/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Point, Piece, TetrominoType, TETROMINOES, ItemType, Character } from '../types';
import { audio } from '../utils/audio';
import { 
  Shield, 
  Trash2, 
  Snowflake, 
  Shuffle, 
  Bomb, 
  HelpCircle, 
  Zap, 
  ChevronRight, 
  ArrowUp, 
  ArrowLeft, 
  ArrowDown, 
  ArrowRight,
  Sparkles
} from 'lucide-react';

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 22; // 2 rows hidden at top, 20 visible
const VISIBLE_START_ROW = 2;

// All beautiful vibrant block colors with glows
export const COLOR_CLASSES: Record<string, { bg: string; border: string; glow: string; text: string }> = {
  '#06b6d4': { bg: 'bg-cyan-500', border: 'border-cyan-300', glow: 'shadow-[0_0_8px_rgba(6,182,212,0.6)]', text: 'text-cyan-400' }, // I
  '#eab308': { bg: 'bg-yellow-500', border: 'border-yellow-200', glow: 'shadow-[0_0_8px_rgba(234,179,8,0.6)]', text: 'text-yellow-400' }, // O
  '#a855f7': { bg: 'bg-purple-500', border: 'border-purple-300', glow: 'shadow-[0_0_8px_rgba(168,85,247,0.6)]', text: 'text-purple-400' }, // T
  '#22c55e': { bg: 'bg-green-500', border: 'border-green-300', glow: 'shadow-[0_0_8px_rgba(34,197,94,0.6)]', text: 'text-green-400' }, // S
  '#ef4444': { bg: 'bg-red-500', border: 'border-red-300', glow: 'shadow-[0_0_8px_rgba(239,68,68,0.6)]', text: 'text-red-400' }, // Z
  '#3b82f6': { bg: 'bg-blue-500', border: 'border-blue-300', glow: 'shadow-[0_0_8px_rgba(59,130,246,0.6)]', text: 'text-blue-400' }, // J
  '#f97316': { bg: 'bg-orange-500', border: 'border-orange-300', glow: 'shadow-[0_0_8px_rgba(249,115,22,0.6)]', text: 'text-orange-400' }, // L
  '#6b7280': { bg: 'bg-slate-500', border: 'border-slate-400', glow: 'shadow-[0_0_6px_rgba(107,114,128,0.4)]', text: 'text-slate-400' }, // Garbage
  '#f43f5e': { bg: 'bg-rose-500', border: 'border-rose-300', glow: 'shadow-[0_0_12px_rgba(244,63,94,0.8)]', text: 'text-rose-400' }, // Item Block (active flashing)
};

export const ITEM_DECORATIONS: Record<ItemType, { name: string; icon: React.ReactNode; color: string; desc: string }> = {
  CLEAR_LINE: {
    name: '당근 장벽 (Line Clear)',
    icon: <Shield className="w-5 h-5 text-emerald-400 animate-pulse" />,
    color: 'from-emerald-600 to-teal-500',
    desc: '내 화면 아래의 쓰레기 3줄을 정화합니다.'
  },
  SEND_GRAVITY: {
    name: '로켓 습격 (Add Garbage)',
    icon: <Zap className="w-5 h-5 text-red-400" />,
    color: 'from-rose-600 to-red-500',
    desc: '즉시 상대방에게 단단한 쓰레기 3줄을 발송합니다.'
  },
  FREEZE: {
    name: '빙결 냉기 (Freeze Speed)',
    icon: <Snowflake className="w-5 h-5 text-cyan-300" />,
    color: 'from-blue-600 to-cyan-500',
    desc: '2.5초간 상대방 조작 속도를 느리게 조절하고 얼어붙게 만듭니다.'
  },
  SCRAMBLE: {
    name: '차원 왜곡 (Scramble Board)',
    icon: <Shuffle className="w-5 h-5 text-purple-300" />,
    color: 'from-purple-600 to-indigo-500',
    desc: '상대방 화면의 블록들을 정열하지 못하도록 좌우로 삐뚤게 왜곡합니다.'
  },
  BOMB: {
    name: '네이팜 코어 (Line Bomb)',
    icon: <Bomb className="w-5 h-5 text-amber-400" />,
    color: 'from-amber-600 to-orange-500',
    desc: '내 보드 가운데 3x3 범위의 장애물들을 폭파시킵니다.'
  }
};

interface TetrisBoardProps {
  id: 'p1' | 'p2';
  name: string;
  isAI: boolean;
  aiDifficulty: 'easy' | 'medium' | 'hard';
  character: Character;
  useItems: boolean;
  gameActive: boolean;
  onGameOver: (winnerId: 'p1' | 'p2') => void;
  onClearLines: (clearedCount: number, comboCount: number, foundItems: ItemType[]) => void;
  onItemAttack: (attackType: ItemType, attackerId: 'p1' | 'p2') => void;
  externalAttackEffect: ItemType | null; 
  clearAttackEffect: () => void;
  garbagePending: number;
  consumePendingGarbage: (amount: number) => void;
  isPaused: boolean;
}

export const TetrisBoard: React.FC<TetrisBoardProps> = ({
  id,
  name,
  isAI,
  aiDifficulty,
  character,
  useItems,
  gameActive,
  onGameOver,
  onClearLines,
  onItemAttack,
  externalAttackEffect,
  clearAttackEffect,
  garbagePending,
  consumePendingGarbage,
  isPaused
}) => {
  // Game Board matrix
  const [board, setBoard] = useState<string[][]>(
    Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(''))
  );
  
  // Custom cell descriptors for item markers (e.g., store ItemType inside cell meta)
  const [itemCells, setItemCells] = useState<Record<string, ItemType>>({}); // key formatted as `${row}-${col}`

  const [currentPiece, setCurrentPiece] = useState<Piece | null>(null);
  const [nextPiece, setNextPiece] = useState<Piece | null>(null);
  const [holdPiece, setHoldPiece] = useState<Piece | null>(null);
  const [canHold, setCanHold] = useState<boolean>(true);
  const [bag, setBag] = useState<TetrominoType[]>([]);
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [level, setLevel] = useState<number>(1);
  const [linesTotal, setLinesTotal] = useState<number>(0);
  
  // Local active status indicators
  const [isFrozen, setIsFrozen] = useState<boolean>(false);
  const [isScrambled, setIsScrambled] = useState<boolean>(false);
  const [shieldActive, setShieldActive] = useState<boolean>(false);
  const [ownedItems, setOwnedItems] = useState<ItemType[]>([]);
  const [lastActionText, setLastActionText] = useState<string>('');
  const [actionTimer, setActionTimer] = useState<number>(0);

  // References
  const boardRef = useRef<string[][]>(board);
  boardRef.current = board;
  const currentPieceRef = useRef<Piece | null>(currentPiece);
  currentPieceRef.current = currentPiece;
  const activeEffectsRef = useRef({ isFrozen, isScrambled });
  activeEffectsRef.current = { isFrozen, isScrambled };
  const itemsRef = useRef<ItemType[]>(ownedItems);
  itemsRef.current = ownedItems;

  // Track key events precisely
  const keysPressed = useRef<Record<string, boolean>>({});

  // 7-bag generator
  const generateBag = useCallback(() => {
    const defaultPieces: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const newBag = [...defaultPieces];
    for (let i = newBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newBag[i], newBag[j]] = [newBag[j], newBag[i]];
    }
    return newBag;
  }, []);

  const getRandomPieceType = useCallback(() => {
    let currentBag = [...bag];
    if (currentBag.length === 0) {
      currentBag = generateBag();
    }
    const type = currentBag.pop()!;
    setBag(currentBag);
    return type;
  }, [bag, generateBag]);

  // Create Piece
  const createNewPiece = useCallback((type: TetrominoType, startsWithItemBonus = false): Piece => {
    const config = TETROMINOES[type];
    // item bonus chance
    const hasItem = useItems && (startsWithItemBonus || Math.random() < 0.28);
    const itemType = hasItem ? getRandomItemType() : undefined;

    return {
      matrix: config.matrix,
      type,
      position: { x: Math.floor((BOARD_WIDTH - config.matrix[0].length) / 2), y: 0 },
      color: config.color,
      hasItem,
      itemType
    };
  }, [useItems]);

  const getRandomItemType = (): ItemType => {
    const items: ItemType[] = ['CLEAR_LINE', 'SEND_GRAVITY', 'FREEZE', 'SCRAMBLE', 'BOMB'];
    // Character passive adjustment: Orange Cat gets stronger elements
    if (character.id === 'goyang' && Math.random() < 0.5) {
      // higher probability of attack items
      const attackItems: ItemType[] = ['SEND_GRAVITY', 'FREEZE', 'SCRAMBLE'];
      return attackItems[Math.floor(Math.random() * attackItems.length)];
    }
    return items[Math.floor(Math.random() * items.length)];
  };

  // Setup initial pieces
  useEffect(() => {
    if (!gameActive) return;
    const initialBag = generateBag();
    const type1 = initialBag.pop()!;
    const type2 = initialBag.pop()!;
    setBag(initialBag);

    const piece1 = createNewPiece(type1);
    const piece2 = createNewPiece(type2);

    setCurrentPiece(piece1);
    setNextPiece(piece2);
    setHoldPiece(null);
    setCanHold(true);
    setBoard(Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill('')));
    setItemCells({});
    setOwnedItems([]);
    setScore(0);
    setLinesTotal(0);
    setCombo(0);
    setIsFrozen(false);
    setIsScrambled(false);
    setLastActionText('GAME START!');
    setActionTimer(12);
  }, [gameActive]);

  // Collision Checking
  const checkCollisionAt = useCallback((piece: Piece, boardMatrix: string[][], offset: Point): boolean => {
    const matrix = piece.matrix;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] !== 0) {
          const boardX = piece.position.x + c + offset.x;
          const boardY = piece.position.y + r + offset.y;

          if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) {
            return true;
          }

          if (boardY >= 0) {
            if (boardMatrix[boardY][boardX] !== '') {
              return true;
            }
          }
        }
      }
    }
    return false;
  }, []);

  // Sync effect updates (e.g. action timer count downs)
  useEffect(() => {
    if (!gameActive || isPaused) return;
    const timer = setInterval(() => {
      setActionTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 200);
    return () => clearInterval(timer);
  }, [gameActive, isPaused]);

  // Handle external attacks applied by the other player
  useEffect(() => {
    if (externalAttackEffect && gameActive) {
      triggerExternalEffect(externalAttackEffect);
      clearAttackEffect();
    }
  }, [externalAttackEffect, gameActive]);

  const triggerExternalEffect = (effect: ItemType) => {
    // Character passive Rabbit dodge carrot shield (🐰 20% chance to dodge)
    if (character.id === 'tokki' && Math.random() < 0.20) {
      setLastActionText('당근 쉴드 발동! 회피완료');
      setActionTimer(12);
      audio.playHold();
      setShieldActive(true);
      setTimeout(() => setShieldActive(false), 800);
      return;
    }

    if (effect === 'FREEZE') {
      setIsFrozen(true);
      setLastActionText('❄️ 얼어붙음! (조작 저하)');
      setActionTimer(15);
      audio.playAttack();
      setTimeout(() => {
        setIsFrozen(false);
      }, 2500);
    } else if (effect === 'SCRAMBLE') {
      setIsScrambled(true);
      setLastActionText('🌀 차원 왜곡 발동!');
      setActionTimer(15);
      audio.playAttack();
      scrambleBoard();
      setTimeout(() => {
        setIsScrambled(false);
      }, 5000);
    } else if (effect === 'SEND_GRAVITY') {
      setLastActionText('🚀 공격 접수! +3 쓰레기');
      setActionTimer(12);
      audio.playAttack();
      applyExternalGarbage(3);
    }
  };

  const scrambleBoard = () => {
    setBoard((prevBoard) => {
      const newBoard = prevBoard.map((row) => [...row]);
      // Scramble visible rows slightly by shifting left or right randomly
      for (let r = VISIBLE_START_ROW; r < BOARD_HEIGHT; r++) {
        if (Math.random() < 0.4 && newBoard[r].some(cell => cell !== '')) {
          const shiftDir = Math.random() < 0.5 ? -1 : 1;
          if (shiftDir === -1) {
            const first = newBoard[r].shift()!;
            newBoard[r].push(first);
          } else {
            const last = newBoard[r].pop()!;
            newBoard[r].unshift(last);
          }
        }
      }
      return newBoard;
    });
  };

  // Add real garbage lines
  const applyExternalGarbage = (linesCount: number) => {
    setBoard((prevBoard) => {
      const newBoard = prevBoard.map((row) => [...row]);
      // Remove top rows
      for (let i = 0; i < linesCount; i++) {
        newBoard.shift();
      }
      // Push bottom rows
      const randomHole = Math.floor(Math.random() * BOARD_WIDTH);
      for (let i = 0; i < linesCount; i++) {
        const garbageRow = Array(BOARD_WIDTH).fill('#6b7280');
        garbageRow[randomHole] = ''; // single transparent hole
        newBoard.push(garbageRow);
      }
      return newBoard;
    });
  };

  // Rotate piece clock-wise
  const rotatePiece = useCallback(() => {
    if (!currentPiece) return;
    const size = currentPiece.matrix.length;
    const rotatedMatrix = Array(size).fill(0).map(() => Array(size).fill(0));

    // Simple rotation logic
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        rotatedMatrix[c][size - 1 - r] = currentPiece.matrix[r][c];
      }
    }

    const testPiece = { ...currentPiece, matrix: rotatedMatrix };
    
    // Check kicks (shift left or right if against wall to make rotation comfortable)
    const kicks = [0, -1, 1, -2, 2];
    for (let kick of kicks) {
      if (!checkCollisionAt(testPiece, board, { x: kick, y: 0 })) {
        setCurrentPiece({
          ...testPiece,
          position: { x: testPiece.position.x + kick, y: testPiece.position.y }
        });
        audio.playRotate();
        return;
      }
    }
  }, [currentPiece, board, checkCollisionAt]);

  // Hold Mechanic
  const triggerHold = useCallback(() => {
    if (!currentPiece || !canHold || !gameActive || isPaused) return;
    audio.playHold();
    
    const nextHoldBackup = holdPiece;
    const nextCurrentType = holdPiece ? holdPiece.type : getRandomPieceType();
    
    // store current piece types
    const savedType = currentPiece.type;
    const savedItemBonus = currentPiece.hasItem;

    setHoldPiece(createNewPiece(savedType, savedItemBonus));
    setCurrentPiece(createNewPiece(nextCurrentType));
    setCanHold(false);
  }, [currentPiece, holdPiece, canHold, gameActive, isPaused, createNewPiece, getRandomPieceType]);

  // Movement methods
  const moveHorizontally = useCallback((dir: number) => {
    if (!currentPiece || !gameActive || isPaused) return;
    // P1 or P2 freezes might slow moves or reduce input logic
    if (isFrozen && Math.random() < 0.4) {
      // 40% movement skip when frozen
      return;
    }

    if (!checkCollisionAt(currentPiece, board, { x: dir, y: 0 })) {
      setCurrentPiece({
        ...currentPiece,
        position: { x: currentPiece.position.x + dir, y: currentPiece.position.y }
      });
      audio.playMove();
    }
  }, [currentPiece, board, gameActive, isPaused, isFrozen, checkCollisionAt]);

  const dropOneStep = useCallback(() => {
    if (!currentPiece || !gameActive || isPaused) return false;

    if (!checkCollisionAt(currentPiece, board, { x: 0, y: 1 })) {
      setCurrentPiece({
        ...currentPiece,
        position: { x: currentPiece.position.x, y: currentPiece.position.y + 1 }
      });
      return true;
    } else {
      lockPieceAndContinue();
      return false;
    }
  }, [currentPiece, board, gameActive, isPaused, checkCollisionAt]);

  const triggerHardDrop = useCallback(() => {
    if (!currentPiece || !gameActive || isPaused) return;
    let dist = 0;
    while (!checkCollisionAt(currentPiece, board, { x: 0, y: dist + 1 })) {
      dist++;
    }

    const lockedPieceObj = {
      ...currentPiece,
      position: { x: currentPiece.position.x, y: currentPiece.position.y + dist }
    };

    audio.playHardDrop();
    lockPieceToBoard(lockedPieceObj);
  }, [currentPiece, board, gameActive, isPaused, checkCollisionAt]);

  // Lock target piece
  const lockPieceToBoard = (targetPiece: Piece) => {
    const newBoard = board.map((row) => [...row]);
    const matrix = targetPiece.matrix;
    const newItemCells = { ...itemCells };

    let blocksDecoratedWithItem = false;
    let placedItemType: ItemType | undefined = undefined;

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] !== 0) {
          const boardY = targetPiece.position.y + r;
          const boardX = targetPiece.position.x + c;
          if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
            // Put the block matrix color or marked item code
            if (targetPiece.hasItem && !blocksDecoratedWithItem) {
              newBoard[boardY][boardX] = '#f43f5e'; // Highlight glowing special cell
              if (targetPiece.itemType) {
                newItemCells[`${boardY}-${boardX}`] = targetPiece.itemType;
                placedItemType = targetPiece.itemType;
                blocksDecoratedWithItem = true; // limit to 1 cell
              }
            } else {
              newBoard[boardY][boardX] = targetPiece.color;
            }
          }
        }
      }
    }

    // Now look for line clearances
    let clearedCount = 0;
    const indicesToClear: number[] = [];
    const foundItems: ItemType[] = [];

    for (let r = BOARD_HEIGHT - 1; r >= 0; r--) {
      const isFull = newBoard[r].every((cell) => cell !== '');
      if (isFull) {
        clearedCount++;
        indicesToClear.push(r);
        
        // Grab any items inside this line
        for (let col = 0; col < BOARD_WIDTH; col++) {
          const cellKey = `${r}-${col}`;
          if (newItemCells[cellKey]) {
            foundItems.push(newItemCells[cellKey]);
            delete newItemCells[cellKey];
          }
        }
      }
    }

    // Process removal and float remaining pieces down
    if (clearedCount > 0) {
      const updatedBoard = newBoard.filter((_, idx) => !indicesToClear.includes(idx));
      // Re-add top lines
      while (updatedBoard.length < BOARD_HEIGHT) {
        updatedBoard.unshift(Array(BOARD_WIDTH).fill(''));
      }

      // Re-map index keys of remaining items
      const updatedItemCells: Record<string, ItemType> = {};
      Object.keys(newItemCells).forEach((oldKey) => {
        const [oldR, oldC] = oldKey.split('-').map(Number);
        // count how many cleared lines were below this cell
        const linesClearsBelow = indicesToClear.filter((lineIdx) => lineIdx > oldR).length;
        const newR = oldR + linesClearsBelow;
        if (newR < BOARD_HEIGHT) {
          updatedItemCells[`${newR}-${oldC}`] = newItemCells[oldKey];
        }
      });

      setItemCells(updatedItemCells);
      setBoard(updatedBoard);

      // Score computations
      const isTetris = clearedCount === 4;
      const basePoints = isTetris ? 1000 : clearedCount * 150;
      const currentCombo = combo + 1;
      setCombo(currentCombo);
      const comboPoints = currentCombo > 1 ? (currentCombo - 1) * 50 : 0;
      setScore((prev) => prev + basePoints + comboPoints);
      setLinesTotal((prev) => prev + clearedCount);

      // Passive bonus from Bear character: +1 line attacker force
      let bonusForceText = '';
      if (character.id === 'gom' && clearedCount >= 2) {
        bonusForceText = ' (+폭발력 곰 보너스!)';
      }

      const actionText = isTetris 
        ? `💥 TETRIS! [${currentCombo}콤보]${bonusForceText}` 
        : `🔸 ${clearedCount}줄 제거! [${currentCombo}콤보]${bonusForceText}`;
      
      setLastActionText(actionText);
      setActionTimer(15);

      if (isTetris) {
        audio.playTetris();
      } else {
        audio.playLineClear();
      }

      // Add item into local inventory if any found
      if (foundItems.length > 0) {
        audio.playItemGet();
        setOwnedItems((prev) => {
          const joined = [...prev, ...foundItems];
          if (joined.length > 2) {
            return joined.slice(0, 2); // Max 2 item slots
          }
          return joined;
        });
      }

      // Bubble up lines cleared
      onClearLines(clearedCount, currentCombo, foundItems);

    } else {
      setCombo(0);
      setBoard(newBoard);
      setItemCells(newItemCells);
      audio.playLand();
    }

    // Now consume incoming attacks/garbage from other player
    if (garbagePending > 0 && clearedCount === 0) {
      // Consume garbage lines by raising board
      setBoard((prev) => {
        const raisedBoard = prev.map((row) => [...row]);
        for (let i = 0; i < garbagePending; i++) {
          raisedBoard.shift();
        }
        
        const randomHole = Math.floor(Math.random() * BOARD_WIDTH);
        for (let i = 0; i < garbagePending; i++) {
          const garbageRow = Array(BOARD_WIDTH).fill('#6b7280');
          garbageRow[randomHole] = '';
          raisedBoard.push(garbageRow);
        }
        return raisedBoard;
      });
      consumePendingGarbage(garbagePending);
      audio.playAttack();
      setLastActionText(`⚠️ 피습 +${garbagePending}줄!`);
      setActionTimer(12);
    }

    // Spawn next pieces
    spawnNextTurn();
  };

  const lockPieceAndContinue = () => {
    if (currentPiece) {
      lockPieceToBoard(currentPiece);
    }
  };

  const spawnNextTurn = () => {
    if (!nextPiece) return;
    
    // Check spawn collision immediately
    const checkFutureCollision = checkCollisionAt(nextPiece, boardRef.current, { x: 0, y: 0 });
    
    if (checkFutureCollision) {
      // Trigger GameOver
      onGameOver(id === 'p1' ? 'p2' : 'p1');
      audio.playGameOver();
      return;
    }

    setCurrentPiece(nextPiece);
    const nextType = getRandomPieceType();
    setNextPiece(createNewPiece(nextType));
    setCanHold(true);
  };

  // Keyboard Trigger Hook
  useEffect(() => {
    if (!gameActive || isAI || isPaused) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      
      // Prevent scrolling for arrows and space
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'enter'].includes(e.key)) {
        e.preventDefault();
      }

      if (id === 'p1') {
        // Player 1 Keys
        if (key === 'a') moveHorizontally(-1);
        if (key === 'd') moveHorizontally(1);
        if (key === 's') dropOneStep();
        if (key === 'w') rotatePiece();
        if (key === 'e') triggerHold();
        if (key === 'f' || e.key === ' ') triggerHardDrop();
        if (key === 'q') useItemSlot(0);
        if (key === 'shift') triggerHold(); // alternative
      } else {
        // Player 2 Keys
        if (e.key === 'ArrowLeft') moveHorizontally(-1);
        if (e.key === 'ArrowRight') moveHorizontally(1);
        if (e.key === 'ArrowDown') dropOneStep();
        if (e.key === 'ArrowUp') rotatePiece();
        if (key === 'l' || key === '/' || key === 'c') triggerHold();
        if (e.key === 'Enter') triggerHardDrop();
        if (key === 'p' || key === 'o' || key === ']') useItemSlot(0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    id,
    isAI,
    gameActive,
    isPaused,
    currentPiece,
    holdPiece,
    nextPiece,
    canHold,
    isFrozen,
    moveHorizontally,
    rotatePiece,
    triggerHold,
    triggerHardDrop,
    dropOneStep
  ]);

  // Use current item
  const useItemSlot = (slotIndex: number) => {
    if (ownedItems.length <= slotIndex || isPaused || !gameActive) return;
    const targetItem = ownedItems[slotIndex];
    audio.playItemUse();

    setOwnedItems((prev) => {
      const copy = [...prev];
      copy.splice(slotIndex, 1);
      return copy;
    });

    setLastActionText(`🔮 아이템 사용: ${ITEM_DECORATIONS[targetItem].name}`);
    setActionTimer(18);

    // Apply beneficial effects locally or pass attack item to parent
    if (targetItem === 'CLEAR_LINE') {
      setBoard((prev) => {
        const newBoard = prev.map((row) => [...row]);
        // removes bottom 3 rows
        for (let i = 0; i < 3; i++) {
          newBoard.pop();
          newBoard.unshift(Array(BOARD_WIDTH).fill(''));
        }
        return newBoard;
      });
    } else if (targetItem === 'BOMB') {
      applyBombBlast();
    } else {
      // Pass general attack effect to the other player!
      onItemAttack(targetItem, id);
    }
  };

  const applyBombBlast = () => {
    setBoard((prev) => {
      const newBoard = prev.map((row) => [...row]);
      // clear target 5x5 center coordinates
      const startR = 10;
      const endR = 16;
      for (let r = startR; r < endR; r++) {
        for (let c = 2; c < 8; c++) {
          newBoard[r][c] = '';
        }
      }
      return newBoard;
    });
    setLastActionText('💥 코어폭파 정화 완료!');
    setActionTimer(15);
  };

  // AI Logic Engine Loop (runs when player is AI)
  useEffect(() => {
    if (!gameActive || !isAI || isPaused) return;

    // AI speed determined by difficulty
    const aiIntervalTime = aiDifficulty === 'hard' ? 250 : aiDifficulty === 'medium' ? 500 : 900;

    const aiLoop = setInterval(() => {
      if (!currentPiece) return;

      // Smart decision maker algorithm (evaluator method)
      const bestMove = evaluateAIPlacement();

      if (!bestMove) {
        dropOneStep();
        return;
      }

      // Simulate step actions towards targets
      const currentRot = 0; // standard rotation relative index
      const targetRot = bestMove.rotationIndex;
      const targetCol = bestMove.column;

      // Decide: rotate, hold, move, or hard drop
      if (useItems && ownedItems.length > 0 && Math.random() < 0.35) {
        // AI uses accumulated item!
        useItemSlot(0);
        return;
      }

      // Check Hold potential
      if (bestMove.shouldHold && canHold) {
        triggerHold();
        return;
      }

      // Align rotation first
      if (bestMove.currentRotationState !== bestMove.rotationIndex) {
        rotatePiece();
        bestMove.currentRotationState = (bestMove.currentRotationState + 1) % 4;
        return;
      }

      // Align column
      const currCol = currentPiece.position.x;
      if (currCol < targetCol) {
        moveHorizontally(1);
      } else if (currCol > targetCol) {
        moveHorizontally(-1);
      } else {
        // instant hard drop on hard mode or random instant drops
        if (aiDifficulty === 'hard' || Math.random() < 0.6) {
          triggerHardDrop();
        } else {
          dropOneStep();
        }
      }

    }, aiIntervalTime);

    return () => clearInterval(aiLoop);
  }, [
    isAI,
    aiDifficulty,
    currentPiece,
    holdPiece,
    canHold,
    gameActive,
    isPaused,
    board,
    ownedItems
  ]);

  // Evaluator function to simulate placed positions and choose best column/rotation
  const evaluateAIPlacement = () => {
    if (!currentPiece) return null;

    let bestScore = -Infinity;
    let bestOption: { column: number; rotationIndex: number; shouldHold: boolean; currentRotationState: number } | null = null;

    const testPiecePermutations = (pieceObj: Piece, isHoldingOption: boolean) => {
      // try all rotations
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        let rotatedPiece = { ...pieceObj };
        // rotate matrix representation
        if (rIdx > 0) {
          const matrixSize = rotatedPiece.matrix.length;
          const newMatrix = Array(matrixSize).fill(0).map(() => Array(matrixSize).fill(0));
          for (let r = 0; r < matrixSize; r++) {
            for (let c = 0; c < matrixSize; c++) {
              newMatrix[c][matrixSize - 1 - r] = rotatedPiece.matrix[r][c];
            }
          }
          rotatedPiece.matrix = newMatrix;
        }

        // test all columns (offsets range from wall boundary collisions)
        for (let col = -2; col < BOARD_WIDTH + 2; col++) {
          const shiftedPiece = {
            ...rotatedPiece,
            position: { x: col, y: 0 }
          };

          // skip out of bounds columns
          if (checkCollisionAt(shiftedPiece, board, { x: 0, y: 0 })) {
            continue;
          }

          // simulate vertical fall to bottom
          let dropOffset = 0;
          while (!checkCollisionAt(shiftedPiece, board, { x: 0, y: dropOffset + 1 })) {
            dropOffset++;
          }

          const finalX = shiftedPiece.position.x;
          const finalY = shiftedPiece.position.y + dropOffset;

          // count heuristic parameters
          const linesClearedOnSimulation = getLinesCountOnSimulation(shiftedPiece, finalY, board);
          const computedStateScore = computeBoardMetrics(shiftedPiece, finalY, linesClearedOnSimulation);

          if (computedStateScore > bestScore) {
            bestScore = computedStateScore;
            bestOption = {
              column: finalX,
              rotationIndex: rIdx,
              shouldHold: isHoldingOption,
              currentRotationState: 0
            };
          }
        }
      }
    };

    // Evaluate standard piece
    testPiecePermutations(currentPiece, false);

    // Evaluate held piece option as well to see if holds give extremely better combinations
    if (holdPiece) {
      testPiecePermutations(holdPiece, true);
    }

    return bestOption;
  };

  const getLinesCountOnSimulation = (piece: Piece, landY: number, currentMatrix: string[][]): number => {
    const tempBoard = currentMatrix.map((r) => [...r]);
    const pMatrix = piece.matrix;
    for (let r = 0; r < pMatrix.length; r++) {
      for (let c = 0; c < pMatrix[r].length; c++) {
        if (pMatrix[r][c] !== 0) {
          const boardY = landY + r;
          const boardX = piece.position.x + c;
          if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
            tempBoard[boardY][boardX] = 'X';
          }
        }
      }
    }

    let cleared = 0;
    for (let r = 0; r < BOARD_HEIGHT; r++) {
      if (tempBoard[r].every((cell) => cell !== '')) {
        cleared++;
      }
    }
    return cleared;
  };

  const computeBoardMetrics = (piece: Piece, landY: number, simulatedLineClears: number): number => {
    // Standard heuristics formula: Height weight, Hole weight, Bumpiness weight
    const pMatrix = piece.matrix;
    // create virtual representation
    const tempBoard = board.map((r) => [...r]);
    for (let r = 0; r < pMatrix.length; r++) {
      for (let c = 0; c < pMatrix[r].length; c++) {
        if (pMatrix[r][c] !== 0) {
          const boardY = landY + r;
          const boardX = piece.position.x + c;
          if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
            tempBoard[boardY][boardX] = 'X';
          }
        }
      }
    }

    // Heuristics calculation
    const columnHeights = Array(BOARD_WIDTH).fill(0);
    for (let c = 0; c < BOARD_WIDTH; c++) {
      for (let r = 0; r < BOARD_HEIGHT; r++) {
        if (tempBoard[r][c] !== '') {
          columnHeights[c] = BOARD_HEIGHT - r;
          break;
        }
      }
    }

    const totalHeight = columnHeights.reduce((a, b) => a + b, 0);
    const maxHeight = Math.max(...columnHeights);

    // Count holes helper (open spaces below placed blocks)
    let holesCount = 0;
    for (let c = 0; c < BOARD_WIDTH; c++) {
      let blockSeen = false;
      for (let r = 0; r < BOARD_HEIGHT; r++) {
        if (tempBoard[r][c] !== '') {
          blockSeen = true;
        } else if (blockSeen && tempBoard[r][c] === '') {
          holesCount++;
        }
      }
    }

    // Count bumpiness (height absolute difference between neighbors)
    let bumpiness = 0;
    for (let c = 0; c < BOARD_WIDTH - 1; c++) {
      bumpiness += Math.abs(columnHeights[c] - columnHeights[c + 1]);
    }

    // Scores
    let totalScore = 0;
    totalScore -= maxHeight * 4.2;
    totalScore -= totalHeight * 1.5;
    totalScore -= holesCount * 12.0; // severe penalty for creating new holes
    totalScore -= bumpiness * 1.8;
    totalScore += simulatedLineClears * 9.0; // aggressive line clearance incentive, especially combos!

    return totalScore;
  };

  // Main automatic drop timer thread
  useEffect(() => {
    if (!gameActive || isPaused) return;

    // Tick speed calculation: level speeds up slightly, but FREEZE halves speed
    let baseDelay = Math.max(100, 750 - level * 45);
    
    // Difficulty balance for AI Tick speeds
    if (isAI) {
      if (aiDifficulty === 'easy') baseDelay = 1100;
      else if (aiDifficulty === 'medium') baseDelay = 700;
      else baseDelay = 450;
    }

    if (isFrozen) {
      baseDelay *= 2.5; // slow down drastically
    }

    const dropTimer = setInterval(() => {
      dropOneStep();
    }, baseDelay);

    return () => clearInterval(dropTimer);
  }, [gameActive, isPaused, level, isFrozen, isAI, aiDifficulty, dropOneStep]);

  // Track key status for continuous drop or shifting
  useEffect(() => {
    if (!gameActive || isPaused || isAI) return;

    const interval = setInterval(() => {
      // If keys are held, move faster (DAS effect)
    }, 80);

    return () => clearInterval(interval);
  }, [gameActive, isPaused, isAI]);


  // Helper selector for UI styling
  const getBlockStyle = (colorCode: string) => {
    if (!colorCode) return 'bg-slate-900/80 border-slate-950';
    return COLOR_CLASSES[colorCode] 
      ? `${COLOR_CLASSES[colorCode].bg} ${COLOR_CLASSES[colorCode].border} ${COLOR_CLASSES[colorCode].glow} border`
      : 'bg-indigo-500 border-indigo-400 border';
  };

  // Draw current falling piece on top of the grid matrix values
  const getRenderedBoard = () => {
    const displayBoard = board.map((row) => [...row]);

    if (currentPiece) {
      const { matrix, position, color, hasItem } = currentPiece;
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c] !== 0) {
            const boardY = position.y + r;
            const boardX = position.x + c;
            if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
              if (hasItem) {
                displayBoard[boardY][boardX] = '#f43f5e'; // glowing pink for items
              } else {
                displayBoard[boardY][boardX] = color;
              }
            }
          }
        }
      }
    }
    return displayBoard;
  };

  const renderedBoard = getRenderedBoard();

  return (
    <div className="flex flex-col items-center bg-zinc-950 p-4 rounded-none border border-zinc-800 relative overflow-hidden w-full max-w-sm">
      
      {/* Frozen Board overlay */}
      {isFrozen && (
        <div className="absolute inset-0 bg-zinc-950/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center pointer-events-none border border-zinc-700 gap-2 animate-pulse">
          <Snowflake className="w-10 h-10 text-white drop-shadow-lg" />
          <span className="text-white font-mono font-bold text-xs text-center bg-zinc-900 px-3 py-1.5 border border-zinc-750">
            SYSTEM CRYO-FROZEN
          </span>
        </div>
      )}

      {/* Extreme Alert pending garbage indicator */}
      {garbagePending > 0 && (
        <div className="absolute top-0 inset-x-0 h-1 bg-zinc-500 z-10 animate-pulse flex items-center justify-center">
          <div className="absolute top-2 px-2.5 py-1 bg-zinc-900 border border-zinc-700 rounded-none text-[8px] font-mono text-white flex items-center gap-1.5 shadow-md">
            <Zap className="w-3 h-3 text-white shrink-0 animate-bounce" />
            <span>PENDING ATTACK DETECTED: +{garbagePending} LINES</span>
          </div>
        </div>
      )}

      {/* Board Header Details */}
      <div className="flex items-center justify-between w-full mb-3 border-b border-zinc-850 pb-2">
        <div className="flex items-center gap-2 select-none">
          <span className="text-xl">{character.emoji}</span>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9px] font-bold text-zinc-400 uppercase tracking-wider">
                {id === 'p1' ? 'P1' : 'P2'}
              </span>
              {isAI && (
                <span className="text-[8px] bg-white text-zinc-950 border border-zinc-850 px-1 font-mono uppercase font-bold">
                  AI ({aiDifficulty})
                </span>
              )}
            </div>
            <h3 className="text-white text-xs font-mono font-bold max-w-[145px] truncate uppercase tracking-tight">{name}</h3>
          </div>
        </div>

        {/* Score box */}
        <div className="text-right">
          <span className="text-[8px] text-zinc-500 block uppercase font-mono tracking-widest">Score</span>
          <span className="text-white font-mono text-sm font-bold">{score.toLocaleString()}</span>
        </div>
      </div>

      {/* Playground: Hold - Main Board - Right Panel */}
      <div className="flex items-stretch justify-center gap-3 w-full">
        
        {/* Left Side: Hold Panel */}
        <div className="flex flex-col gap-3 w-14 shrink-0">
          <div className="bg-zinc-900/40 p-2 rounded-none border border-zinc-850 text-center">
            <span className="text-[8px] text-zinc-500 font-mono tracking-widest block mb-1 uppercase">HOLD</span>
            <div className="w-10 h-10 bg-zinc-950 rounded-none flex items-center justify-center border border-zinc-800 overflow-hidden">
              {holdPiece ? (
                <div className="scale-65 origin-center">
                  {holdPiece.matrix.map((row, rIdx) => (
                    <div key={rIdx} className="flex">
                      {row.map((cell, cIdx) => (
                        <div
                          key={cIdx}
                          className={`w-4 h-4 rounded-none border-zinc-950 ${
                            cell !== 0 ? (holdPiece.hasItem ? 'bg-white shadow-md' : COLOR_CLASSES[holdPiece.color]?.bg || 'bg-zinc-650') : 'bg-transparent'
                          }`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-[10px] text-zinc-300 font-mono">-</span>
              )}
            </div>
            <span className="text-[8px] bg-zinc-950 text-zinc-400 font-mono px-1 rounded-none block mt-1 uppercase border border-zinc-850 font-bold">
              {id === 'p1' ? 'E' : '/'}
            </span>
          </div>

          {/* Items slot bubble */}
          {useItems && (
            <div className="bg-zinc-900/40 p-1.5 rounded-none border border-zinc-850 flex flex-col items-center gap-2">
              <span className="text-[8px] text-zinc-500 block font-mono font-bold uppercase tracking-wider text-center">ITEM</span>
              
              {/* Item index 1 */}
              <div className="w-10 h-10 bg-zinc-950 rounded-none flex items-center justify-center border border-zinc-800 relative group">
                {ownedItems[0] ? (
                  <div className="p-1 rounded-none bg-zinc-90 w-full h-full flex items-center justify-center text-white relative">
                    {ITEM_DECORATIONS[ownedItems[0]].icon}
                    <span className="absolute bottom-0 right-0 text-[7px] bg-white text-zinc-950 px-1 font-mono font-bold border-t border-l border-zinc-850">
                      {id === 'p1' ? 'Q' : ']'}
                    </span>
                  </div>
                ) : (
                  <span className="text-[9px] text-zinc-700 font-mono">-</span>
                )}
              </div>

              {/* Item index 2 */}
              <div className="w-10 h-10 bg-zinc-950 rounded-none flex items-center justify-center border border-zinc-800 relative">
                {ownedItems[1] ? (
                  <div className="p-1 rounded-none bg-zinc-90 w-full h-full flex items-center justify-center text-white relative">
                    {ITEM_DECORATIONS[ownedItems[1]].icon}
                  </div>
                ) : (
                  <span className="text-[9px] text-zinc-700 font-mono">-</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Center Side: Main Tetris 10x20 Grid Display */}
        <div className="relative bg-zinc-950 p-1 rounded-none border border-zinc-850 overflow-hidden shadow-inner">
          <div className="grid grid-cols-10 gap-0.5">
            {renderedBoard.slice(VISIBLE_START_ROW).map((row, rIdx) => 
              row.map((cell, cIdx) => {
                const itemKey = `${rIdx + VISIBLE_START_ROW}-${cIdx}`;
                const cellItem = itemCells[itemKey];

                return (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    id={`cell-${id}-${rIdx}-${cIdx}`}
                    className={`w-5 h-5 rounded-none transition-all duration-75 relative flex items-center justify-center ${getBlockStyle(cell)}`}
                  >
                    {/* Glowing highlight point for items */}
                    {cell === '#f43f5e' && (
                      <div className="absolute inset-0.5 bg-white/20 rounded-none animate-ping block" />
                    )}
                    {cell === '#f43f5e' && cellItem && (
                      <div className="z-10 text-[9px] drop-shadow-sm font-bold text-white">
                        ★
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Action floating combo indicator */}
          <AnimatePresence>
            {actionTimer > 0 && lastActionText && (
              <motion.div
                initial={{ opacity: 0, y: 15, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -15, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-x-0 bottom-4 text-center z-10 pointer-events-none"
              >
                <span className="inline-block bg-zinc-950 py-1.5 px-3 rounded-none border border-zinc-700 text-[9px] text-white font-mono font-bold uppercase tracking-wide shadow-lg">
                  {lastActionText}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Side: Next Preview Panel */}
        <div className="flex flex-col gap-3 w-14 shrink-0 justify-between">
          <div className="bg-zinc-900/40 p-2 rounded-none border border-zinc-850 text-center">
            <span className="text-[8px] text-zinc-500 font-mono tracking-widest block mb-1 uppercase">NEXT</span>
            <div className="w-10 h-10 bg-zinc-950 rounded-none flex items-center justify-center border border-zinc-800 overflow-hidden">
              {nextPiece ? (
                <div className="scale-65 origin-center">
                  {nextPiece.matrix.map((row, rIdx) => (
                    <div key={rIdx} className="flex">
                      {row.map((cell, cIdx) => (
                        <div
                          key={cIdx}
                          className={`w-4 h-4 rounded-none border-zinc-950 ${
                            cell !== 0 ? (nextPiece.hasItem ? 'bg-white shadow-md' : COLOR_CLASSES[nextPiece.color]?.bg || 'bg-zinc-650') : 'bg-transparent'
                          }`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-[10px] text-zinc-300 font-mono">-</span>
              )}
            </div>
          </div>

          {/* Simple Statistics indicators */}
          <div className="bg-zinc-900/30 p-2 rounded-none border border-zinc-850 text-center flex flex-col gap-2">
            <div>
              <span className="text-[8px] text-zinc-500 block uppercase font-mono tracking-tight">Lines</span>
              <span className="text-white text-xs font-mono font-bold">{linesTotal}</span>
            </div>
            <div className="border-t border-zinc-850/60 pt-1">
              <span className="text-[8px] text-zinc-500 block uppercase font-mono tracking-tight">Level</span>
              <span className="text-white text-xs font-mono font-bold">{level}</span>
            </div>
            {combo > 1 && (
              <div className="border-t border-zinc-850/60 pt-1 text-white animate-pulse">
                <span className="text-[8px] block uppercase font-mono">Combo</span>
                <span className="text-xs font-mono font-extrabold">{combo}🔥</span>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Keyboard guide tooltip help at the bottom corner for Player setup */}
      {!isAI && (
        <div className="w-full mt-3 bg-zinc-900/30 p-2 rounded-none text-[8.5px] text-zinc-400 border border-zinc-850 flex flex-col gap-1 select-none font-mono">
          <div className="flex items-center gap-1.5 border-b border-zinc-850 pb-1 text-zinc-300">
            <Sparkles className="w-3 h-3 text-white shrink-0" />
            <span className="font-bold uppercase tracking-wider">CONTROLS ({id === 'p1' ? 'P1' : 'P2'})</span>
          </div>
          {id === 'p1' ? (
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">A;D</b> : MOVE</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">W</b> : ROTATE</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">S</b> : DROP</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">SPACE</b> : INSTANT</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">E</b> : HOLD</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">Q</b> : ITEM</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">←;→</b> : MOVE</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">↑</b> : ROTATE</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">↓</b> : DROP</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">ENTER</b> : INSTANT</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">/</b> : HOLD</div>
              <div><b className="text-white font-mono bg-zinc-950 px-1 rounded-none border border-zinc-850">]</b> : ITEM</div>
            </div>
          )}
        </div>
      )}

      {isAI && (
        <div className="w-full mt-3 bg-zinc-900/60 p-2 rounded-none text-[8.5px] text-zinc-400 border border-zinc-800 flex items-center gap-1.5 select-none font-mono">
          <ChevronRight className="w-3.5 h-3.5 text-white shrink-0 animate-pulse" />
          <span><b>AI SYSTEM CAPABLE</b>: LEVEL {aiDifficulty.toUpperCase()} OPERATIONAL</span>
        </div>
      )}

    </div>
  );
};
