// api/stripe-webhook.js
// Receives Stripe events. Requires the raw request body for signature
// verification, so the Vercel body parser is disabled below.
const Stripe = require('stripe');
const { getSupabaseAdmin } = require('../lib/supabaseAdmin');

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end('Method Not Allowed');
  }

  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    const rawBody = await getRawBody(req);
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const credits = parseInt(session.metadata?.credits || '0', 10);

    try {
      const supabase = getSupabaseAdmin();
      await supabase.from('credit_ledger').upsert(
        {
          stripe_session_id: session.id,
          credits_granted: credits,
          credits_used: 0,
          email: session.customer_details?.email || session.customer_email || null,
          pack: session.metadata?.pack || null,
          amount_total: session.amount_total,
          created_at: new Date().toISOString()
        },
        { onConflict: 'stripe_session_id' }
      );
    } catch (err) {
      // Non-fatal: /api/redeem-credit and consumeCredit() fall back to
      // verifying directly against the Stripe API if this row is missing.
      console.error('Failed to record credit ledger row from webhook:', err.message);
    }
  }

  res.status(200).json({ received: true });
};

module.exports.config = { api: { bodyParser: false } };
