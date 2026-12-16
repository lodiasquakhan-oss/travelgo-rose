import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { askAiAssistant } from '../lib/api.ts';
import type { CurrencyCode } from '../types/travel.ts';
import type { AppView } from './Header.tsx';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface RoseAiAssistantProps {
  currentView: AppView;
  currency: CurrencyCode;
}

const STARTER_QUESTIONS = [
  'Plan a low-budget trip & best time to visit Jaipur',
  'When is the cheapest time to travel by bus or train?',
  'How can I see famous places and daily budget on the map?',
  'How do I switch prices to INR or find Admin links?',
];

export const RoseAiAssistant: React.FC<RoseAiAssistantProps> = ({
  currentView,
  currency,
}) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am Rose, your TravelGo AI concierge. Ask me for low-budget travel plans, the best months & hours to visit any place, famous attractions, bus/rail/hotel bookings, outfits, or Admin tools.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const { reply } = await askAiAssistant({
        message: trimmed,
        history: historySnapshot,
        context: { view: currentView, currency },
      });
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: reply },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Rose right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Conversation cleared. Ask Rose anything about TravelGo Rose, low-budget trips, buses, famous places, best travel times, outfits, or admin links.',
      },
    ]);
    setError('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ask Rose</span>
        </button>
      ) : (
        <div
          className="w-[calc(100vw-2.5rem)] sm:w-[400px] h-[520px] max-h-[80vh] bg-white border border-[#F5C6DB] rounded-2xl shadow-xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="Rose AI Website Guide"
        >
          {/* Header */}
          <div className="bg-[#FCE7F1] border-b border-[#F5C6DB] px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#DB2777] text-white flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#3D0824]">
                  Rose
                </p>
                <p className="text-[11px] text-[#7A3B5B]">
                  TravelGo AI Guide &amp; Trip Concierge
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 rounded-lg text-[#7A3B5B] hover:text-[#3D0824] hover:bg-white/70 cursor-pointer"
                aria-label="Reset conversation"
                title="Reset conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#7A3B5B] hover:text-[#3D0824] hover:bg-white/70 cursor-pointer"
                aria-label="Close AI guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFF7FA]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#DB2777] text-white'
                      : 'bg-white border border-[#F5C6DB] text-[#3D0824]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[#9D174D]">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-white border border-[#F5C6DB] hover:border-[#DB2777] text-[#3D0824] cursor-pointer transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#F5C6DB] rounded-xl px-3.5 py-2 text-xs text-[#7A3B5B]">
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-2.5 text-xs text-[#831843]">
                {error}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-[#F5C6DB] bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Rose anything about the website or your trip..."
              className="flex-1 h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-10 px-3.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
