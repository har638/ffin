import config from '../../config.js';

/**
 * OpenAIProvider — implements the AIProvider interface (SDS decision D6):
 *   generate({ task, data, question, currency }) -> Promise<string>
 */
export const OpenAIProvider = {
  name: 'openai',
  label: 'OpenAI',

  async generate({ task, data, question, currency }) {
    const system =
      'You are FreelanceFin, a financial assistant for freelancers. ' +
      'Answer ONLY from the JSON data provided — never invent numbers. ' +
      'If the data does not contain the answer, say plainly that you do not have that information. ' +
      'Be concise, friendly, and write plain text (no markdown headers, no bullet symbols). ' +
      `Money amounts are integer cents; present them in ${currency || 'USD'} format.`;

    const user =
      task === 'chat'
        ? `Question: ${question}\n\nMy data:\n${JSON.stringify(data)}`
        : `Write a short monthly financial insight report (5-8 sentences) for this data:\n${JSON.stringify(data)}`;

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.openaiKey}`,
      },
      body: JSON.stringify({
        model: config.ai.openaiModel,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.4,
        max_tokens: 600,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`OpenAI API error ${res.status}: ${body.slice(0, 200)}`);
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned an empty response.');
    return text;
  },
};

export default OpenAIProvider;
