export interface Player {
  id: string;
  userId: string;
  username: string;
  hand: string[];
  score: number;
}

export interface Submission {
  playerId: string;
  card: string;
}

export interface RoomConfig {
  language: string;
  decks: string[];
}

export interface Room {
  id: string;
  players: Player[];
  gameState: "lobby" | "playing" | "judging" | "results" | "game_over";
  round: number;
  judgeIndex: number;
  currentApple: string | null;
  submissions: Submission[];
  config: RoomConfig;
  lastWinner?: string;
  lastWinningCard?: string;
}

export interface User {
  id: string;
  username: string;
  points: number;
  unlockedDecks: string[];
}
