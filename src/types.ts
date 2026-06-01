/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L' | 'G'; // 'G' for garbage or item if needed

export interface Point {
  x: number;
  y: number;
}

export interface Piece {
  matrix: number[][]; // 0: empty, 1+: block type color
  type: TetrominoType;
  position: Point;
  color: string;
  hasItem?: boolean;
  itemType?: ItemType;
}

export type ItemType = 
  | 'CLEAR_LINE'   // 쉴드/라인 클리어: 내 화면 맨 아래 일부분 삭제
  | 'SEND_GRAVITY'  // 중력 역전/추가 공격: 상대에게 쓰레기 줄 즉시 추가
  | 'FREEZE'        // 상대 얼리기: 상대방 조작을 2초간 둔화/얼림
  | 'SCRAMBLE'      // 화면 뒤섞기: 상대방 보드의 블록 위치를 무작위로 살짝 비틀기
  | 'BOMB';         // 폭탄: 주변 블록을 폭파시킴

export interface Character {
  id: string;
  name: string;
  jpName?: string;
  emoji: string;
  color: string;
  description: string;
  abilityName: string;
  abilityDesc: string;
}

export interface PlayerState {
  id: 'p1' | 'p2';
  name: string;
  isAI: boolean;
  character: Character;
  board: string[][]; // Holds colors or empty strings ''
  currentPiece: Piece | null;
  nextPiece: Piece;
  holdPiece: Piece | null;
  canHold: boolean;
  score: number;
  linesCleared: number;
  combos: number;
  garbagePending: number; // Incoming lines to be added
  gameOver: boolean;
  activeItems: { type: ItemType; duration: number }[];
  lastAction: string; // Action display (e.g., "TETRIS!", "4 Combo!", "FREEZE!")
  actionTimer: number; // Animation countdown for lastAction
}

export interface GameSettings {
  mode: 'pvp' | 'ai';
  aiDifficulty: 'easy' | 'medium' | 'hard';
  useItems: boolean;
  soundEnabled: boolean;
}

export const CHARACTERS: Character[] = [
  {
    id: 'tokki',
    name: '빛바랜 토끼 (Rabbit)',
    emoji: '🐰',
    color: 'from-pink-400 to-rose-500',
    description: '귀엽지만 재빠른 토끼입니다.',
    abilityName: '당근 쉴드 (Shield)',
    abilityDesc: '피격 시 20% 확률로 상대방의 공격(쓰레기 줄)을 방어합니다.'
  },
  {
    id: 'gom',
    name: '듬직한 곰 (Bear)',
    emoji: '🐻',
    color: 'from-amber-500 to-amber-700',
    description: '느리지만 묵직한 힘을 가진 곰입니다.',
    abilityName: '불도저 공격 (Heavy Clears)',
    abilityDesc: '라인을 2줄 이상 동시에 제거할 때, 추가 쓰레기 줄을 +1 더 보냅니다.'
  },
  {
    id: 'goyang',
    name: '행운의 고양이 (Cat)',
    emoji: '🐱',
    color: 'from-yellow-400 to-orange-500',
    description: '보관 가방이 두둑한 욕심쟁이 고양이입니다.',
    abilityName: '행운 상자 (Lucky Box)',
    abilityDesc: '아이템 전에서 강력한 공격 아이템을 더 자주 획득합니다.'
  },
  {
    id: 'yeowoo',
    name: '영리한 여우 (Fox)',
    emoji: '🦊',
    color: 'from-orange-500 to-red-600',
    description: '치밀하고 날렵한 여우입니다.',
    abilityName: '콤보 마스터 (Combo Master)',
    abilityDesc: '콤보 지속 시 보너스 점수가 증가하고 상대 속도를 살짝 낮춥니다.'
  }
];

export const TETROMINOES: Record<TetrominoType, { matrix: number[][]; color: string }> = {
  I: {
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ],
    color: '#06b6d4' // Cyan 500
  },
  O: {
    matrix: [
      [1, 1],
      [1, 1]
    ],
    color: '#eab308' // Yellow 500
  },
  T: {
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    color: '#a855f7' // Purple 500
  },
  S: {
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0]
    ],
    color: '#22c55e' // Green 500
  },
  Z: {
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0]
    ],
    color: '#ef4444' // Red 500
  },
  J: {
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    color: '#3b82f6' // Blue 500
  },
  L: {
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0]
    ],
    color: '#f97316' // Orange 500
  },
  G: {
    matrix: [[1]],
    color: '#6b7280' // Gray 500 for garbage
  }
};
