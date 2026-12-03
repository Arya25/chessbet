"use client";

import { useState } from "react";
import { ArrowLeft, Check, Chrome, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage("");
    const supabase = createClient();
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback?next=/` } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) { setMessage(result.error.message); return; }
    if (mode === "signup" && !result.data.session) setMessage("Check your email for a confirmation link, then come back to play.");
    else location.assign("/");
  };

  const google = async () => {
    setBusy(true);
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=/` } });
    if (error) { setMessage(error.message); setBusy(false); }
  };

  return <main className="grid min-h-screen bg-white lg:grid-cols-[1.02fr_.98fr]">
    <section className="relative hidden overflow-hidden bg-[#16392e] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16"><div className="absolute -right-36 top-[15%] size-[480px] rounded-full border border-white/[.07]"/><div className="absolute -right-16 top-[22%] size-[340px] rounded-full border border-white/[.07]"/><a href="/" className="relative flex items-center gap-2.5 text-white no-underline"><span className="grid size-9 place-items-center rounded-xl bg-white/10 text-[20px]">♞</span><span className="text-[17px] font-bold tracking-[-.55px]">chess<span className="text-[#a9ceb5]">bet</span></span></a><div className="relative max-w-lg"><span className="flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.1em] text-[#c4d9ca]"><Sparkles size={13}/> Tournament chess predictions</span><h1 className="mt-6 text-[42px] font-semibold leading-[1.12] tracking-[-1.5px] xl:text-[50px]">Pick a result.<br/><span className="text-[#a9ceb5]">Track your chips.</span></h1><p className="mt-5 max-w-sm text-[14px] leading-6 text-[#c2d2c8]">Sign in to save your picks and chip balance.</p></div><div className="relative flex items-center gap-2 text-[10px] text-[#a9c1b1]"><LockKeyhole size={13}/> Free play chips · No cash value.</div></section>
    <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:justify-center lg:px-16 xl:px-24"><a href="/" className="flex w-fit items-center gap-1.5 text-[11px] font-semibold text-[#7f8b83] no-underline hover:text-[#176b4a]"><ArrowLeft size={14}/> Back to the game</a><div className="mx-auto my-auto w-full max-w-[390px] py-12 lg:my-0"><div className="mb-8 lg:hidden"><a href="/" className="flex w-fit items-center gap-2.5 text-[#17201c] no-underline"><span className="grid size-9 place-items-center rounded-xl bg-[#176b4a] text-[20px] text-white">♞</span><span className="text-[17px] font-bold">chess<span className="text-[#176b4a]">bet</span></span></a></div><p className="text-[11px] font-bold uppercase tracking-[.12em] text-[#518161]">Chess Bet account</p><h2 className="mt-2 text-[29px] font-bold tracking-[-1px]">{mode === "signin" ? "Sign in" : "Create account"}</h2><p className="mt-2 text-[12px] text-[#839087]">{mode === "signin" ? "Save your picks and chip balance." : "New accounts start with 1,000 free chips."}</p>
      <button onClick={google} disabled={busy} className="mt-7 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#e4e9e4] bg-white text-[12px] font-semibold text-[#39473e] transition hover:bg-[#f8faf8] disabled:opacity-60"><Chrome size={16}/> Continue with Google</button><div className="my-5 flex items-center gap-3 text-[10px] text-[#a0a9a3]"><span className="h-px flex-1 bg-[#edf0ed]"/>or with email<span className="h-px flex-1 bg-[#edf0ed]"/></div>
      <form onSubmit={submit} className="space-y-4"><label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-[#536057]">Email address</span><span className="relative block"><Mail size={15} className="absolute left-3 top-3 text-[#9aa49d]"/><input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-10 w-full rounded-lg border border-[#e4e9e4] bg-white pl-9 pr-3 text-[12px] outline-none focus:border-[#6ba17c]"/></span></label><label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-[#536057]">Password</span><span className="relative block"><LockKeyhole size={15} className="absolute left-3 top-3 text-[#9aa49d]"/><input required minLength={6} type={visible ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className="h-10 w-full rounded-lg border border-[#e4e9e4] bg-white pl-9 pr-10 text-[12px] outline-none focus:border-[#6ba17c]"/><button type="button" aria-label="Show or hide password" onClick={() => setVisible(!visible)} className="absolute right-3 top-2.5 text-[#99a39c]">{visible ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>{message && <div role="status" className="rounded-lg bg-[#f1f7f2] px-3 py-2.5 text-[11px] leading-5 text-[#427252]">{message}</div>}<button disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#176b4a] text-[12px] font-bold text-white hover:bg-[#125a3e] disabled:opacity-60">{busy ? "One moment…" : <>{mode === "signin" ? "Sign in" : "Create account"}<Check size={15}/></>}</button></form><p className="mt-5 text-center text-[11px] text-[#849087]">{mode === "signin" ? "New to Chess Bet?" : "Already have an account?"}<button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }} className="ml-1 font-bold text-[#397c54]">{mode === "signin" ? "Create an account" : "Sign in"}</button></p><p className="mt-8 text-center text-[9px] leading-[17px] text-[#a0a9a3]">By continuing, you agree to play responsibly. Chess Bet uses free play chips with no cash value.</p></div></section>
  </main>;
}
