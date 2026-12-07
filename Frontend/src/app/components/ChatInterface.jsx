import React, { useState, useRef, useEffect } from 'react';
import UserMessage from './UserMessage';
import ArenaResponse from './ArenaResponse';
import axios from "axios";

const SAMPLE_PROBLEMS = [
  "Write a Factorial function in JS",
  "Explain Binary Search with an example",
  "Reverse a string without built-in reverse()",
];

export default function ChatInterface({ user, token, onLogout }) {
  const storageKey = user?.email ? `arena_history_${user.email}` : 'arena_history';
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [inputValue, setInputValue] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [pendingProblem, setPendingProblem] = useState('');
  const [error, setError] = useState('');
  const endOfMessagesRef = useRef(null);

  const scrollToBottom = () => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSearching]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  const submitProblem = async (problemText) => {
    const trimmed = problemText.trim();
    if (!trimmed || isSearching) return;

    // Clear the search box immediately on send and open the searching popup
    setInputValue('');
    setError('');
    setPendingProblem(trimmed);
    setIsSearching(true);

    try {
      const response = await axios.post(
        "/invoke",
        { input: trimmed },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = response.data;
      const newMessage = {
        id: Date.now(),
        problem: trimmed,
        ...data.result,
      };

      setMessages((prev) => [...prev, newMessage]);
    } catch (err) {
      if (err.response?.status === 401) {
        onLogout();
        return;
      }
      setError(err.response?.data?.message || 'Something went wrong while contacting the AI models.');
    } finally {
      setIsSearching(false);
      setPendingProblem('');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await submitProblem(inputValue);
  };

  const handleClearChat = () => {
    setMessages([]);
    setError('');
    localStorage.removeItem(storageKey);
  };

  return (
    <div className="flex flex-col h-screen bg-zinc-50 dark:bg-zinc-950 font-sans">
      <header className="py-3.5 px-4 md:px-8 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
          <h1 className="text-lg md:text-xl font-medium tracking-tight text-zinc-900 dark:text-zinc-50">
            AI Chat Arena
          </h1>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {user?.name && (
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 text-xs md:text-sm text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center uppercase">
                {user.name.charAt(0)}
              </span>
              {user.name}
            </span>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              disabled={isSearching}
              className="px-3 py-1.5 rounded-full text-xs md:text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Clear Chat
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-full text-xs md:text-sm font-medium bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-800 transition-colors cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 md:px-8 py-8 w-full max-w-6xl mx-auto flex flex-col">
        {error && (
          <div className="mb-6 px-5 py-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-sm flex items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {messages.length === 0 && !isSearching ? (
          <div className="flex-1 flex items-center justify-center text-zinc-400">
            <div className="text-center max-w-xl">
              <h2 className="text-2xl font-light mb-2 text-zinc-700 dark:text-zinc-200">
                Welcome to the Arena{user?.name ? `, ${user.name}` : ''}
              </h2>
              <p className="mb-6 text-zinc-500 dark:text-zinc-400">
                Ask a problem below to see two AI solutions go head-to-head and get scored by the Judge.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SAMPLE_PROBLEMS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => submitProblem(sample)}
                    className="px-4 py-2 rounded-full text-xs md:text-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-sm cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div key={msg.id} className="mb-12 animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
                <UserMessage message={msg.problem} />
                <ArenaResponse
                  solution1={msg.solution_1}
                  solution2={msg.solution_2}
                  judge={msg.judge}
                />
              </div>
            ))}

            {isSearching && pendingProblem && (
              <div className="mb-12">
                <UserMessage message={pendingProblem} />

                {/* ChatGPT / Perplexity style inline searching indicator */}
                <div className="flex flex-col gap-6 my-8 px-4 w-full">
                  <div className="inline-flex items-center gap-3 self-start px-4 py-2.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                    <span className="w-4 h-4 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-blue-600 animate-spin"></span>
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Searching...
                    </span>
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">
                      Comparing AI models &amp; scoring
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {[
                      { label: 'Solution 1', dot: 'bg-emerald-500' },
                      { label: 'Solution 2', dot: 'bg-violet-500' },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 shadow-sm animate-pulse"
                      >
                        <div className="text-sm font-semibold tracking-wide uppercase text-zinc-400 mb-6 flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${item.dot}`}></span>
                          {item.label}
                        </div>
                        <div className="space-y-3">
                          <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-3/4"></div>
                          <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
                          <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-5/6"></div>
                          <div className="h-24 bg-zinc-100 dark:bg-zinc-950 rounded-xl mt-4"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={endOfMessagesRef} />
      </main>

      <div className="p-6 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSend} className="relative flex items-center">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a problem..."
              className="w-full bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-none rounded-full py-4 pl-6 pr-16 focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder-zinc-400 transition-shadow shadow-sm hover:shadow-md text-lg"
            />
            <button
              type="submit"
              className="absolute right-2 bg-blue-600 hover:bg-blue-700 text-white p-2.5 rounded-full transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              disabled={!inputValue.trim() || isSearching}
            >
              {isSearching ? (
                <span className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
                </svg>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
