import {
  normalizeBaseUrl,
  type AiConnectionConfig,
} from '@/lib/ai-providers';

export function resolveApiKey(connection: AiConnectionConfig): string {
  const userKey = connection.apiKey?.trim();
  if (userKey) return userKey;

  if (connection.provider === 'gemini') {
    return (
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_API_KEY?.trim() ||
      process.env.GOOGLE_GENAI_API_KEY?.trim() ||
      ''
    );
  }

  return '';
}

function isLocalhostUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '0.0.0.0'
    );
  } catch {
    return false;
  }
}

export async function callAiProvider(params: {
  connection: AiConnectionConfig;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const { connection, systemPrompt, userPrompt, temperature = 0.2, maxTokens = 900 } = params;
  const baseUrl = normalizeBaseUrl(connection.baseUrl, connection.provider);
  const apiKey = resolveApiKey(connection);

  const allowNoKey = connection.provider === 'openai-compatible' && isLocalhostUrl(baseUrl);
  if (!apiKey && !allowNoKey) {
    if (connection.provider === 'gemini') {
      throw new Error(
        'Aucune clé API Gemini trouvée. Saisissez votre clé dans « Connexion IA » ou configurez GEMINI_API_KEY sur le serveur.'
      );
    }
    throw new Error(
      'Aucune clé API fournie. Veuillez saisir votre clé dans le panneau « Connexion IA ».'
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    if (connection.provider === 'gemini') {
      const endpoint = `${baseUrl}/models/${encodeURIComponent(connection.model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(
          `Erreur Gemini (${response.status})${errBody ? ` : ${errBody.slice(0, 220)}` : ''}`
        );
      }

      const data = await response.json();
      const text: string | undefined =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part?.text ?? '')
          .join('');
      if (!text) {
        throw new Error('Réponse vide reçue de Google Gemini.');
      }
      return text;
    }

    // OpenRouter & OpenAI-compatible Chat Completions API
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    if (connection.provider === 'openrouter') {
      headers['X-Title'] = 'HSN-Financial-Vision';
    }

    const endpoint = `${baseUrl}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: connection.model,
        temperature,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(
        `Erreur API (${response.status})${errBody ? ` : ${errBody.slice(0, 220)}` : ''}`
      );
    }

    const data = await response.json();
    const content: string | undefined = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Réponse vide reçue du fournisseur d'IA.");
    }
    return content;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error("La requête IA a expiré (délai de 30 secondes dépassé).");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
