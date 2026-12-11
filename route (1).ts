import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export async function POST(req: Request) {
  const { action, targetUserId, email, novelId, status } = await req.json();

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  if (action === 'generate_account') {
    const generatedPassword = `Delulu@${crypto.randomBytes(4).toString('hex')}`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: generatedPassword,
      email_confirm: true,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await supabaseAdmin
      .from('profiles')
      .update({ status: 'active', quota_limit: 5 })
      .eq('id', data.user.id);

    return NextResponse.json({
      email,
      generatedPassword,
      message: 'Account နှင့် Password အောင်မြင်စွာ ထုတ်ပေးပြီးပါပြီ။',
    });
  }

  if (action === 'approve_user') {
    await supabaseAdmin
      .from('profiles')
      .update({ status: 'active' })
      .eq('id', targetUserId);
    return NextResponse.json({ success: true });
  }

  if (action === 'approve_extra_5_quota') {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('quota_limit')
      .eq('id', targetUserId)
      .single();

    await supabaseAdmin
      .from('profiles')
      .update({
        quota_limit: (profile?.quota_limit || 5) + 5,
        quota_request_pending: false,
      })
      .eq('id', targetUserId);

    return NextResponse.json({ success: true });
  }

  if (action === 'set_account_status') {
    await supabaseAdmin
      .from('profiles')
      .update({ status })
      .eq('id', targetUserId);
    return NextResponse.json({ success: true });
  }

  if (action === 'set_novel_visibility') {
    await supabaseAdmin
      .from('novels')
      .update({ visibility: status })
      .eq('id', novelId);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
