import { NextResponse } from 'next/server';
import {
  AiOptimizeRequestSchema,
  buildOptimizationPrompt,
  parseStructuredOptimization,
} from '@/lib/ai-providers';
import { callAiProvider } from '@/lib/ai-server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AiOptimizeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? 'Requête d’optimisation invalide.',
        },
        { status: 400 }
      );
    }

    const { connection, ...promptInput } = parsed.data;
    const { systemPrompt, userPrompt } = buildOptimizationPrompt(promptInput);

    const rawText = await callAiProvider({
      connection,
      systemPrompt,
      userPrompt,
      temperature: 0.2,
      maxTokens: 1000,
    });

    const data = parseStructuredOptimization(rawText, promptInput.serviceNames);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Une erreur inattendue est survenue lors de l'optimisation.";
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }
}
