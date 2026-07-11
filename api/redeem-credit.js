// api/redeem-credit.js
// Read-only balance check for a paid Stripe session. Does not consume a
// credit — used by the frontend to show "X credits remaining" on load.
const { getBalance } = require('../lib/credits');

module.exports = async (req, res) => {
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

  const { sessionId } = req.body || {};
  const creditsRemaining = await getBalance(sessionId);
  res.status(200).json({ creditsRemaining });
};
