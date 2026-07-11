// api/poll-prediction.js
// The browser can no longer poll Replicate directly, because doing so would
// require exposing our server's REPLICATE_API_TOKEN to the client. Instead
// the client polls this endpoint, and the server holds the secret token.
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const predictionId = req.method === 'GET' ? req.query.id : (req.body || {}).predictionId;
  if (!predictionId) {
    return res.status(400).json({ error: 'Missing predictionId.' });
  }

  const apiToken = process.env.REPLICATE_API_TOKEN;
  if (!apiToken) {
    return res.status(500).json({ error: 'Generation service is not configured. Contact support.' });
  }

  try {
    const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
      headers: { Authorization: `Token ${apiToken}` }
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to query prediction status.' });
    }

    const prediction = await response.json();
    res.status(200).json({
      status: prediction.status,
      output: prediction.output,
      error: prediction.error
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
