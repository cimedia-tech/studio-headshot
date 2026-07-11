// api/create-checkout-session.js
// Creates a Stripe Checkout Session for a credit pack. Uses inline price_data
// so there is no dependency on pre-created Stripe Dashboard products/prices.
const Stripe = require('stripe');

const PACKS = {
  single: { credits: 1, amount: 1400, name: '1 AI Headshot Generation' },
  triple: { credits: 3, amount: 2900, name: '3 AI Headshot Generations (Most Popular)' },
  pack8: { credits: 8, amount: 5900, name: '8 AI Headshot Generations (Best Value)' }
};

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: 'Payments are not configured yet. Contact support.' });
    }

    const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
    const { pack, email } = req.body || {};
    const selected = PACKS[pack];

    if (!selected) {
      return res.status(400).json({ error: 'Invalid pack selected.' });
    }

    const origin = req.headers.origin || `https://${req.headers.host}`;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: email || undefined,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `StudioHeadshot AI — ${selected.name}`,
              description: 'AI-generated professional headshot with identity-preservation locking.'
            },
            unit_amount: selected.amount
          },
          quantity: 1
        }
      ],
      metadata: { credits: String(selected.credits), pack },
      success_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}&paid=1`,
      cancel_url: `${origin}/?canceled=1`
    });

    res.status(200).json({ url: session.url, id: session.id });
  } catch (err) {
    console.error('Checkout session error:', err);
    res.status(500).json({ error: err.message });
  }
};
