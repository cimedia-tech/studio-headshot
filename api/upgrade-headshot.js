// api/upgrade-headshot.js
const { consumeCredit } = require('../lib/credits');

module.exports = async (req, res) => {
  // CORS Configuration
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  // Handle preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Only allow POST request
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const { imageBase64, wardrobe, backdrop, lighting, sessionId } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'No face image data received.' });
    }

    // No paid session → demo mode only. The client renders pre-baked mock
    // assets locally; we never call Replicate (and never spend money) here.
    if (!sessionId) {
      return res.status(200).json({
        status: 'demo',
        message: 'Purchase credits to generate your own AI headshot. Continuing with demo preview.'
      });
    }

    // Spend one credit for this paid session BEFORE calling the model.
    // consumeCredit() re-verifies against Stripe if the webhook row is
    // missing, and uses an optimistic lock so a replayed session_id can
    // never yield more generations than were paid for.
    const credit = await consumeCredit(sessionId);
    if (!credit.ok) {
      return res.status(402).json({ error: credit.error || 'Payment required.' });
    }

    // The Replicate token is a server secret ONLY — it is never accepted
    // from the client and never returned to the client (see api/poll-prediction.js).
    const apiToken = process.env.REPLICATE_API_TOKEN;
    if (!apiToken) {
      console.error('REPLICATE_API_TOKEN is not configured on the server.');
      return res.status(500).json({ error: 'Generation service is not configured. Contact support.' });
    }

    // Format prompt additions based on selections
    const wardrobePrompts = {
      charcoal_suit: 'wearing a premium charcoal grey designer business suit with a crisp white button-down shirt and silk tie',
      navy_blazer: 'wearing a tailored navy blue blazer, white shirt, open collar, smart business styling',
      tweed_jacket: 'wearing a textured tweed academic jacket over a dark turtleneck sweater',
      smart_casual: 'wearing a clean, modern knit sweater over a collared shirt, professional casual styling'
    };

    const backdropPrompts = {
      modern_office: 'in a high-end modern corporate office corridor with large windows, soft glass reflections',
      city_skyline: 'in front of a large window overlooking a blurred metropolitan city skyline at dusk',
      studio_grey: 'against a professional neutral dark grey textured photography studio backdrop',
      warm_library: 'in a warm, executive library setting with soft wood bookshelves and leather details in background'
    };

    const lightingPrompts = {
      rembrandt: 'Rembrandt lighting, strong side shadow, dramatic photographic highlights on the cheek',
      softbox: 'professional studio softbox lighting, soft diffused highlights, even exposure',
      natural_window: 'bright natural window light coming from the side, clean organic glow'
    };

    const styleSnippet = `${wardrobePrompts[wardrobe] || wardrobePrompts.charcoal_suit}, ${backdropPrompts[backdrop] || backdropPrompts.modern_office}, ${lightingPrompts[lighting] || lightingPrompts.rembrandt}`;

    const masterPrompt = `Professional corporate headshot of the subject. 
${styleSnippet}.
[IDENTITY PRESERVATION PROTOCOL]
- Use the source image as the absolute facial identity anchor.
- Lock facial geometry, eye shape, eyelashes, eyelids, nose profile, mouth shape, and jawline.
- Preserve natural skin textures, pores, wrinkles, moles, and hairline exactly.
- Repose, re-style, re-cloth, and place in the environment, but do NOT modify the face.
- Deliver maximum resolution, cinematic realism, professional photographic sharpness, and dynamic color depth.`;

    const strictNegativePrompt =
      'no facial shift, no identity drift, no face replacement, no altered eyes, no altered nose, no altered lips, no altered jawline, no age change, no ethnicity change, no over-smoothing, no plastic skin, no cartoon effect, no caricature, no distorted anatomy, no warped face, no stretched features, no duplicated features, no asymmetrical eyes, no unnatural teeth, no distorted ears, no loss of original facial detail';

    const modelVersion = '2e4785a4d80dadf580077b2244c8d7c05d8e3faac04a04c02d8e099dd2876789';

    let dataUrl = imageBase64;
    if (!dataUrl.startsWith('data:')) {
      dataUrl = `data:image/jpeg;base64,${imageBase64}`;
    }

    const replicateResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${apiToken}`
      },
      body: JSON.stringify({
        version: modelVersion,
        input: {
          image: dataUrl,
          prompt: masterPrompt,
          negative_prompt: strictNegativePrompt,
          width: 768,
          height: 1024,
          ip_adapter_scale: 0.8,
          num_inference_steps: 30,
          guidance_scale: 5
        }
      })
    });

    if (replicateResponse.ok) {
      const prediction = await replicateResponse.json();
      // NOTE: no token is returned to the client — polling happens through
      // /api/poll-prediction so the Replicate secret never leaves the server.
      return res.status(200).json({
        status: 'processing',
        predictionId: prediction.id,
        creditsRemaining: credit.creditsRemaining
      });
    } else {
      const errText = await replicateResponse.text();
      console.error('Replicate API Error:', errText);
      return res.status(replicateResponse.status).json({ error: 'Replicate API error: ' + errText });
    }
  } catch (err) {
    console.error('Upgrade Headshot API Error:', err);
    res.status(500).json({ error: `An internal server error occurred: ${err.message}` });
  }
};
