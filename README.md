# Chess Bet

A play-money chess prediction game built with Next.js App Router, Supabase, Tailwind CSS v4, `react-chessboard`, and `chess.js`. Next-move suggestions run in the browser with the Stockfish 19 Lite WebAssembly engine.

## Getting started

1. Install Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local` and fill in the Supabase project values.
3. Apply `supabase/migrations/20261203000000_chess_bet.sql` in the Supabase SQL editor.
4. In Supabase Authentication settings, enable Google and Email providers and set the site URL to `http://localhost:3000` with the callback URL `http://localhost:3000/auth/callback`.
5. Run `npm install` and `npm run dev`.

The homepage works as a local guest demo. Guest picks only change the browser session balance. Sign in to save picks and balance in Supabase. The migration creates the tables, RLS policies, starter markets, new-player chip grant, and atomic betting RPC. The service role key is never used in browser code.

All chips are for entertainment only and have no cash value. The board, match, crowd statistics, feed starter entries, and leaderboard are demo data. Newly placed authenticated picks can flow into the activity feed through Supabase Realtime.

For live tournament moves, use the official Lichess Broadcast PGN stream for the chosen round: `https://lichess.org/api/stream/broadcast/round/{broadcastRoundId}.pgn`. Parse its PGN into a FEN with `chess.js`, then run Stockfish against that position. A specific broadcast round still needs to be selected before the demo board can show live positions. Unauthenticated broadcast endpoints are rate-limited by Lichess.

The bundled Stockfish engine is GPL-3.0 licensed; see `public/engine/COPYING.txt` and the [Stockfish.js source](https://github.com/nmrugg/stockfish.js). Review the license requirements before distributing a hosted version.
