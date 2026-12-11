'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';

interface TermLock {
  id?: string;
  source_term: string;
  locked_translation: string;
}

interface VersionItem {
  id: string;
  version_label: string;
  translated_text: string;
  created_at: string;
}

export default function DeluluWorkspace({
  isOwner,
  novelId,
  chapterId,
  chapterNumber,
  initialSource,
  initialTranslated,
  initialLocks,
  versions,
}: {
  isOwner: boolean;
  novelId: string;
  chapterId: string;
  chapterNumber: number;
  initialSource: string;
  initialTranslated: string;
  initialLocks: TermLock[];
  versions: VersionItem[];
}) {
  const [apiKey, setApiKey] = useState('');
  const [sourceText, setSourceText] = useState(initialSource);
  const [translatedText, setTranslatedText] = useState(initialTranslated);
  const [locks, setLocks] = useState<TermLock[]>(initialLocks);
  const [newSourceTerm, setNewSourceTerm] = useState('');
  const [newLockedTerm, setNewLockedTerm] = useState('');
  const [loading, setLoading] = useState(false);

  const highlightErrorsAndForeign = (text: string) => {
    const lockedWords = locks.map((l) => l.locked_translation).filter(Boolean);
    const parts = text.split(/(<err>.*?<\/err>|[A-Za-z0-9\u4e00-\u9fa5\u0E00-\u0E7F]+)/g);

    return parts.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('<err>') && part.endsWith('</err>')) {
        return (
          <span key={idx} className="bg-rose-200 text-rose-800 px-1 rounded font-semibold underline decoration-rose-500">
            {part.replace(/<\/?err>/g, '')}
          </span>
        );
      }
      const isForeign = /[A-Za-z\u4e00-\u9fa5\u0E00-\u0E7F]/.test(part);
      const isLocked = lockedWords.includes(part);
      if (isForeign && !isLocked) {
        return (
          <span key={idx} className="bg-rose-100 text-rose-700 px-1 rounded border border-rose-300">
            {part}
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const handleCleanForeignAndErrors = () => {
    const lockedWords = locks.map((l) => l.locked_translation).filter(Boolean);
    let cleaned = translatedText.replace(/<err>.*?<\/err>/g, '');
    cleaned = cleaned.replace(/[A-Za-z\u4e00-\u9fa5\u0E00-\u0E7F]+/g, (match) =>
      lockedWords.includes(match) ? match : ''
    );
    setTranslatedText(cleaned.replace(/\s{2,}/g, ' ').trim());
  };

  const saveChapter = async () => {
    await supabase
      .from('chapters')
      .update({
        source_text: sourceText,
        translated_text: translatedText,
        updated_at: new Date().toISOString(),
      })
      .eq('id', chapterId);

    await supabase.from('chapter_versions').insert({
      chapter_id: chapterId,
      version_label: `Manual Save (${new Date().toLocaleTimeString()})`,
      translated_text: translatedText,
    });

    alert('Chapter ကို သိမ်းဆည်းပြီး Version History တွင် မှတ်တမ်းတင်ပြီးပါပြီ။');
  };

  const addLock = async () => {
    if (!newSourceTerm || !newLockedTerm) return;
    const { data } = await supabase
      .from('term_locks')
      .insert({
        novel_id: novelId,
        source_term: newSourceTerm,
        locked_translation: newLockedTerm,
      })
      .select()
      .single();

    setLocks([...locks, data || { source_term: newSourceTerm, locked_translation: newLockedTerm }]);
    setNewSourceTerm('');
    setNewLockedTerm('');
  };

  const runGemini = async (mode: 'translate' | 'proofread') => {
    if (!apiKey.trim()) {
      alert('ကျေးဇူးပြု၍ သင်၏ Gemini 3.1 API Key ကို အရင်ထည့်ပါ။');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          novelId,
          chapterId,
          chapterNumber,
          sourceText: mode === 'translate' ? sourceText : translatedText,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTranslatedText(data.translatedText);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOwner) {
    return (
      <div className="min-h-screen bg-[#FFF9F9] text-[#4A3F45] p-6">
        <div className="max-w-3xl mx-auto bg-white/90 rounded-3xl p-8 shadow-sm border border-[#F3DCE2]">
          <span className="text-xs px-3 py-1 rounded-full bg-[#FCE7EC] text-[#B85D75] font-medium">
            DeluluMumu Public Reader (Read-Only)
          </span>
          <h1 className="text-2xl font-bold mt-3 mb-6 text-[#3D2E36]">Chapter {chapterNumber}</h1>
          <div className="whitespace-pre-wrap leading-loose text-lg">
            {translatedText}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-5 shadow-sm border border-[#EDE3E8] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#9D657B]">DeluluMumu Studio</h2>
          <p className="text-xs text-[#8C7A82]">
            Gemini 3.1 Literary Engine • Supports 10,000+ Words • Auto Context & Translation Memory
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="password"
            placeholder="Paste Your Gemini 3.1 API Key..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="px-4 py-2 rounded-2xl bg-[#FDF8FA] border border-[#E5D4DC] text-sm w-72 focus:outline-none focus:border-[#C58FA4]"
          />
          <button
            onClick={saveChapter}
            className="px-4 py-2 rounded-2xl bg-[#CDE4DB] hover:bg-[#B8D8CC] text-[#26463B] text-sm font-semibold"
          >
            Save Chapter
          </button>
        </div>
      </div>

      <div className="bg-[#FFFDFE] rounded-3xl p-5 border border-[#EDE3E8] space-y-3">
        <h3 className="text-sm font-semibold text-[#7A5665]">
          Character Name & Custom Word Lock (ဘာသာပြန်ရာတွင် မပြောင်းလဲစေလိုသော စကားလုံးများ)
        </h3>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="မူရင်းစကားလုံး (ဥပမာ- Xu Yintang)"
            value={newSourceTerm}
            onChange={(e) => setNewSourceTerm(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#FAF5F7] border border-[#E6D6DE] text-sm"
          />
          <input
            type="text"
            placeholder="မြန်မာလိုထားမည့်ပုံစံ (ဥပမာ- ရှုယင်ထန်)"
            value={newLockedTerm}
            onChange={(e) => setNewLockedTerm(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#FAF5F7] border border-[#E6D6DE] text-sm"
          />
          <button
            onClick={addLock}
            className="px-4 py-1.5 rounded-xl bg-[#E8C5D3] hover:bg-[#DFB3C5] text-[#4A2E3A] text-sm font-medium transition"
          >
            + Lock ချမည်
          </button>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {locks.map((l, idx) => (
            <span
              key={idx}
              className="px-3 py-1 rounded-full bg-[#F3E8EE] text-xs text-[#6B4857] flex items-center gap-2"
            >
              {l.source_term} → <b>{l.locked_translation}</b>
              <button
                onClick={() => setLocks(locks.filter((_, i) => i !== idx))}
                className="text-rose-500 font-bold"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-5 border border-[#EDE3E8] flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm font-semibold text-[#7A5665]">
              မူရင်းစာသား ({sourceText.split(/\s+/).filter(Boolean).length} words)
            </span>
            <button
              disabled={loading}
              onClick={() => runGemini('translate')}
              className="px-5 py-2 rounded-2xl bg-[#D8B4E2] hover:bg-[#C99ED6] text-[#3B2342] text-sm font-semibold shadow-sm transition"
            >
              {loading ? 'Gemini 3.1 ဘာသာပြန်နေသည်...' : 'ဘာသာပြန်မည် (Gemini 3.1)'}
            </button>
          </div>
          <textarea
            rows={18}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="စာလုံးရေ ၁၀,၀၀၀ ကျော်အထိ ထည့်သွင်းနိုင်ပါသည်..."
            className="w-full p-4 rounded-2xl bg-[#FCF9FA] border border-[#EFE4E9] text-sm leading-relaxed focus:outline-none"
          />
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#EDE3E8] flex flex-col space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <span className="text-sm font-semibold text-[#7A5665]">ဘာသာပြန်ပြီးစာသား</span>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={loading}
                onClick={() => runGemini('proofread')}
                className="px-3.5 py-1.5 rounded-xl bg-[#CDE4DB] hover:bg-[#B8D8CC] text-[#26463B] text-xs font-semibold"
              >
                စာစစ်မည် (အမှားအနီပြ)
              </button>
              <button
                onClick={handleCleanForeignAndErrors}
                className="px-3.5 py-1.5 rounded-xl bg-[#FAD2D8] hover:bg-[#F5BCC5] text-[#6E2733] text-xs font-semibold"
              >
                အမှားနှင့် တခြားဘာသာစကားဖြုတ်မည်
              </button>
            </div>
          </div>

          <textarea
            rows={11}
            value={translatedText}
            onChange={(e) => setTranslatedText(e.target.value)}
            className="w-full p-4 rounded-2xl bg-[#FCF9FA] border border-[#EFE4E9] text-sm leading-relaxed focus:outline-none"
          />

          <div className="p-3.5 rounded-2xl bg-[#FFF8F9] border border-[#F3DCE1] max-h-44 overflow-y-auto text-sm leading-relaxed">
            <p className="text-[11px] font-semibold text-[#A66A78] mb-1">
              Live Error & Foreign Language Detector (အနီရောင်ပြသည့်နေရာ):
            </p>
            <div className="whitespace-pre-wrap">{highlightErrorsAndForeign(translatedText)}</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-[#EDE3E8]">
        <h3 className="text-sm font-semibold text-[#7A5665] mb-3">
          Version History (အရင် Version များ ပြန်ယူရန်)
        </h3>
        <div className="flex flex-wrap gap-2">
          {versions.map((v) => (
            <button
              key={v.id}
              onClick={() => setTranslatedText(v.translated_text)}
              className="px-3.5 py-1.5 rounded-xl bg-[#F4EFF7] hover:bg-[#E7DDF0] text-xs text-[#543E63] border border-[#E2D6EB]"
            >
              Restore: {v.version_label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
