import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { monthLabel, monthStr, monthOptions } from '../format.js';
import {
  Button, Card, Icons, LoadingBlock, Spinner,
} from '../ui.jsx';

const SUGGESTIONS = [
  'How much do I have pending?',
  'What were my expenses this month?',
  'Who is my top client?',
  'What is my net profit?',
];

export default function Insights() {
  const { user } = useAuth();
  const [month, setMonth] = useState(monthStr());
  const [insight, setInsight] = useState(null);
  const [insightLoading, setInsightLoading] = useState(true);
  const [insightError, setInsightError] = useState('');

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I answer questions using only your own FreelanceFin records — try one of the suggestions below or type your own question.',
    },
  ]);
  const [question, setQuestion] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const chatEndRef = useRef(null);

  const loadInsight = async (refresh = false) => {
    setInsightLoading(true);
    setInsightError('');
    try {
      const res = await api.get('/ai/insights', {
        params: { month, ...(refresh ? { refresh: '1' } : {}) },
      });
      setInsight(res.data);
    } catch (err) {
      setInsight(null);
      setInsightError(errMsg(err, 'The AI service is unavailable right now.'));
    } finally {
      setInsightLoading(false);
    }
  };

  useEffect(() => {
    loadInsight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatBusy]);

  const ask = async (text) => {
    const q = (text ?? question).trim();
    if (!q || chatBusy) return;
    setQuestion('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setChatBusy(true);
    try {
      const res = await api.post('/ai/chat', { question: q });
      setMessages((m) => [...m, { role: 'assistant', text: res.data.answer }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: errMsg(err, 'Sorry, I could not answer that right now.') },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Monthly report and Q&amp;A over <strong>your own data only</strong> — nothing else ever
          leaves your account.
        </p>
        <div className="flex items-center gap-2">
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          >
            {monthOptions(12).map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={() => loadInsight(true)} loading={insightLoading}>
            {insight ? 'Regenerate' : 'Generate'}
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Monthly insights */}
        <div className="xl:col-span-3">
          <Card
            title={`Monthly AI report — ${monthLabel(month)}`}
            action={
              insight?.providerLabel && (
                <span className="text-xs font-medium text-slate-400">
                  via {insight.providerLabel}
                </span>
              )
            }
          >
            {insightLoading ? (
              <LoadingBlock label="Analyzing your month…" />
            ) : insightError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-4">
                <p className="text-sm font-medium text-rose-700">{insightError}</p>
                <Button variant="secondary" className="mt-3" onClick={() => loadInsight(true)}>
                  Try again
                </Button>
              </div>
            ) : insight ? (
              <div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {insight.summary}
                </p>
                <p className="mt-4 text-xs text-slate-400">
                  {insight.cached
                    ? 'Saved report — hit Regenerate for a fresh analysis.'
                    : 'Generated just now from your recorded income, expenses, clients and invoices.'}
                </p>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-slate-400">
                Press Generate to create your report.
              </p>
            )}
          </Card>

          <Card title="What the report is based on" className="mt-4">
            <ul className="grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Income &amp; expense totals
                for the month
              </li>
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Per-client earnings
              </li>
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Expense categories
              </li>
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Unpaid invoices
              </li>
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Active projects
              </li>
              <li className="flex items-center gap-2">
                <Icons.check className="h-3.5 w-3.5 text-emerald-500" /> Comparison with last month
              </li>
            </ul>
          </Card>
        </div>

        {/* Chatbot */}
        <div className="flex xl:col-span-2">
          <Card title="Ask about your data" className="flex w-full flex-col">
            <div
              className="ffin-scroll flex max-h-[480px] min-h-[320px] flex-1 flex-col gap-3 overflow-y-auto rounded-lg bg-slate-50 p-3"
              role="log"
              aria-live="polite"
            >
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'self-end bg-indigo-600 text-white'
                      : 'self-start border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {chatBusy && (
                <div className="self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                  <Spinner className="h-4 w-4" />
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  disabled={chatBusy}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask();
              }}
              className="mt-3 flex gap-2"
            >
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. How much did I earn from Ahsan?"
                aria-label="Ask a question"
                maxLength={500}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <Button type="submit" loading={chatBusy} disabled={!question.trim()} aria-label="Send">
                <Icons.send className="h-4 w-4" />
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
