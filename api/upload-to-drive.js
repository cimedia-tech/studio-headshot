// api/upload-to-drive.js
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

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
    const { imageBase64, fileName } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'No image data received.' });
    }

    // Strip out base64 prefix if present
    let rawBase64 = imageBase64;
    if (rawBase64.includes(';base64,')) {
      rawBase64 = rawBase64.split(';base64,')[1];
    }
    const buffer = Buffer.from(rawBase64, 'base64');

    // Create a temporary file path
    const tempDir = os.tmpdir();
    const cleanFileName = (fileName || `upgraded_${Date.now()}.png`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const tempFilePath = path.join(tempDir, cleanFileName);
    fs.writeFileSync(tempFilePath, buffer);

    console.log(`Saved temp image file to: ${tempFilePath}`);

    // Check if python script exists locally
    const pythonScript = `C:\\Users\\Augustus\\.gemini\\config\\plugins\\gdrive-upload\\tools\\upload_to_drive.py`;
    
    if (!fs.existsSync(pythonScript)) {
      // Clean up temp file
      try { fs.unlinkSync(tempFilePath); } catch (e) {}
      
      return res.status(400).json({
        error: 'Google Drive upload utility not found. This feature requires running the app locally on a machine with the gdrive-upload plugin configured.'
      });
    }

    // Run the local python upload script
    const command = `python "${pythonScript}" --file "${tempFilePath}" --name "${cleanFileName}"`;
    console.log(`Executing upload command: ${command}`);

    exec(command, (error, stdout, stderr) => {
      // Clean up temp file
      try { fs.unlinkSync(tempFilePath); } catch (e) {}

      if (error) {
        console.error('GDrive upload script execution error:', error);
        console.error('stderr:', stderr);
        return res.status(500).json({ error: `Upload script failed: ${stderr || error.message}` });
      }

      const output = stdout.toString();
      console.log('Upload script output:', output);

      // Parse the link using regex
      const match = output.match(/Done! Shareable link:\s*(https:\/\/drive\.google\.com\/file\/d\/[^\s]+)/);
      if (match && match[1]) {
        return res.status(200).json({
          status: 'success',
          link: match[1],
          message: 'Successfully uploaded to Google Drive.'
        });
      } else {
        return res.status(500).json({
          error: 'Uploaded to Drive but could not parse the shareable link from script output.',
          output: output
        });
      }
    });

  } catch (err) {
    console.error('Upload to Drive API Error:', err);
    res.status(500).json({ error: `An internal server error occurred: ${err.message}` });
  }
};
