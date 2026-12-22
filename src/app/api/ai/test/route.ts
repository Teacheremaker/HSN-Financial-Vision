import { NextResponse } from 'next/server';
import { AiConnectionSchema } from '@/lib/ai-providers';
import { callAiProvider } from '@/lib/ai-server';

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = await request.json();
    const parsed = AiConnectionSchema.safeParse(body?.connection ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Configuration IA invalide.',
        },
        { status: 400 }
      );
    }

    await callAiProvider({
      connection: parsed.data,
      systemPrompt: 'Réponds uniquement par le mot OK.',
      userPrompt: 'Test de connexion.',
      temperature: 0,
      maxTokens: 16,
    });

    return NextResponse.json({
      ok: true,
      model: parsed.data.model,
      provider: parsed.data.provider,
      latencyMs: Date.now() - startedAt,
      message: 'Connexion réussie.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Échec du test de connexion IA.';
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
