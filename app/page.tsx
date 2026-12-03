"use client";

import { useEffect, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import { Activity, ArrowRight, Bell, Check, Clock3, CircleHelp, Flame, Gem, Globe2, Plus, Radio, Settings2, ShieldCheck, Sparkles, Trophy, UserRound, WalletCards, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uciToSan } from "@/lib/chess";

const DEMO_FEN = "r1bq1rk1/pp1n1ppp/2pbpn2/3p4/3P4/2NBPN2/PPP2PPP/R1BQ1RK1 w - - 3 8";
type Choice = { label: string; odds: number; color: string };
type Market = { id: string; title: string; subtitle: string; category: string; choices: Choice[]; volume: number; closes: string };
type ActivityItem = { id: string; user: string; avatar: string; pick: string; market: string; amount: number; time: string; tone: string };

const markets: Market[] = [
  { id: "winner", title: "Who will win?", subtitle: "FIDE World Championship · Game 8", category: "MATCH RESULT", choices: [{ label: "Gukesh", odds: 2.14, color: "green" }, { label: "Ding", odds: 3.25, color: "blue" }, { label: "Draw", odds: 2.62, color: "amber" }], volume: 18420, closes: "Before the game ends" },
  { id: "next-move", title: "What will the next move be?", subtitle: "Top moves suggested by Stockfish", category: "NEXT MOVE", choices: [{ label: "e4", odds: 2.14, color: "green" }, { label: "Re1", odds: 3.2, color: "blue" }, { label: "h3", odds: 4.3, color: "amber" }, { label: "a4", odds: 5.8, color: "violet" }, { label: "a3", odds: 7.1, color: "green" }, { label: "Other", odds: 3.7, color: "blue" }], volume: 6320, closes: "Before White moves" },
];

const initialActivity: ActivityItem[] = [
  { id: "1", user: "knightowl", avatar: "K", pick: "Gukesh", market: "Match result", amount: 250, time: "12 sec ago", tone: "green" },
  { id: "2", user: "64squares", avatar: "6", pick: "Draw", market: "Match result", amount: 120, time: "34 sec ago", tone: "amber" },
  { id: "3", user: "endgame_enjoyer", avatar: "E", pick: "e4", market: "Next move", amount: 500, time: "1 min ago", tone: "blue" },
  { id: "4", user: "pawn_stars", avatar: "P", pick: "Ding", market: "Match result", amount: 75, time: "2 min ago", tone: "violet" },
  { id: "5", user: "quietposition", avatar: "Q", pick: "Re1", market: "Next move", amount: 180, time: "3 min ago", tone: "green" },
];

const rankings = [
  { name: "knightowl", chips: 24860, avatar: "K", change: "+2" },
  { name: "quietposition", chips: 22140, avatar: "Q", change: "−" },
  { name: "rookie_mistake", chips: 19820, avatar: "R", change: "+4" },
  { name: "you", chips: 12450, avatar: "Y", change: "+8", you: true },
];
const money = (n: number) => n.toLocaleString("en-US");

function Brand() {
  return <a href="#live" className="flex items-center gap-2.5 no-underline"><span className="grid size-9 place-items-center rounded-xl bg-[#176b4a] text-white"><span className="text-[20px] leading-none">♞</span></span><span className="text-[17px] font-bold tracking-[-.55px] text-[#17201c]">chess<span className="text-[#176b4a]">bet</span></span></a>;
}

export default function Home() {
  const [activeNav, setActiveNav] = useState("Live");
  const [selectedMarket, setSelectedMarket] = useState("winner");
  const [selectedChoice, setSelectedChoice] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState(100);
  const [balance, setBalance] = useState(12450);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [toast, setToast] = useState("");
  const [feed, setFeed] = useState(initialActivity);
  const [loading, setLoading] = useState(false);
  const [myBets, setMyBets] = useState<{ pick: string; amount: number; odds: number; market: string }[]>([]);
  const [serverMarkets, setServerMarkets] = useState<Market[]>([]);
  const [engineChoices, setEngineChoices] = useState<Choice[]>(markets[1].choices.slice(0, 5));
  const [engineReady, setEngineReady] = useState(false);
  const [engineStatus, setEngineStatus] = useState("Starting engine…");
  const engine = useRef<Worker | null>(null);
  const engineResults = useRef(new Map<number, string>());

  useEffect(() => {
    const worker = new Worker("/engine/stockfish.js");
    engine.current = worker;
    worker.onmessage = (event: MessageEvent<string>) => {
      const line = String(event.data);
      if (line.includes("uciok")) worker.postMessage("isready");
      if (line.includes("readyok")) setEngineReady(true);
      const depthMatch = line.match(/\bdepth (\d+)/);
      const multipvMatch = line.match(/\bmultipv (\d+)/);
      const pvMatch = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
      if (depthMatch && Number(depthMatch[1]) >= 8 && multipvMatch && pvMatch) {
        try {
          const uci = pvMatch[1];
          const rank = Number(multipvMatch[1]);
          engineResults.current.set(rank, uciToSan(DEMO_FEN, [uci])[0]);
          if (engineResults.current.size >= 5) setEngineChoices(markets[1].choices.slice(0, 5).map((item, index) => ({ ...item, label: engineResults.current.get(index + 1) ?? item.label })));
          setEngineStatus(`Stockfish · depth ${depthMatch[1]}`);
        } catch { setEngineStatus("Stockfish ready"); }
      }
    };
    worker.onerror = () => setEngineStatus("Engine unavailable");
    worker.postMessage("uci");
    return () => { worker.postMessage("stop"); worker.postMessage("quit"); worker.terminate(); engine.current = null; };
  }, []);

  useEffect(() => {
    if (!engineReady) return;
    setEngineStatus("Finding top moves…");
    engine.current?.postMessage("setoption name MultiPV value 5");
    engine.current?.postMessage(`position fen ${DEMO_FEN}`);
    engine.current?.postMessage("go depth 8");
  }, [engineReady]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      setUser({ id: data.user.id, email: data.user.email });
      supabase.from("profiles").select("balance").eq("id", data.user.id).maybeSingle().then(({ data: profile }) => { if (profile) setBalance(profile.balance); });
    });
    supabase.from("markets").select("id,title,subtitle,category,choices,volume,closes").eq("status", "open").order("created_at").then(({ data }) => {
      if (data?.length) setServerMarkets(data.map((m) => ({ ...m, choices: m.choices as Choice[] })));
    });
    const channel = supabase.channel("live-activity").on("postgres_changes", { event: "INSERT", schema: "public", table: "bets" }, (payload) => {
      const row = payload.new as { id: string; pick_label: string; amount: number };
      setFeed((prev) => [{ id: row.id, user: "a player", avatar: "♟", pick: row.pick_label, market: "New pick", amount: row.amount, time: "just now", tone: "green" }, ...prev].slice(0, 7));
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const activeMarkets = serverMarkets.length ? serverMarkets : markets;
  const currentMarket = activeMarkets.find((market) => market.id === selectedMarket) ?? activeMarkets.find((market) => market.category === (selectedMarket === "winner" ? "MATCH RESULT" : "NEXT MOVE")) ?? markets.find((market) => market.id === selectedMarket)!;
  const choices = currentMarket.category === "NEXT MOVE" ? [...engineChoices, markets[1].choices[5]] : currentMarket.choices;
  const selected = selectedChoice[currentMarket.id];
  const choice = choices.find((item) => item.label === selected);
  const potential = choice ? Math.floor(amount * choice.odds) : 0;

  const placeBet = async () => {
    if (!selected || !choice || loading) { setToast("Select an outcome first."); return; }
    if (!Number.isInteger(amount) || amount < 10 || amount > balance) { setToast("Enter an amount from 10 to your chip balance."); return; }
    setLoading(true);
    if (user) {
      const { data, error } = await createClient().rpc("place_bet", { p_market_id: currentMarket.id, p_pick_label: selected, p_amount: amount });
      setLoading(false);
      if (error) { setToast(error.message.includes("Insufficient") ? "Not enough chips." : "Could not place pick. Try again."); return; }
      if (typeof data?.balance === "number") setBalance(data.balance);
    } else { setLoading(false); setBalance((value) => value - amount); }
    setMyBets((items) => [{ pick: selected, amount, odds: choice.odds, market: currentMarket.title }, ...items]);
    if (!user) setFeed((items) => [{ id: crypto.randomUUID(), user: "you", avatar: "Y", pick: selected, market: currentMarket.category.toLowerCase(), amount, time: "just now", tone: choice.color }, ...items].slice(0, 7));
    setToast(`Pick placed: ${selected} · ${money(amount)} chips`);
  };
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(""), 3200); return () => clearTimeout(id); }, [toast]);

  return <main className="min-h-screen bg-[#f7f8f6] text-[#17201c]">
    <header className="sticky top-0 z-30 border-b border-[#e8ece8] bg-[#ffffffed] backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-[1480px] items-center justify-between px-4 sm:px-7 xl:px-10">
        <div className="flex items-center gap-10"><Brand/><nav className="hidden items-center gap-1 md:flex">{["Live", "Tournaments", "Leaderboard"].map((item) => <a key={item} href={item === "Live" ? "#live" : item === "Leaderboard" ? "#leaderboard" : "#markets"} onClick={() => setActiveNav(item)} className={`rounded-lg px-3.5 py-2 text-[13px] font-semibold no-underline transition ${activeNav === item ? "bg-[#eaf4ef] text-[#176b4a]" : "text-[#78847d] hover:bg-[#f3f5f3] hover:text-[#24322b]"}`}>{item}</a>)}</nav></div>
        <div className="flex items-center gap-3"><div className="hidden items-center gap-2 rounded-full border border-[#e8ece8] bg-white px-3.5 py-2 sm:flex"><span className="grid size-[22px] place-items-center rounded-full bg-[#eaf4ef] text-[12px] text-[#176b4a]">◈</span><span className="text-[13px] font-bold tabular-nums">{money(balance)}</span><span className="text-[11px] text-[#89948d]">chips</span><button aria-label="Get more chips" onClick={() => setToast("Daily chip drop: 500 chips.")} className="ml-1 rounded-md bg-[#176b4a] p-1 text-white"><Plus size={12}/></button></div><button aria-label="Notifications" onClick={() => setToast("No new notifications.")} className="relative grid size-9 place-items-center rounded-full border border-[#e8ece8] bg-white text-[#748078]"><Bell size={16}/><i className="absolute right-[7px] top-[7px] size-1.5 rounded-full bg-[#ef925c]"/></button><a href="/login" aria-label="Profile and sign in" className="grid size-9 place-items-center rounded-full bg-[#dcebe2] text-[12px] font-bold text-[#176b4a] no-underline">{user?.email?.[0]?.toUpperCase() ?? "Y"}</a></div>
      </div>
    </header>

    <div className="mx-auto max-w-[1480px] px-4 pb-10 pt-5 sm:px-7 sm:pt-7 xl:px-10">
      <div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2 text-[12px] text-[#8b9690]"><span>Chess</span><span>/</span><span className="font-semibold text-[#435148]">Live arena</span></div><div className="rounded-full bg-[#edf4ef] px-2.5 py-1.5 text-[11px] font-semibold text-[#347255]">All times UTC</div></div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="min-w-0 space-y-5" id="live">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7ebe7] bg-white px-4 py-3.5 sm:px-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#f1f4f1] px-2.5 py-1 text-[9px] font-bold tracking-[.08em] text-[#68776c]">SAMPLE GAME</span><span className="text-[11px] text-[#849087]">World Championship · Game 8</span></div><p className="mt-1.5 text-[15px] font-bold tracking-[-.25px]">Gukesh D. <span className="mx-1.5 text-[#9ba49d]">vs</span> Ding Liren</p></div><div className="flex items-center gap-4 text-[10px] text-[#758178]"><span className="hidden items-center gap-1.5 sm:flex"><Globe2 size={13}/> Singapore</span><span className="flex items-center gap-1.5"><Activity size={13}/> 2,841 watching</span><span className="hidden items-center gap-1.5 sm:flex"><WalletCards size={13}/> 54,520 chips in play</span></div></div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(300px,.92fr)_minmax(420px,1.08fr)]">
            <section className="min-w-0 rounded-2xl border border-[#e7ebe7] bg-white p-4 sm:p-5"><div className="mb-4 flex items-center justify-between"><div><p className="text-[14px] font-bold tracking-[-.2px]">Live board</p><p className="mt-1 text-[11px] text-[#909a94]">Position after 7...Be7</p></div><span className="rounded-md bg-[#eaf4ef] px-2 py-1 text-[10px] font-semibold text-[#347255]">Demo data</span></div><div className="board-wrap mx-auto w-full max-w-[450px]"><Chessboard options={{ position: DEMO_FEN, boardOrientation: "white", allowDragging: false, animationDurationInMs: 220, darkSquareStyle: { backgroundColor: "#779b81" }, lightSquareStyle: { backgroundColor: "#e8eee4" }, boardStyle: { borderRadius: "10px" }, showNotation: true }}/></div><div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f6f8f6] px-3.5 py-3"><div><p className="text-[11px] font-semibold">Ruy Lopez · Closed variation</p><p className="mt-0.5 text-[10px] text-[#929c96]">Position evaluation: +0.2</p></div><span className="text-[10px] text-[#819087]">{engineStatus}</span></div></section>

            <section className="min-w-0 space-y-4" id="markets"><div className="flex items-end justify-between gap-2"><div><p className="text-[17px] font-bold tracking-[-.4px]">Markets</p><p className="mt-1 text-[11px] text-[#89948d]">Free play chips · no cash value</p></div></div><div className="flex gap-2">{[{ id: "winner", label: "Match result" }, { id: "next-move", label: "Next move" }].map((tab) => <button onClick={() => setSelectedMarket(tab.id)} key={tab.id} className={`rounded-full px-3.5 py-2 text-[11px] font-semibold transition ${selectedMarket === tab.id ? "bg-[#176b4a] text-white" : "border border-[#e7ebe7] bg-white text-[#77837b] hover:border-[#abc5b4]"}`}>{tab.label}</button>)}</div>
              <div className="rounded-2xl border border-[#e7ebe7] bg-white p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><div><span className="rounded-md bg-[#f3f6f3] px-2 py-1 text-[9px] font-bold tracking-[.08em] text-[#758178]">{currentMarket.category}</span><h2 className="mt-3 text-[16px] font-bold tracking-[-.35px]">{currentMarket.title}</h2><p className="mt-1 text-[11px] text-[#8b9690]">{currentMarket.category === "NEXT MOVE" ? engineStatus : currentMarket.subtitle}</p></div><span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[10px] text-[#8b9690]"><Clock3 size={12}/>{currentMarket.closes}</span></div>
                <div className={`mt-4 grid gap-2 ${currentMarket.category === "NEXT MOVE" ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3"}`}>{choices.map((option) => <button key={option.label} onClick={() => setSelectedChoice((s) => ({ ...s, [currentMarket.id]: option.label }))} className={`min-w-0 rounded-xl border px-2.5 py-3 text-left transition sm:px-3 ${selected === option.label ? "border-[#32825b] bg-[#edf6f0] ring-1 ring-[#32825b]" : "border-[#e9ede9] bg-white hover:border-[#afc7b7]"}`}><span className={`block truncate text-[12px] font-bold ${selected === option.label ? "text-[#176b4a]" : "text-[#48544c]"}`}>{option.label}</span><span className="mt-1.5 flex items-center gap-1 text-[10px] text-[#929c96]">{option.odds.toFixed(2)}× <span className="text-[#a2aaa4]">·</span><span className={`inline-block size-1.5 rounded-full ${option.color === "green" ? "bg-[#5da978]" : option.color === "blue" ? "bg-[#668cc7]" : option.color === "amber" ? "bg-[#dbad54]" : "bg-[#aa80b8]"}`}/>Suggested</span></button>)}</div>
                <div className="mt-4 flex items-center justify-between"><label htmlFor="bet-amount" className="text-[11px] font-semibold text-[#58655d]">Pick amount</label><span className="text-[10px] text-[#929c96]">Balance <strong className="text-[#57645c]">◈ {money(balance)}</strong></span></div><div className="mt-2 flex items-center gap-2"><div className="relative min-w-0 flex-1"><input id="bet-amount" type="number" min={10} max={balance} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} className="h-10 w-full rounded-lg border border-[#e7ebe7] bg-[#fbfcfb] px-3 pr-14 text-[13px] font-semibold outline-none transition focus:border-[#32825b]"/><span className="pointer-events-none absolute right-3 top-[12px] text-[10px] text-[#929c96]">chips</span></div>{[50, 100, 250].map((n) => <button key={n} onClick={() => setAmount(n)} className={`h-10 rounded-lg border px-2.5 text-[10px] font-semibold ${amount === n ? "border-[#c4dbcc] bg-[#f0f7f2] text-[#276e4b]" : "border-[#e7ebe7] text-[#77837b] hover:bg-[#f8faf8]"}`}>{n}</button>)}</div>
                <div className="mt-3 flex items-center justify-between rounded-lg bg-[#f6f8f6] px-3 py-2.5"><span className="text-[10px] text-[#78847d]">Potential return</span><span className="text-[12px] font-bold text-[#176b4a]">◈ {money(potential)} <span className="ml-1 text-[9px] font-normal text-[#829087]">{choice ? `incl. stake · ${choice.odds.toFixed(2)}×` : "select an outcome"}</span></span></div>
                <button onClick={placeBet} disabled={loading} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#176b4a] text-[12px] font-bold text-white transition hover:bg-[#125a3e] disabled:cursor-wait disabled:opacity-60">{loading ? "Placing pick…" : <>Place pick <span className="font-normal text-white/80">·</span> ◈ {money(amount)} <ArrowRight size={14}/></>}</button><p className="mt-2 flex items-center justify-center gap-1 text-[9px] text-[#a0a9a3]"><ShieldCheck size={11}/> Play chips have no cash value.</p></div>
            </section>
          </div>

          <section className="rounded-2xl border border-[#e7ebe7] bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-[14px] font-bold">Your open picks</h2><p className="mt-1 text-[10px] text-[#909a94]">Current game</p></div><span className="rounded-full bg-[#f2f5f2] px-2.5 py-1 text-[10px] font-semibold text-[#758178]">{myBets.length} open</span></div>{myBets.length ? <div className="mt-3 divide-y divide-[#edf0ed]">{myBets.map((bet, i) => <div key={i} className="flex items-center justify-between py-3"><div><p className="text-[12px] font-semibold">{bet.pick} <span className="font-normal text-[#909a94]">· {bet.market}</span></p><p className="mt-1 text-[10px] text-[#99a29c]">{bet.odds.toFixed(2)}× odds</p></div><span className="text-[12px] font-bold">◈ {money(bet.amount)}</span></div>)}</div> : <div className="mt-4 rounded-xl bg-[#f8faf8] px-4 py-3 text-[11px] text-[#87928b]">No picks placed yet.</div>}</section>
        </section>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-[#e7ebe7] bg-white"><div className="flex items-center justify-between border-b border-[#edf0ed] px-4 py-4"><div><h2 className="text-[13px] font-bold">Crowd pulse</h2><p className="mt-1 text-[10px] text-[#929c96]">Match result picks</p></div><span className="flex items-center gap-1.5 text-[10px] font-semibold text-[#38805a]"><span className="size-1.5 rounded-full bg-[#54a270]"/>LIVE</span></div><div className="px-4 py-3"><div className="mb-3 flex items-center justify-between text-[10px]"><span className="font-semibold text-[#435148]">Sentiment by chips</span><span className="text-[#97a19b]">Demo</span></div><div className="flex h-2 overflow-hidden rounded-full"><span className="w-[52%] bg-[#64a67b]"/><span className="w-[21%] bg-[#82a0c8]"/><span className="w-[27%] bg-[#e0bd72]"/></div><div className="mt-2 flex justify-between text-[9px] text-[#7e8a82]"><span>Gukesh <b className="text-[#47805c]">52%</b></span><span>Ding <b className="text-[#617fa5]">21%</b></span><span>Draw <b className="text-[#b08b43">27%</b></span></div></div><div className="border-t border-[#edf0ed] px-4 py-3"><div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold text-[#56645b]">Latest picks</span><span className="text-[9px] text-[#a0a9a3]">Demo feed</span></div><div className="space-y-0.5">{feed.slice(0, 5).map((item) => <div key={item.id} className="flex items-center gap-2.5 rounded-lg py-2"><span className={`grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-bold ${item.tone === "green" ? "bg-[#eaf4ee] text-[#49805c]" : item.tone === "blue" ? "bg-[#eef2f8] text-[#6982aa]" : item.tone === "amber" ? "bg-[#fbf5e9] text-[#b18c45]" : "bg-[#f4eff8] text-[#8b72a0]"}`}>{item.avatar}</span><div className="min-w-0 flex-1"><p className="truncate text-[10px] leading-4"><span className="font-bold text-[#536057]">{item.user}</span><span className="text-[#909a94]"> picked </span><span className="font-semibold text-[#45534a]">{item.pick}</span></p><p className="text-[9px] text-[#a0a9a3]">{item.market} · {item.time}</p></div><span className="whitespace-nowrap text-[10px] font-bold text-[#68766d]">◈ {money(item.amount)}</span></div>)}</div><button onClick={() => setToast("Showing the latest community picks.")} className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-[#f7f9f7] py-2.5 text-[10px] font-semibold text-[#66736a] hover:bg-[#f0f4f0]">See all activity <ArrowRight size={12}/></button></div></section>

          <section id="leaderboard" className="overflow-hidden rounded-2xl border border-[#e7ebe7] bg-white"><div className="flex items-center justify-between border-b border-[#edf0ed] px-4 py-4"><div><h2 className="text-[13px] font-bold">Arena leaderboard</h2><p className="mt-1 text-[10px] text-[#929c96]">This week · demo data</p></div><button onClick={() => setToast("Leaderboard resets every Monday.")} className="text-[10px] font-semibold text-[#47805c]">View all</button></div><div className="divide-y divide-[#f0f2f0] px-4">{rankings.map((player, index) => <div key={player.name} className={`flex items-center gap-2.5 py-3 ${player.you ? "-mx-1 rounded-lg bg-[#f2f7f3] px-1" : ""}`}><span className={`w-4 text-center text-[11px] font-bold ${index === 0 ? "text-[#c2943e]" : "text-[#a2aba5]"}`}>{index === 0 ? "♛" : `0${index + 1}`}</span><span className={`grid size-7 place-items-center rounded-full text-[10px] font-bold ${index === 0 ? "bg-[#faf1dc] text-[#b58a37]" : "bg-[#f0f3f0] text-[#77847a]"}`}>{player.avatar}</span><span className="flex-1 truncate text-[10px] font-semibold text-[#536057]">{player.name}{player.you && <span className="ml-1 rounded bg-[#e0ede4] px-1 py-0.5 text-[8px] text-[#43805b]">YOU</span>}</span><span className="text-[10px] font-bold tabular-nums text-[#45534a]">◈ {money(player.chips)}</span><span className={`w-5 text-right text-[9px] ${player.change.startsWith("+") ? "text-[#4a9665]" : "text-[#a4ada6]"}`}>{player.change}</span></div>)}</div><div className="mx-4 mb-4 mt-1 flex items-center gap-2 rounded-lg bg-[#f7f9f7] px-3 py-2.5"><Flame size={14} className="text-[#e59552]"/><p className="text-[9px] leading-4 text-[#78847d]">3 correct picks in a row: <b className="text-[#536057]">+250 chips</b></p><CircleHelp className="ml-auto text-[#a0aaa3]" size={13}/></div></section>

          <section className="relative overflow-hidden rounded-2xl bg-[#eaf3ec] p-4"><div className="absolute -right-4 -top-4 size-20 rounded-full border border-[#d7e7dc]"/><div className="relative flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-[#40835a]"><Gem size={16}/></span><div><p className="text-[11px] font-bold text-[#365c43]">Daily chip drop</p><p className="mt-1 text-[10px] leading-[17px] text-[#678170]">500 free chips every day.</p><button onClick={() => setToast("Daily chip drop: 500 chips.")} className="mt-2 text-[10px] font-bold text-[#43805b]">Claim chips <ArrowRight size={11} className="ml-1 inline"/></button></div></div></section>
        </aside>
      </div>
    </div>

    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#e7ebe7] bg-white/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl sm:hidden">{[{ label: "Live", icon: Radio, href: "#live" }, { label: "Bets", icon: WalletCards, href: "#markets" }, { label: "Leaderboard", icon: Trophy, href: "#leaderboard" }, { label: "Profile", icon: UserRound, href: "/login" }].map(({ label, icon: Icon, href }) => <a key={label} href={href} onClick={() => setActiveNav(label)} className={`flex flex-col items-center gap-1 py-1 no-underline ${activeNav === label ? "text-[#176b4a]" : "text-[#97a19b]"}`}><Icon size={18}/><span className="text-[9px] font-semibold">{label}</span></a>)}</nav>
    {toast && <div role="status" className="fixed bottom-[88px] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#18372c] px-4 py-3 text-[11px] font-semibold text-white shadow-xl sm:bottom-6"><Check size={15} className="text-[#a9d2b6]"/>{toast}<button aria-label="Dismiss" onClick={() => setToast("")} className="ml-1 text-white/60"><X size={13}/></button></div>}
  </main>;
}
