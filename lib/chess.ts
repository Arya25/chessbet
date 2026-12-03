import { Chess, type Square } from "chess.js";

/** Validate a UCI move list from a starting FEN and return the equivalent SAN moves. */
export function uciToSan(startFen: string, moves: string[]): string[] {
  const game = new Chess(startFen);
  return moves.map((uci) => {
    const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i.exec(uci);
    if (!match) throw new Error(`Invalid UCI move: ${uci}`);
    const move = game.move({ from: match[1] as Square, to: match[2] as Square, promotion: match[3]?.toLowerCase() });
    return move.san;
  });
}
