import config from '../../config.js';

/**
 * GeminiProvider — implements the AIProvider interface (SDS decision D6).
 */
export const GeminiProvider = {
  name: 'gemini',
  label: 'Google Gemini',

  async generate({ task, data, question, currency }) {
    const system =
      'You are FreelanceFin, a financial assistant for freelancers. ' +
      'Answer ONLY from the JSON data provided — never invent numbers. ' +
      'If the data does not contain the answer, say plainly that you do not have that information. ' +
      'Be concise, friendly, and write plain text (no markdown headers). ' +
      `Money amounts are integer cents; present them in ${currency || 'USD'} format.`;

    const user =
      task === 'chat'
        ? `Question: ${question}\n\nMy data:\n${JSON.stringify(data)}`
        : `Write a short monthly financial insight report (5-8 sentences) for this data:\n${JSON.stringify(data)}`;

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${config.ai.geminiModel}:generateContent` +
      `?key=${config.ai.geminiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${system}\n\n${user}` }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 200)}`);
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  },
};

export default GeminiProvider;
