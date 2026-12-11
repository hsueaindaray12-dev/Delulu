'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function DashboardPage() {
  const [profile, setProfile] = useState<any>(null);
  const [libraries, setLibraries] = useState<any[]>([]);
  const [myNovels, setMyNovels] = useState<any[]>([]);
  const [savedNovels, setSavedNovels] = useState<any[]>([]);
  const [newLibName, setNewLibName] = useState('');
  const [newNovelTitle, setNewNovelTitle] = useState('');
  const [selectedLibId, setSelectedLibId] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');

  const loadData = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const [{ data: prof }, { data: libs }, { data: novels }, { data: saved }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', auth.user.id).single(),
      supabase.from('libraries').select('*').eq('user_id', auth.user.id),
      supabase.from('novels').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }),
      supabase.from('saved_novels').select('novel_id, novels(id, title, description)').eq('user_id', auth.user.id),
    ]);

    setProfile(prof);
    setLibraries(libs || []);
    setMyNovels(novels || []);
    setSavedNovels(saved || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const createLibrary = async () => {
    if (!newLibName.trim() || !profile) return;
    if (libraries.length >= 20) return alert('စာကြည့်တိုက် အများဆုံး ၂၀ ခုသာ ပြုလုပ်နိုင်ပါသည်။');
    const { error } = await supabase.from('libraries').insert({ user_id: profile.id, name: newLibName });
    if (error) return alert(error.message);
    setNewLibName('');
    loadData();
  };

  const createNovel = async () => {
    if (!newNovelTitle.trim() || !profile) return;
    if (profile.role !== 'admin' && profile.quota_used >= profile.quota_limit) {
      return alert('သင်၏ ဘာသာပြန်ခွင့် (Quota) ပြည့်သွားပါပြီ။ Admin ထံ ၅ ပုဒ် ထပ်တိုးခွင့် တောင်းခံပါ။');
    }

    const { error } = await supabase.from('novels').insert({
      user_id: profile.id,
      library_id: selectedLibId || null,
      title: newNovelTitle,
      visibility,
    });
    if (error) return alert(error.message);

    await supabase
      .from('profiles')
      .update({ quota_used: (profile.quota_used || 0) + 1 })
      .eq('id', profile.id);

    setNewNovelTitle('');
    loadData();
  };

  const requestMoreQuota = async () => {
    if (!profile) return;
    await supabase.from('profiles').update({ quota_request_pending: true }).eq('id', profile.id);
    alert('Admin ထံ ဘာသာပြန်ခွင့် ၅ ပုဒ် ထပ်တိုးရန် တောင်းဆိုပြီးပါပြီ။');
    loadData();
  };

  if (!profile) {
    return <div className="p-10 text-center text-sm">ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ။</div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#8B4D67]">{profile.email}</h1>
          <p className="text-xs text-[#7D6B73] mt-1">
            Role: <b className="uppercase">{profile.role}</b> • ဘာသာပြန်ခွင့် Quota:{' '}
            <b>
              {profile.role === 'admin' ? 'Unlimited' : `${profile.quota_used} / ${profile.quota_limit} ပုဒ်`}
            </b>
          </p>
        </div>
        {profile.role !== 'admin' && (
          <button
            disabled={profile.quota_request_pending}
            onClick={requestMoreQuota}
            className="px-4 py-2 rounded-2xl bg-[#FCE3E8] text-[#8E3B4E] text-xs font-semibold"
          >
            {profile.quota_request_pending
              ? 'Admin Approve စောင့်ဆိုင်းနေသည်...'
              : '+ နောက်ထပ် ၅ ပုဒ် ဘာသာပြန်ခွင့် တောင်းမည်'}
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] space-y-4">
        <h2 className="text-base font-bold text-[#6E4958]">
          ကိုယ်ပိုင်စာကြည့်တိုက်များ ({libraries.length} / 20)
        </h2>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="စာကြည့်တိုက်အမည် (ဥပမာ- BL Danmei, Historical...)"
            value={newLibName}
            onChange={(e) => setNewLibName(e.target.value)}
            className="px-4 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm flex-1"
          />
          <button
            onClick={createLibrary}
            className="px-5 py-2 rounded-xl bg-[#CDE4DB] text-[#26463B] text-sm font-semibold"
          >
            + စာကြည့်တိုက်ဖွင့်မည်
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {libraries.map((lib) => (
            <span key={lib.id} className="px-3.5 py-1.5 rounded-full bg-[#F4EFF7] text-xs text-[#543E63]">
              📚 {lib.name}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] space-y-4">
        <h2 className="text-base font-bold text-[#6E4958]">Novel အသစ်ဖန်တီးရန် / ကိုယ်တိုင်စာရေးရန်</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Novel အမည်..."
            value={newNovelTitle}
            onChange={(e) => setNewNovelTitle(e.target.value)}
            className="px-4 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm md:col-span-2"
          />
          <select
            value={selectedLibId}
            onChange={(e) => setSelectedLibId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm"
          >
            <option value="">စာကြည့်တိုက်ရွေးပါ (Optional)</option>
            {libraries.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm"
          >
            <option value="private">Private (ကိုယ်တိုင်သာမြင်)</option>
            <option value="public">Public (အများမြင်)</option>
          </select>
        </div>
        <button
          onClick={createNovel}
          className="px-6 py-2.5 rounded-2xl bg-[#D8B4E2] text-[#3B2342] text-sm font-semibold"
        >
          Novel ဖန်တီးမည်
        </button>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#6E4958]">ကျွန်ုပ်၏ ဝတ္ထုများ ({myNovels.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myNovels.map((n) => (
            <div key={n.id} className="bg-white rounded-2xl p-5 border border-[#EDE3E8] flex justify-between items-center">
              <div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F5E8EE] text-[#8B4D67]">
                  {n.visibility.toUpperCase()}
                </span>
                <h3 className="font-bold text-[#473E44] mt-1">{n.title}</h3>
              </div>
              <Link
                href={`/novel/${n.id}`}
                className="px-4 py-2 rounded-xl bg-[#E8C5D3] text-[#4A2E3A] text-xs font-semibold"
              >
                Chapter များဖွင့်မည် →
              </Link>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#6E4958]">ကိုယ်စုဆောင်းထားသော Public Novels ({savedNovels.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedNovels.map((s: any) => (
            <div key={s.novel_id} className="bg-white rounded-2xl p-5 border border-[#EDE3E8] flex justify-between items-center">
              <h3 className="font-semibold text-[#473E44]">{s.novels?.title}</h3>
              <Link
                href={`/novel/${s.novel_id}`}
                className="px-4 py-1.5 rounded-xl bg-[#F4EFF7] text-[#543E63] text-xs"
              >
                ဖတ်ရှုမည်
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
