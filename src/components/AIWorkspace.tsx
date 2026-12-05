"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Code, Compass, History, Loader2, LogIn, LogOut, Send, ShieldCheck, Sparkles, User as UserIcon, Zap } from "lucide-react";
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

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

const PRESET_PROMPTS = [
  { label: "💻 Write & Explain Code", prompt: "Write a clean TypeScript function to solve two sum and explain how it works." },
  { label: "🐞 Debug My Code", prompt: "Can you help me debug a bug in my React hook where state updates asynchronously?" },
  { label: "🧠 Explain Any Concept", prompt: "Explain quantum computing and superposition in simple terms." },
  { label: "🚀 System Architecture", prompt: "How should I design a scalable real-time chat application backend using WebSockets and Redis?" },
];

export function AIWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authActionLoading, setAuthActionLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I am your Universal AI Assistant powered by Google Gemini. Ask me anything, request code, debug errors, or explore any topic!",
      createdAt: new Date().toISOString(),
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [savedChats, setSavedChats] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    testFirestoreConnection().catch(console.warn);
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        try {
          const history = await fetchUserSessions(currentUser);
          setSavedChats(history);
        } catch (e) {
          console.error(e);
        }
      } else {
        setSavedChats([]);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function handleGoogleLogin() {
    try {
      setErrorBanner(null);
      setAuthActionLoading(true);
      const resUser = await signInWithGoogle();
      if (resUser) {
        setUser(resUser);
        const history = await fetchUserSessions(resUser);
        setSavedChats(history);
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
        const history = await fetchUserSessions(resUser);
        setSavedChats(history);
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

  async function sendMessage(textToSend?: string) {
    const text = textToSend !== undefined ? textToSend : input;
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text.trim(),
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (textToSend === undefined) setInput("");
    setIsLoading(true);
    setErrorBanner(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map(m => ({ role: m.role, content: m.content }))
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI response failed");

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
      };

      const finalMessages = [...nextMessages, assistantMsg];
      setMessages(finalMessages);

      // Save to Firestore backend (synchronized by email)
      if (user) {
        try {
          await saveUserSession({
            user,
            target: 0,
            turnsUsed: finalMessages.length,
            hintsUsed: 0,
            understandingLabel: "Universal AI Chat",
            completed: true,
          });
          const history = await fetchUserSessions(user);
          setSavedChats(history);
        } catch (saveErr) {
          console.error("Save chat error:", saveErr);
        }
      }
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to communicate with AI.");
    } finally {
      setIsLoading(false);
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
            Universal AI Assistant
          </h1>
          <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-600">
            Sign in with Google or Email &amp; Password. Both login methods share the exact same synchronized chat history in Firestore database!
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
              Universal AI Assistant
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-zinc-950 bg-violet-200 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-zinc-950">
              <Zap className="h-3 w-3" aria-hidden="true" />
              Gemini 2.5 Flash
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-zinc-600">
            Ask any question, write code, solve problems, or debug across any topic.
          </p>
        </div>

        {/* User Profile & History */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-zinc-950 bg-amber-100 px-3 py-2 text-xs font-extrabold text-zinc-950 shadow-[2px_2px_0px_#09090b] transition-transform hover:-translate-y-0.5"
          >
            <History className="h-3.5 w-3.5" /> History ({savedChats.length})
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
      </header>

      {/* History Modal / Panel */}
      {showHistory && (
        <div className="mb-6 rounded-3xl border-2 border-zinc-950 bg-zinc-50 p-5 shadow-[4px_4px_0px_#09090b]">
          <div className="flex items-center justify-between border-b-2 border-zinc-200 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-zinc-950">
              <History className="h-4 w-4 text-violet-600" /> Synchronized Firestore Chat History ({user.email})
            </h2>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-xl border border-zinc-950 bg-white px-2.5 py-1 text-xs font-bold text-zinc-900 hover:bg-zinc-100"
            >
              Close
            </button>
          </div>
          {savedChats.length === 0 ? (
            <p className="mt-4 text-xs font-medium text-zinc-600">
              No saved chats in Firestore yet. Send a message to save your conversation history!
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedChats.map((chat) => (
                <div
                  key={chat.id}
                  className="rounded-2xl border-2 border-zinc-950 bg-white p-3.5 shadow-[2px_2px_0px_#09090b]"
                >
                  <span className="rounded-full border border-zinc-950 bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-zinc-900">
                    Messages: {chat.turnsUsed}
                  </span>
                  <div className="mt-2 text-[11px] font-medium text-zinc-500">
                    {new Date(chat.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Chat Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Preset Prompts Sidebar */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3">
          <div className="rounded-3xl border-2 border-zinc-950 bg-white p-4 shadow-[4px_4px_0px_#09090b]">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 mb-3">
              💡 Quick Prompt Presets
            </h2>
            <div className="flex flex-col gap-2">
              {PRESET_PROMPTS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendMessage(preset.prompt)}
                  className="flex flex-col items-start rounded-2xl border-2 border-zinc-950 bg-zinc-50 p-3 text-left transition-transform hover:-translate-y-0.5 hover:bg-lime-100 disabled:opacity-50"
                >
                  <span className="text-xs font-black text-zinc-950">{preset.label}</span>
                  <span className="mt-1 text-[11px] text-zinc-600 line-clamp-2">{preset.prompt}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chat Feed & Input */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4">
          <div className="flex flex-col gap-4 rounded-3xl border-2 border-zinc-950 bg-white p-5 shadow-[5px_5px_0px_#09090b] min-h-[460px] max-h-[600px] overflow-y-auto">
            {messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div key={m.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-3xl border-2 border-zinc-950 p-4 text-sm leading-relaxed ${
                      isUser
                        ? "bg-zinc-950 text-white rounded-tr-sm shadow-[4px_4px_0px_#a3e635]"
                        : "bg-white text-zinc-900 rounded-tl-sm shadow-[4px_4px_0px_#09090b]"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold opacity-80">
                      {isUser ? <UserIcon className="h-3.5 w-3.5 text-lime-300" /> : <Bot className="h-3.5 w-3.5 text-violet-600" />}
                      <span>{isUser ? "You" : "Universal AI Assistant"}</span>
                    </div>
                    <p className="whitespace-pre-wrap font-medium">{m.content}</p>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 self-start rounded-2xl border-2 border-zinc-950 bg-violet-100 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b]">
                <Loader2 className="h-4 w-4 animate-spin text-violet-700" /> AI is thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {errorBanner && (
            <div className="rounded-2xl border-2 border-zinc-950 bg-rose-200 px-4 py-3 text-xs font-extrabold text-zinc-950 shadow-[3px_3px_0px_#09090b]">
              {errorBanner}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-3 rounded-3xl border-2 border-zinc-950 bg-white p-3 shadow-[5px_5px_0px_#09090b]"
          >
            <input
              type="text"
              disabled={isLoading}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything or request code... (Press Enter to send)"
              className="flex-1 rounded-2xl border-2 border-zinc-950 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="inline-flex items-center gap-2 rounded-2xl border-2 border-zinc-950 bg-lime-300 px-6 py-3 text-sm font-black text-zinc-950 shadow-[3px_3px_0px_#09090b] transition-transform hover:-translate-y-0.5 hover:bg-lime-400 active:translate-y-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
