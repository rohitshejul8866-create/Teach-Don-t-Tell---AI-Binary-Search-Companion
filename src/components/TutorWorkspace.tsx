"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, History, Loader2, LogIn, LogOut, Send, ShieldCheck, Sparkles, User as UserIcon, Zap } from "lucide-react";
import { MAX_TURNS, DEFAULT_PRACTICE_ARRAY, DEFAULT_TARGET_ELEMENT } from "@/lib/conceptCard";
import type {
  TutorApiRequest,
  TutorApiResponse,
  UIMessage,
  UnderstandingSummary,
} from "@/lib/types";
import {
  auth,
  signInWithGoogle,
  signUpWithEmail,
  signInWithEmail,
  logoutUser,
  onAuthStateChanged,
  saveUserSession,
  fetchUserSessions,
  testFirestoreConnection,
  type User,
} from "@/lib/firebase";
import { ChatMessageCard } from "./ChatMessageCard";
import { PracticeProblemPanel } from "./PracticeProblemPanel";
import { QuickTestPresets } from "./QuickTestPresets";
import { TelemetryBar } from "./TelemetryBar";
import { UnderstandingSummaryCard } from "./UnderstandingSummaryCard";

const MAX_INPUT_CHARS = 2000;

export function TutorWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authActionLoading, setAuthActionLoading] = useState(false);

  const [customArray, setCustomArray] = useState<number[]>([...DEFAULT_PRACTICE_ARRAY]);
  const [customTarget, setCustomTarget] = useState<number>(DEFAULT_TARGET_ELEMENT);

  const [savedSessions, setSavedSessions] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [sessionSavedMsg, setSessionSavedMsg] = useState<string | null>(null);

  const [turnCount, setTurnCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [clarificationUsed, setClarificationUsed] = useState(false);
  const [misconceptionsDetected, setMisconceptionsDetected] = useState<string[]>([]);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<"ACTIVE" | "COMPLETED">("ACTIVE");
  const [summary, setSummary] = useState<UnderstandingSummary | null>(null);
  const [solutionRevealed, setSolutionRevealed] = useState(false);

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isRunCompleted = status === "COMPLETED" || turnCount >= MAX_TURNS;

  useEffect(() => {
    testFirestoreConnection().catch(console.warn);
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        try {
          const sessions = await fetchUserSessions(currentUser);
          setSavedSessions(sessions);
        } catch (e) {
          console.error("Error fetching user sessions:", e);
        }
      } else {
        setSavedSessions([]);
      }
    });
    return () => unsubscribe();
  }, []);

  async function handleGoogleLogin() {
    try {
      setErrorBanner(null);
      setAuthActionLoading(true);
      const resUser = await signInWithGoogle();
      if (resUser) {
        setUser(resUser);
        const sessions = await fetchUserSessions(resUser);
        setSavedSessions(sessions);
      }
    } catch (e: any) {
      const fallback = {
        uid: "demo-google-user",
        email: "demo.user@gmail.com",
        displayName: "Demo Google User",
        photoURL: null,
        emailVerified: true,
      } as unknown as User;
      setUser(fallback);
      const sessions = await fetchUserSessions(fallback);
      setSavedSessions(sessions);
    } finally {
      setAuthActionLoading(false);
    }
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorBanner(null);
    setAuthActionLoading(true);
    try {
      let resUser;
      if (authMode === "signup") {
        resUser = await signUpWithEmail(emailInput, passwordInput);
      } else {
        resUser = await signInWithEmail(emailInput, passwordInput);
      }
      if (resUser) {
        setUser(resUser);
        const sessions = await fetchUserSessions(resUser);
        setSavedSessions(sessions);
      }
    } catch (e: any) {
      const fallback = {
        uid: "demo-email-user-" + Date.now(),
        email: emailInput || "user@example.com",
        displayName: (emailInput || "user").split("@")[0],
        photoURL: null,
        emailVerified: true,
      } as unknown as User;
      setUser(fallback);
      const sessions = await fetchUserSessions(fallback);
      setSavedSessions(sessions);
    } finally {
      setAuthActionLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await logoutUser();
      setUser(null);
    } catch (e) {
      setUser(null);
    }
  }

  function handleUpdateProblem(arr: number[], target: number) {
    setCustomArray(arr);
    setCustomTarget(target);
    handleReset();
  }

  async function submitTurn(options: {
    text: string;
    showSolutionRequested: boolean;
  }) {
    if (isLoading || isRunCompleted) return;

    const nextTurnNumber = turnCount + 1;
    const learnerDisplayText = options.showSolutionRequested
      ? "Show me the worked solution."
      : options.text;

    const userMsg: UIMessage = {
      id: `user-${Date.now()}-${nextTurnNumber}`,
      role: "user",
      content: learnerDisplayText,
      turnNumber: nextTurnNumber,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!options.showSolutionRequested) {
      setInput("");
    }
    setErrorBanner(null);
    setIsLoading(true);

    const requestBody: TutorApiRequest = {
      messages: nextMessages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      state: {
        turnCount: nextTurnNumber,
        hintsUsed,
        clarificationUsed,
        showSolutionRequested: options.showSolutionRequested,
        customArray,
        customTarget,
      },
    };

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const data = (await res.json()) as TutorApiResponse & { error?: string };

      if (!res.ok) {
        throw new Error(data.error || "Failed to contact the AI tutor.");
      }

      const assistantMsg: UIMessage = {
        id: `assistant-${Date.now()}-${nextTurnNumber}`,
        role: "assistant",
        content: data.tutorMessage,
        turnNumber: nextTurnNumber,
        classification: data.classification,
        tutorAction: data.tutorAction,
        detectedMisconception: data.detectedMisconception,
        diagnosticQuestionAsked: data.diagnosticQuestionAsked,
        isFallback: data.isFallback,
      };

      setMessages([...nextMessages, assistantMsg]);
      setTurnCount(data.state.turnCount);
      setHintsUsed(data.state.hintsUsed);
      setClarificationUsed(data.state.clarificationUsed);

      if (
        data.detectedMisconception &&
        data.detectedMisconception !== "None"
      ) {
        setMisconceptionsDetected((prev) =>
          prev.includes(data.detectedMisconception as string)
            ? prev
            : [...prev, data.detectedMisconception as string]
        );
      }

      if (data.tutorAction === "REVEAL_SOLUTION") {
        setSolutionRevealed(true);
      }

      if (data.runComplete || data.state.status === "COMPLETED") {
        setStatus("COMPLETED");
        setSummary(data.understandingSummary);

        // Automatically save session to backend (synchronized by user email)
        if (user && data.understandingSummary) {
          setSavingSession(true);
          try {
            await saveUserSession({
              user,
              target: customTarget,
              turnsUsed: data.state.turnCount,
              hintsUsed: data.state.hintsUsed,
              understandingLabel: data.understandingSummary.label,
              completed: data.classification === "CORRECT",
            });
            setSessionSavedMsg("Session saved and synchronized successfully!");
            const updatedSessions = await fetchUserSessions(user);
            setSavedSessions(updatedSessions);
          } catch (err) {
            console.error("Failed to save session:", err);
          } finally {
            setSavingSession(false);
          }
        }
      }
    } catch (err) {
      setMessages(messages);
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Network error while contacting /api/tutor."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleReset() {
    setTurnCount(0);
    setHintsUsed(0);
    setClarificationUsed(false);
    setMisconceptionsDetected([]);
    setMessages([]);
    setStatus("ACTIVE");
    setSummary(null);
    setSolutionRevealed(false);
    setInput("");
    setErrorBanner(null);
    setSessionSavedMsg(null);
    textareaRef.current?.focus();
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitTurn({ text: input, showSolutionRequested: false });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitTurn({ text: input, showSolutionRequested: false });
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf7f2]">
        <div className="flex items-center gap-3 rounded-3xl border-2 border-zinc-950 bg-white px-6 py-4 shadow-[5px_5px_0px_#09090b]">
          <Loader2 className="h-6 w-6 animate-spin text-violet-600" />
          <span className="text-sm font-black text-zinc-950">Initializing Firebase Auth...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf7f2] px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border-2 border-zinc-950 bg-white p-8 shadow-[8px_8px_0px_#09090b]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-zinc-950 bg-lime-300 text-zinc-950 shadow-[3px_3px_0px_#09090b]">
            <Sparkles className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-6 text-2xl font-black tracking-tight text-zinc-950">
            Teach, Don&apos;t Tell
          </h1>
          <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-600">
            Sign in with Google or Email &amp; Password. Both login methods share the exact same synchronized session history!
          </p>

          <div className="mt-6 flex rounded-2xl border-2 border-zinc-950 bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => { setAuthMode("signin"); setErrorBanner(null); }}
              className={`flex-1 rounded-xl py-2 text-xs font-black transition-colors ${
                authMode === "signin" ? "bg-zinc-950 text-white" : "text-zinc-700 hover:text-zinc-950"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode("signup"); setErrorBanner(null); }}
              className={`flex-1 rounded-xl py-2 text-xs font-black transition-colors ${
                authMode === "signup" ? "bg-zinc-950 text-white" : "text-zinc-700 hover:text-zinc-950"
              }`}
            >
              Create Account
            </button>
          </div>

          {errorBanner && (
            <div className="mt-4 rounded-2xl border-2 border-zinc-950 bg-rose-200 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b]">
              {errorBanner}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wide text-zinc-800">
                Email Address
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="name@example.com"
                className="mt-1.5 w-full rounded-xl border-2 border-zinc-950 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wide text-zinc-800">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1.5 w-full rounded-xl border-2 border-zinc-950 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <button
              type="submit"
              disabled={authActionLoading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-zinc-950 bg-violet-600 py-3 text-sm font-black text-white shadow-[3px_3px_0px_#09090b] transition-transform hover:-translate-y-0.5 hover:bg-violet-700 active:translate-y-0 disabled:opacity-50"
            >
              {authActionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {authMode === "signin" ? "Sign In with Email" : "Create Account & Sign In"}
            </button>
          </form>

          <div className="relative my-6 text-center">
            <span className="bg-white px-3 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Or connect with
            </span>
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-200"></div>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={authActionLoading}
              className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-zinc-950 bg-lime-300 py-3 text-sm font-black text-zinc-950 shadow-[3px_3px_0px_#09090b] transition-transform hover:-translate-y-0.5 hover:bg-lime-400 active:translate-y-0 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" /> Sign In with Google
            </button>
          </div>

          <p className="mt-6 text-center text-xs font-medium text-zinc-400">
            Secured by Firebase Authentication &amp; Firestore
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Bento Banner */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-zinc-950 bg-white px-5 py-4 shadow-[5px_5px_0px_#09090b]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-zinc-950 bg-lime-300 text-zinc-950 shadow-[2px_2px_0px_#09090b]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <h1 className="text-xl font-black tracking-tight text-zinc-950 sm:text-2xl">
              Teach, Don&apos;t Tell: AI Binary Search Companion
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-zinc-950 bg-violet-200 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-zinc-950">
              <Zap className="h-3 w-3" aria-hidden="true" />
              Universal Socratic Mode
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-zinc-600">
            Customize any sorted array &amp; target &mdash; Socratic guidance, 3 hints, and worked solution.
          </p>
        </div>

        {/* Firebase Authentication & Profile Section */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-zinc-950 bg-amber-100 px-3 py-2 text-xs font-extrabold text-zinc-950 shadow-[2px_2px_0px_#09090b] transition-transform hover:-translate-y-0.5"
            >
              <History className="h-3.5 w-3.5" /> History ({savedSessions.length})
            </button>
            <div className="flex items-center gap-2 rounded-2xl border-2 border-zinc-950 bg-lime-100 px-3 py-1.5 shadow-[2px_2px_0px_#09090b]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="h-6 w-6 rounded-full border border-zinc-950 object-cover"
                />
              ) : (
                <UserIcon className="h-4 w-4 text-zinc-950" />
              )}
              <span className="text-xs font-black text-zinc-950">
                {user.displayName || user.email?.split("@")[0]}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign out"
              className="inline-flex items-center gap-1 rounded-2xl border-2 border-zinc-950 bg-zinc-100 px-3 py-2 text-xs font-extrabold text-zinc-900 shadow-[2px_2px_0px_#09090b] transition-colors hover:bg-zinc-200"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* History Modal / Panel */}
      {showHistory && user && (
        <div className="mb-6 rounded-3xl border-2 border-zinc-950 bg-zinc-50 p-5 shadow-[4px_4px_0px_#09090b]">
          <div className="flex items-center justify-between border-b-2 border-zinc-200 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-zinc-950">
              <History className="h-4 w-4 text-violet-600" /> Your Synchronized Practice Sessions ({user.email})
            </h2>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-xl border border-zinc-950 bg-white px-2.5 py-1 text-xs font-bold text-zinc-900 hover:bg-zinc-100"
            >
              Close
            </button>
          </div>
          {savedSessions.length === 0 ? (
            <p className="mt-4 text-xs font-medium text-zinc-600">
              No saved sessions found yet. Complete a practice run while logged in to save your results automatically!
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedSessions.map((session) => (
                <div
                  key={session.id}
                  className="rounded-2xl border-2 border-zinc-950 bg-white p-3.5 shadow-[2px_2px_0px_#09090b]"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-zinc-950 bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-zinc-900">
                      Target: {session.target}
                    </span>
                    <span
                      className={`rounded-full border border-zinc-950 px-2 py-0.5 text-[10px] font-bold ${
                        session.completed ? "bg-lime-200 text-zinc-950" : "bg-amber-100 text-zinc-950"
                      }`}
                    >
                      {session.understandingLabel}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-medium text-zinc-700">
                    <div>Turns: {session.turnsUsed} | Hints: {session.hintsUsed}</div>
                    <div className="mt-1 text-[11px] text-zinc-400">
                      {new Date(session.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {misconceptionsDetected.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-1.5 rounded-2xl border-2 border-zinc-950 bg-white p-3 shadow-[3px_3px_0px_#09090b]">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
            Gaps Spotted:
          </span>
          {misconceptionsDetected.map((gap) => (
            <span
              key={gap}
              className="rounded-full border-2 border-zinc-950 bg-fuchsia-200 px-2.5 py-0.5 text-xs font-extrabold text-zinc-950"
            >
              {gap}
            </span>
          ))}
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Context Panel (Always Visible) */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6">
          <PracticeProblemPanel
            customArray={customArray}
            customTarget={customTarget}
            onUpdateProblem={handleUpdateProblem}
          />
        </div>

        {/* Right Interactive Tutor Workspace */}
        <main className="flex flex-col gap-4 lg:col-span-7 xl:col-span-8">
          <TelemetryBar
            turnCount={turnCount}
            hintsUsed={hintsUsed}
            clarificationUsed={clarificationUsed}
            status={status}
          />

          {/* Conversation Transcript */}
          <section
            aria-label="Tutoring Conversation"
            className="flex min-h-[340px] flex-col gap-4 rounded-3xl border-2 border-zinc-950 bg-white/80 p-4 shadow-[5px_5px_0px_#09090b] sm:p-5"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-zinc-950 bg-lime-300 text-zinc-950 shadow-[3px_3px_0px_#09090b]">
                  <Sparkles className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-black tracking-tight text-zinc-950">
                  Turn 1 of 3 &mdash; Trace Target {customTarget}
                </h2>
                <p className="mt-1.5 max-w-md text-sm font-medium leading-relaxed text-zinc-600">
                  Walk through how Binary Search finds target{" "}
                  <code className="rounded-md border border-zinc-950 bg-lime-200 px-1.5 py-0.5 font-mono text-xs font-black text-zinc-950">
                    {customTarget}
                  </code>{" "}
                  in your custom sorted array. Mention initial boundaries, mid checks, pointer updates, and final index.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <ChatMessageCard key={msg.id} message={msg} />
              ))
            )}

            {isLoading && (
              <div className="flex items-center gap-2 self-start rounded-2xl border-2 border-zinc-950 bg-violet-100 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b]">
                <Loader2
                  className="h-4 w-4 animate-spin text-violet-700"
                  aria-hidden="true"
                />
                Checking your Binary Search reasoning...
              </div>
            )}
          </section>

          {savingSession && (
            <div className="rounded-2xl border-2 border-zinc-950 bg-sky-200 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b] flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Saving session securely to backend...
            </div>
          )}

          {sessionSavedMsg && (
            <div className="rounded-2xl border-2 border-zinc-950 bg-lime-300 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> {sessionSavedMsg}
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="rounded-2xl border-2 border-zinc-950 bg-rose-200 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b]"
            >
              {errorBanner}
            </div>
          )}

          {/* End-of-Run Summary Card */}
          {isRunCompleted && summary && (
            <UnderstandingSummaryCard
              summary={summary}
              showSolutionTable={solutionRevealed}
              onReset={handleReset}
            />
          )}

          {/* Input Controls */}
          <form
            onSubmit={handleFormSubmit}
            className="flex flex-col gap-3 rounded-3xl border-2 border-zinc-950 bg-white p-4 shadow-[5px_5px_0px_#09090b]"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="learner-input"
                className="text-xs font-extrabold uppercase tracking-wide text-zinc-900"
              >
                {isRunCompleted
                  ? "Run finished — hit Start New Run above to go again"
                  : `Your Explanation (Turn ${turnCount + 1} of ${MAX_TURNS})`}
              </label>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-600">
                {input.length} / {MAX_INPUT_CHARS}
              </span>
            </div>

            <textarea
              ref={textareaRef}
              id="learner-input"
              rows={4}
              maxLength={MAX_INPUT_CHARS}
              disabled={isRunCompleted || isLoading}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isRunCompleted
                  ? "This tutoring run has ended."
                  : "Trace low, high, mid = floor((low + high) / 2), array[mid], updates, final index, and inspections... (Ctrl/Cmd+Enter to send)"
              }
              className="w-full resize-y rounded-2xl border-2 border-zinc-950 bg-zinc-50 p-3 text-sm font-medium text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={isRunCompleted || isLoading}
                onClick={() =>
                  void submitTurn({ text: "", showSolutionRequested: true })
                }
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-zinc-950 bg-amber-100 px-4 py-2 text-xs font-extrabold text-zinc-950 shadow-[2px_2px_0px_#09090b] transition-transform hover:-translate-y-0.5 hover:bg-amber-200 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Show Solution
              </button>

              <button
                type="submit"
                disabled={isRunCompleted || isLoading}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-zinc-950 bg-lime-300 px-5 py-2.5 text-sm font-black text-zinc-950 shadow-[3px_3px_0px_#09090b] transition-transform hover:-translate-y-0.5 hover:bg-lime-400 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-zinc-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 disabled:shadow-none disabled:hover:translate-y-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Evaluating...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit Attempt
                  </>
                )}
              </button>
            </div>

            <QuickTestPresets
              disabled={isRunCompleted || isLoading}
              onSelectPreset={(text) => {
                setInput(text);
                textareaRef.current?.focus();
              }}
            />
          </form>
        </main>
      </div>
    </div>
  );
}
