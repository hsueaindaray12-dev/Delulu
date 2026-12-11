import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function splitIntoChunks(text: string, maxChars = 2500): string[] {
  const paragraphs = text.split(/\n+/);
  const chunks: string[] = [];
  let current = '';

  for (const p of paragraphs) {
    if ((current + '\n' + p).length > maxChars && current.length > 0) {
      chunks.push(current.trim());
      current = p;
    } else {
      current = current ? `${current}\n${p}` : p;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export async function POST(req: Request) {
  try {
    const {
      apiKey,
      novelId,
      chapterId,
      chapterNumber,
      sourceText,
      mode = 'translate',
    } = await req.json();

    if (!apiKey) {
      return NextResponse.json(
        { error: 'ကျေးဇူးပြု၍ သင်၏ Gemini API Key ကို အရင်ထည့်သွင်းပါ။' },
        { status: 400 }
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const [{ data: novel }, { data: locks }, { data: tm }] = await Promise.all([
      supabase.from('novels').select('context_memory, title').eq('id', novelId).single(),
      supabase.from('term_locks').select('source_term, locked_translation').eq('novel_id', novelId),
      supabase
        .from('translation_memory')
        .select('source_segment, translated_segment')
        .eq('novel_id', novelId)
        .limit(40),
    ]);

    const lockedGlossary = (locks || [])
      .map((l) => `- "${l.source_term}" => "${l.locked_translation}"`)
      .join('\n');

    const tmExamples = (tm || [])
      .map((m) => `Source: ${m.source_segment}\nTarget: ${m.translated_segment}`)
      .join('\n---\n');

    const chunks = splitIntoChunks(sourceText, 2500);
    const translatedChunks: string[] = [];
    let rollingSummary = novel?.context_memory || '';

    for (let i = 0; i < chunks.length; i++) {
      const prompt =
        mode === 'proofread'
          ? `You are a strict Burmese literary proofreader for DeluluMumu.
Review the following Burmese text:
1. Fix awkward phrasing into natural, literary Burmese.
2. Wrap any remaining foreign characters (Chinese, English, Thai, etc., EXCEPT locked terms) or spelling/typo errors inside <err>...</err> tags so the UI highlights them in RED.
3. Preserve all Locked Terms strictly:
${lockedGlossary || 'None'}

Text to proofread:
${chunks[i]}`
          : `You are an expert literary translator translating novels into natural, emotional, and consistent Burmese for DeluluMumu.

[STORY CONTEXT MEMORY (Chapters 1 to ${chapterNumber})]:
${rollingSummary || 'Beginning of story.'}

[LOCKED CHARACTER NAMES & TERMS - MUST USE EXACTLY]:
${lockedGlossary || 'None'}

[TRANSLATION MEMORY - MAINTAIN CONSISTENT STYLE & PHRASING]:
${tmExamples || 'None'}

Instructions:
- Translate the following segment (Part ${i + 1}/${chunks.length}) into fluent, natural Burmese.
- Maintain exact character relationships, pronouns, and tone from the Story Context Memory.
- Output ONLY the Burmese translation without extra commentary.

Source Text:
${chunks[i]}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-pro-preview:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4 },
          }),
        }
      );

      if (!res.ok) {
        const errData = await res.json();
        return NextResponse.json(
          { error: errData?.error?.message || 'Gemini 3.1 API ချိတ်ဆက်မှု မအောင်မြင်ပါ။' },
          { status: res.status }
        );
      }

      const data = await res.json();
      const output = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      translatedChunks.push(output);
    }

    const finalTranslation = translatedChunks.join('\n\n');

    if (mode === 'translate' && chapterId) {
      await supabase.from('chapter_versions').insert({
        chapter_id: chapterId,
        version_label: `AI Translation (${new Date().toLocaleString()})`,
        translated_text: finalTranslation,
      });

      if (chunks[0] && translatedChunks[0]) {
        await supabase.from('translation_memory').insert({
          novel_id: novelId,
          source_segment: chunks[0].slice(0, 300),
          translated_segment: translatedChunks[0].slice(0, 400),
        });
      }

      const summaryRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Update this ongoing novel memory with key plot events, character relationships, and tone from Chapter ${chapterNumber}. Keep under 400 words.\nExisting Memory:\n${rollingSummary}\n\nNew Chapter:\n${finalTranslation.slice(0, 4000)}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (summaryRes.ok) {
        const sData = await summaryRes.json();
        const updatedMemory = sData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (updatedMemory) {
          await supabase
            .from('novels')
            .update({ context_memory: updatedMemory })
            .eq('id', novelId);
        }
      }
    }

    return NextResponse.json({ translatedText: finalTranslation });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
