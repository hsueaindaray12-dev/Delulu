'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import DeluluWorkspace from '@/components/DeluluWorkspace';

export default function NovelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [novel, setNovel] = useState<any>(null);
  const [chapters, setChapters] = useState<any[]>([]);
  const [activeChapter, setActiveChapter] = useState<any>(null);
  const [locks, setLocks] = useState<any[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [isOwner, setIsOwner] = useState(false);

  const loadNovel = async () => {
    const { data: auth } = await supabase.auth.getUser();
    const { data: n } = await supabase.from('novels').select('*').eq('id', id).single();
    if (!n) return;

    setNovel(n);
    setIsOwner(auth.user?.id === n.user_id);

    const [{ data: chs }, { data: tLocks }] = await Promise.all([
      supabase.from('chapters').select('*').eq('novel_id', id).order('chapter_number', { ascending: true }),
      supabase.from('term_locks').select('*').eq('novel_id', id),
    ]);

    setChapters(chs || []);
    setLocks(tLocks || []);
    if (chs && chs.length > 0 && !activeChapter) {
      selectChapter(chs[0]);
    }
  };

  const selectChapter = async (ch: any) => {
    setActiveChapter(ch);
    const { data: vers } = await supabase
      .from('chapter_versions')
      .select('*')
      .eq('chapter_id', ch.id)
      .order('created_at', { ascending: false });
    setVersions(vers || []);
  };

  useEffect(() => {
    if (id) loadNovel();
  }, [id]);

  const addChapter = async () => {
    if (!isOwner) return;
    if (chapters.length >= 500) return alert('အများဆုံး Chapter 500 သာ သိမ်းဆည်းနိုင်ပါသည်။');
    const nextNum = chapters.length + 1;
    const { data, error } = await supabase
      .from('chapters')
      .insert({
        novel_id: id,
        chapter_number: nextNum,
        title: `Chapter ${nextNum}`,
      })
      .select()
      .single();

    if (error) return alert(error.message);
    await loadNovel();
    if (data) selectChapter(data);
  };

  if (!novel) return <div className="p-10 text-center text-sm">Loading Novel...</div>;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="bg-white rounded-3xl p-5 border border-[#EDE3E8] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#7D4B60]">{novel.title}</h1>
          <p className="text-xs text-[#8C7A82]">
            Chapters: {chapters.length} / 500 • {isOwner ? 'Owner Mode (ပြင်ဆင်ခွင့်ရှိသည်)' : 'Public Reader (ဖတ်ရုံသာ)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeChapter?.id || ''}
            onChange={(e) => {
              const found = chapters.find((c) => c.id === e.target.value);
              if (found) selectChapter(found);
            }}
            className="px-4 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                Chapter {c.chapter_number}: {c.title}
              </option>
            ))}
          </select>

          {isOwner && (
            <button
              onClick={addChapter}
              className="px-4 py-2 rounded-xl bg-[#D8B4E2] text-[#3B2342] text-xs font-semibold"
            >
              + Chapter အသစ်ထည့်မည်
            </button>
          )}
        </div>
      </div>

      {activeChapter ? (
        <DeluluWorkspace
          key={activeChapter.id}
          isOwner={isOwner}
          novelId={novel.id}
          chapterId={activeChapter.id}
          chapterNumber={activeChapter.chapter_number}
          initialSource={activeChapter.source_text || ''}
          initialTranslated={activeChapter.translated_text || ''}
          initialLocks={locks}
          versions={versions}
        />
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#EDE3E8] text-sm text-[#8C7A82]">
          {isOwner
            ? 'စတင်ဘာသာပြန်ရန် "+ Chapter အသစ်ထည့်မည်" ကို နှိပ်ပါ။'
            : 'ဤဝတ္ထုတွင် Chapter မတင်ရသေးပါ။'}
        </div>
      )}
    </div>
  );
}
