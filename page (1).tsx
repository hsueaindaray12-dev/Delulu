'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [msg, setMsg] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) return setMsg(error.message);
      setMsg(
        email.toLowerCase() === 'xixi510191@gmail.com'
          ? 'Admin Account အောင်မြင်စွာ ဖွင့်ပြီးပါပြီ။ Login ဝင်နိုင်ပါပြီ။'
          : 'Account လျှောက်ထားပြီးပါပြီ။ Admin (Xixi510191@gmail.com) မှ Approve ပြုလုပ်ပေးပြီးပါက ဝင်ရောက်နိုင်ပါမည်။'
      );
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return setMsg(error.message);

      const { data: profile } = await supabase
        .from('profiles')
        .select('status, role')
        .eq('id', data.user.id)
        .single();

      if (profile?.status !== 'active') {
        await supabase.auth.signOut();
        return setMsg(`သင်၏ Account အခြေအနေမှာ (${profile?.status}) ဖြစ်နေပါသည်။ Admin Approve စောင့်ဆိုင်းပါ။`);
      }

      router.push(profile.role === 'admin' ? '/admin' : '/dashboard');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-6">
      <form
        onSubmit={handleAuth}
        className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#EDE3E8] shadow-sm space-y-5"
      >
        <h1 className="text-2xl font-bold text-[#9D657B] text-center">
          {isSignUp ? 'DeluluMumu Account ဖွင့်ရန်' : 'DeluluMumu သို့ ဝင်ရောက်ရန်'}
        </h1>
        <input
          type="email"
          required
          placeholder="Gmail Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-2xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm"
        />
        <input
          type="password"
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-3 rounded-2xl bg-[#FCF9FA] border border-[#E6D6DE] text-sm"
        />
        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-[#D8B4E2] hover:bg-[#C99ED6] text-[#3B2342] font-semibold text-sm"
        >
          {isSignUp ? 'Register (Admin Approve လိုအပ်သည်)' : 'Login ဝင်မည်'}
        </button>

        {msg && <p className="text-xs text-center text-[#9D4B66] bg-[#FFF5F7] p-3 rounded-xl">{msg}</p>}

        <button
          type="button"
          onClick={() => setIsSignUp(!isSignUp)}
          className="w-full text-xs text-[#7A5665] underline"
        >
          {isSignUp ? 'Account ရှိပြီးသားလား? Login ဝင်ရန်' : 'Account အသစ်လျှောက်ထားရန်'}
        </button>
      </form>
    </div>
  );
}
