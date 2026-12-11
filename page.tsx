'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function HomePage() {
  const [novels, setNovels] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id || null));
    supabase
      .from('novels')
      .select('id, title, description, updated_at, profiles(email)')
      .eq('visibility', 'public')
      .order('updated_at', { ascending: false })
      .then(({ data }) => setNovels(data || []));
  }, []);

  const bookmarkNovel = async (novelId: string) => {
    if (!userId) return alert('စာကြည့်တိုက်ထဲ စုဆောင်းရန် အရင် Login ဝင်ပါ။');
    const { error } = await supabase.from('saved_novels').insert({ user_id: userId, novel_id: novelId });
    if (error) alert('သင်၏ စုဆောင်းထားသော စာရင်းထဲတွင် ရှိပြီးသားဖြစ်ပါသည်။');
    else alert('သင်၏ စုဆောင်းထားသော Novel စာရင်းထဲ ထည့်သွင်းပြီးပါပြီ။');
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="bg-gradient-to-r from-[#FCEEF2] via-[#F7EEF9] to-[#EEF6F3] rounded-3xl p-8 border border-[#EFE1E7]">
        <h1 className="text-3xl font-bold text-[#7D4B60]">DeluluMumu Public Library</h1>
        <p className="text-sm text-[#78656E] mt-2">
          Public တင်ထားသော ဘာသာပြန်ဝတ္ထုများကို အခမဲ့ ဝင်ရောက်ဖတ်ရှုနိုင်ပြီး မိမိစာကြည့်တိုက်ထဲ စုဆောင်းသိမ်းဆည်းနိုင်ပါသည်။
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {novels.map((novel) => (
          <div
            key={novel.id}
            className="bg-white rounded-3xl p-6 border border-[#EDE3E8] shadow-sm flex flex-col justify-between space-y-4"
          >
            <div>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-[#E8F4EF] text-[#356854] font-medium">
                Public • Read Only
              </span>
              <h2 className="text-lg font-bold text-[#4A3640] mt-3">{novel.title}</h2>
              <p className="text-xs text-[#8C7A82] mt-1 line-clamp-3">
                {novel.description || 'DeluluMumu တွင် ဘာသာပြန်ထားသော ဝတ္ထု'}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#F4ECEF]">
              <Link
                href={`/novel/${novel.id}`}
                className="px-4 py-1.5 rounded-xl bg-[#E8C5D3] hover:bg-[#DFB3C5] text-[#4A2E3A] text-xs font-semibold"
              >
                ဖတ်ရှုမည်
              </Link>
              <button
                onClick={() => bookmarkNovel(novel.id)}
                className="px-3 py-1.5 rounded-xl bg-[#F4EFF7] hover:bg-[#E7DDF0] text-[#543E63] text-xs"
              >
                + စာစုထဲထည့်မည်
              </button>
            </div>
          </div>
        ))}
        {novels.length === 0 && (
          <p className="text-sm text-[#8C7A82] col-span-full text-center py-12">
            လောလောဆယ် Public တင်ထားသော Novel မရှိသေးပါ။
          </p>
        )}
      </div>
    </div>
  );
}
