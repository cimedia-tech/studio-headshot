// lib/credits.js
// Credit-ledger helpers backing the Stripe pay-per-generation paygate.
// One Stripe Checkout Session ("stripe_session_id") maps to N credits.
// Credits are consumed atomically via an optimistic-lock update so a
// replayed session_id can never generate more images than were paid for.
const Stripe = require('stripe');
const { getSupabaseAdmin } = require('./supabaseAdmin');

// Makes sure a credit_ledger row exists for this Stripe session.
// The webhook is the primary writer; this is a fallback for cases where
// the webhook hasn't landed yet (or wasn't configured) by verifying the
// session directly against the Stripe API before granting any credit.
async function ensureLedgerRow(sessionId) {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: selectErr } = await supabase
    .from('credit_ledger')
    .select('*')
    .eq('stripe_session_id', sessionId)
    .maybeSingle();

  if (selectErr) throw selectErr;
  if (existing) return existing;

  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (session.payment_status !== 'paid') {
    throw new Error('Payment not completed for this session.');
  }

  const credits = parseInt(session.metadata?.credits || '0', 10);

  const { data: inserted, error: upsertErr } = await supabase
    .from('credit_ledger')
    .upsert(
      {
        stripe_session_id: sessionId,
        credits_granted: credits,
        credits_used: 0,
        email: session.customer_details?.email || session.customer_email || null,
        pack: session.metadata?.pack || null,
        amount_total: session.amount_total,
        created_at: new Date().toISOString()
      },
      { onConflict: 'stripe_session_id' }
    )
    .select()
    .single();

  if (upsertErr) throw upsertErr;
  return inserted;
}

// Atomically consumes one credit. Returns { ok, creditsRemaining, error }.
async function consumeCredit(sessionId) {
  if (!sessionId) return { ok: false, error: 'No payment session provided.' };

  const supabase = getSupabaseAdmin();

  try {
    await ensureLedgerRow(sessionId);
  } catch (err) {
    return { ok: false, error: err.message };
  }

  const { data: row, error: rowErr } = await supabase
    .from('credit_ledger')
    .select('credits_granted, credits_used')
    .eq('stripe_session_id', sessionId)
    .single();

  if (rowErr || !row) {
    return { ok: false, error: 'Could not read credit balance.' };
  }

  if (row.credits_used >= row.credits_granted) {
    return { ok: false, error: 'No credits remaining on this purchase.', creditsRemaining: 0 };
  }

  // Optimistic-locked update: only succeeds if credits_used hasn't changed
  // since we read it, preventing a double-spend race from parallel requests.
  const { data: updated, error: updateErr } = await supabase
    .from('credit_ledger')
    .update({ credits_used: row.credits_used + 1 })
    .eq('stripe_session_id', sessionId)
    .eq('credits_used', row.credits_used)
    .select()
    .single();

  if (updateErr || !updated) {
    return {
      ok: false,
      error: 'Could not reserve a credit — please retry.',
      creditsRemaining: row.credits_granted - row.credits_used
    };
  }

  return { ok: true, creditsRemaining: updated.credits_granted - updated.credits_used };
}

// Read-only balance check (does not consume a credit).
async function getBalance(sessionId) {
  if (!sessionId) return 0;
  try {
    await ensureLedgerRow(sessionId);
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('credit_ledger')
      .select('credits_granted, credits_used')
      .eq('stripe_session_id', sessionId)
      .single();
    return data ? Math.max(0, data.credits_granted - data.credits_used) : 0;
  } catch {
    return 0;
  }
}

module.exports = { consumeCredit, getBalance, ensureLedgerRow };
