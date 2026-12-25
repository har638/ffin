import config from '../../config.js';
import LocalProvider from './localProvider.js';
import OpenAIProvider from './openaiProvider.js';
import GeminiProvider from './geminiProvider.js';

/**
 * AIProvider selection (SDS decision D6: the provider is hidden behind an
 * interface so it can be changed without touching business logic).
 *
 *   AI_PROVIDER=local|openai|gemini  — explicit choice
 *   AI_PROVIDER=auto (default)       — OpenAI if key, Gemini if key, else local
 */
export function getProvider() {
  const choice = config.ai.provider;

  if (choice === 'openai') {
    if (!config.ai.openaiKey) throw new Error('AI_PROVIDER=openai but OPENAI_API_KEY is not set.');
    return OpenAIProvider;
  }
  if (choice === 'gemini') {
    if (!config.ai.geminiKey) throw new Error('AI_PROVIDER=gemini but GEMINI_API_KEY is not set.');
    return GeminiProvider;
  }
  if (choice === 'local') return LocalProvider;

  // auto
  if (config.ai.openaiKey) return OpenAIProvider;
  if (config.ai.geminiKey) return GeminiProvider;
  return LocalProvider;
}

export { LocalProvider, OpenAIProvider, GeminiProvider };
