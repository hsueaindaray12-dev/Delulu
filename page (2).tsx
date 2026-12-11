'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AdminDashboard() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [allNovels, setAllNovels] = useState<any[]>([]);
  const [genEmail, setGenEmail] = useState('');
  const [genResult, setGenResult] = useState('');

  const loadAdminData = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const { data: me } = await supabase.from('profiles').select('role').eq('id', auth.user.id).single();
    if (me?.role !== 'admin') return;

    setIsAdmin(true);
    const [{ data: u }, { data: n }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('novels').select('*, profiles(email)').order('created_at', { ascending: false }),
    ]);
    setUsers(u || []);
    setAllNovels(n || []);
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const callAdminApi = async (payload: any) => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error);
    if (data.generatedPassword) {
      setGenResult(`Gmail: ${data.email} | Password: ${data.generatedPassword}`);
    }
    loadAdminData();
  };

  if (!isAdmin) {
    return (
      <div className="p-12 text-center text-sm text-rose-700">
        Admin (Xixi510191@gmail.com) အကောင့်ဖြင့်သာ ဝင်ရောက်ကြည့်ရှုနိုင်ပါသည်။
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      <h1 className="text-2xl font-bold text-[#8B4D67]">DeluluMumu Admin Control Center</h1>

      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] space-y-3">
        <h2 className="text-base font-bold text-[#6E4958]">
          Gmail 1 ခုအတွက် Password 1 ခု Generate ထုတ်ပေးရန်
        </h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="email"
            placeholder="Customer Gmail ထည့်ပါ..."
            value={genEmail}
            onChange={(e) => setGenEmail(e.target.value)}
            className="px-4 py-2 rounded-xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm w-80"
          />
          <button
            onClick={() => callAdminApi({ action: 'generate_account', email: genEmail })}
            className="px-5 py-2 rounded-xl bg-[#D8B4E2] text-[#3B2342] text-sm font-semibold"
          >
            Generate Account & Password
          </button>
        </div>
        {genResult && (
          <div className="p-3 rounded-xl bg-[#E8F4EF] text-[#26463B] text-sm font-mono">{genResult}</div>
        )}
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] space-y-4 overflow-x-auto">
        <h2 className="text-base font-bold text-[#6E4958]">Customer Accounts & Quota Control</h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#EFE3E8] text-[#8C7A82]">
              <th className="py-2">Email</th>
              <th>Status</th>
              <th>Quota</th>
              <th>Request</th>
              <th>Actions (Approve / +5 Quota / Ban / Close / Re-open)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6EEF1]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 font-medium">{u.email}</td>
                <td>
                  <span className="px-2 py-0.5 rounded-full bg-[#F5E8EE]">{u.status}</span>
                </td>
                <td>
                  {u.quota_used} / {u.quota_limit}
                </td>
                <td>{u.quota_request_pending ? '🔴 +5 တောင်းထားသည်' : '-'}</td>
                <td className="py-2 flex flex-wrap gap-1.5">
                  <button
                    onClick={() => callAdminApi({ action: 'approve_user', targetUserId: u.id })}
                    className="px-2.5 py-1 rounded-lg bg-[#CDE4DB] text-[#26463B]"
                  >
                    Approve / Public Again
                  </button>
                  <button
                    onClick={() => callAdminApi({ action: 'approve_extra_5_quota', targetUserId: u.id })}
                    className="px-2.5 py-1 rounded-lg bg-[#E4D9F2] text-[#432C61]"
                  >
                    +5 ပုဒ် ထပ်တိုးပေးမည်
                  </button>
                  <button
                    onClick={() => callAdminApi({ action: 'set_account_status', targetUserId: u.id, status: 'banned' })}
                    className="px-2.5 py-1 rounded-lg bg-[#FAD2D8] text-[#6E2733]"
                  >
                    Ban
                  </button>
                  <button
                    onClick={() => callAdminApi({ action: 'set_account_status', targetUserId: u.id, status: 'closed' })}
                    className="px-2.5 py-1 rounded-lg bg-gray-200 text-gray-700"
                  >
                    Close
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#EDE3E8] space-y-4">
        <h2 className="text-base font-bold text-[#6E4958]">
          All Platform Novels (Public & Private အားလုံး Admin မြင်ရသည်)
        </h2>
        <div className="space-y-2">
          {allNovels.map((n) => (
            <div key={n.id} className="p-3.5 rounded-2xl bg-[#FCF9FA] border border-[#EFE3E8] flex justify-between items-center text-xs">
              <div>
                <b>{n.title}</b> — <span className="text-[#8C7A82]">by {n.profiles?.email}</span> ({n.visibility})
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => callAdminApi({ action: 'set_novel_visibility', novelId: n.id, status: 'public' })}
                  className="px-3 py-1 rounded-lg bg-[#CDE4DB] text-[#26463B]"
                >
                  Public Again
                </button>
                <button
                  onClick={() => callAdminApi({ action: 'set_novel_visibility', novelId: n.id, status: 'private' })}
                  className="px-3 py-1 rounded-lg bg-[#FAD2D8] text-[#6E2733]"
                >
                  Make Private
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
