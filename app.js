// headshot-upgrade/app.js

// --- State Management ---
const state = {
  originalImage: null, // Base64 string of user uploaded photo
  filename: '',

  // Customizer properties
  wardrobe: 'charcoal_suit',
  backdrop: 'modern_office',
  lighting: 'rembrandt',
  activePreset: 'executive',
  isPreservingIdentity: true,

  // App variables
  isProcessing: false,
  isDraggingSlider: false,
  sliderPct: 0.5, // 50% split default

  // Paygate
  paidSessionId: null,
  creditsRemaining: 0
};

const CREDITS_STORAGE_KEY = 'studioheadshot_session_id';

// --- Biometric Console Protocol JSON ---
const BIOMETRIC_PROTOCOL_JSON = {
  "prompt_name": "Identity Preservation & Quality Amplification Master Prompt",
  "version": "2.0",
  "source_image_role": "absolute_identity_anchor",
  "identity_preservation": {
    "priority": "absolute",
    "identity_drift_tolerance": 0,
    "same_person_required": true,
    "facial_geometry_locked": true,
    "do_not_generate_new_face": true,
    "do_not_face_swap": true,
    "do_not_reinterpret_identity": true
  },
  "facial_features_to_preserve": {
    "eyes": "Preserve exact eye shape, spacing, eyelids, and gaze character.",
    "nose": "Preserve bridge, tip, nostrils, width, length, and profile.",
    "mouth": "Preserve lip shape, mouth width, and natural proportions.",
    "jawline": "Preserve jaw shape, chin structure, and face outline.",
    "skin": "Preserve natural tone, texture, pores, wrinkles, marks, scars, freckles, and realistic imperfections."
  },
  "allowed_transformations": {
    "pose_change": true,
    "body_repositioning": true,
    "wardrobe_change": true,
    "clothing_enhancement": true,
    "background_change": true,
    "lighting_change": true
  }
};

// --- DOM References ---
const stylePresets = document.getElementById('stylePresets');
const selectWardrobe = document.getElementById('selectWardrobe');
const selectBackdrop = document.getElementById('selectBackdrop');
const selectLighting = document.getElementById('selectLighting');

const chkLockIdentity = document.getElementById('chkLockIdentity');
const lockStatusBadge = document.getElementById('lockStatusBadge');
const btnToggleConsole = document.getElementById('btnToggleConsole');
const consoleArrow = document.getElementById('consoleArrow');
const biometricConsole = document.getElementById('biometricConsole');
const consoleJsonCode = document.getElementById('consoleJsonCode');

const sliderContainer = document.getElementById('sliderContainer');
const imgBeforeWrapper = document.getElementById('imgBeforeWrapper');
const imgBefore = document.getElementById('imgBefore');
const imgAfter = document.getElementById('imgAfter');
const sliderDivider = document.getElementById('sliderDivider');
const workspaceStatus = document.getElementById('workspaceStatus');

const dropZone = document.getElementById('dropZone');
const imageInput = document.getElementById('imageInput');
const fileInfoBadge = document.getElementById('fileInfoBadge');
const fileNameSpan = document.getElementById('fileNameSpan');
const btnClearFile = document.getElementById('btnClearFile');

const btnGenerateUpgrade = document.getElementById('btnGenerateUpgrade');
const btnTryDemo = document.getElementById('btnTryDemo');
const apiStatusTag = document.getElementById('apiStatusTag');

const btnDownloadHeadshot = document.getElementById('btnDownloadHeadshot');
const btnUploadToDrive = document.getElementById('btnUploadToDrive');
const btnDownloadCertification = document.getElementById('btnDownloadCertification');

const creditsPillText = document.getElementById('creditsPillText');
const openPricingBtn = document.getElementById('openPricingBtn');
const closePricingBtn = document.getElementById('closePricingBtn');
const pricingOverlay = document.getElementById('pricingOverlay');
const pricingBackdrop = document.getElementById('pricingBackdrop');
const pricingCards = document.querySelectorAll('.pricing-card');

const processingOverlay = document.getElementById('processingOverlay');
const processingTitle = document.getElementById('processingTitle');
const processingDesc = document.getElementById('processingDesc');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  setupSlider();
  setupCustomizer();
  setupUploadZone();
  setupIdentityConsole();
  setupUpgradeActions();
  setupPricingModal();
  handlePaymentReturn();
  refreshCreditsBalance();
});

// --- Paygate: handle return from Stripe Checkout ---
function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session_id');
  const paid = params.get('paid');
  const canceled = params.get('canceled');

  if (sessionId && paid === '1') {
    localStorage.setItem(CREDITS_STORAGE_KEY, sessionId);
    state.paidSessionId = sessionId;
  } else {
    state.paidSessionId = localStorage.getItem(CREDITS_STORAGE_KEY);
  }

  if (sessionId || canceled) {
    // Clean the URL so a refresh doesn't re-trigger this logic.
    const cleanUrl = window.location.origin + window.location.pathname;
    window.history.replaceState({}, document.title, cleanUrl);
  }

  if (canceled === '1') {
    workspaceStatus.innerHTML = `<i data-lucide="info"></i> Checkout canceled — no charge was made.`;
    lucide.createIcons();
  }
}

// Fetches the remaining credit balance for the stored paid session (no cost).
async function refreshCreditsBalance() {
  if (!state.paidSessionId) {
    updateCreditsUI(0);
    return;
  }
  try {
    const response = await fetch('/api/redeem-credit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: state.paidSessionId })
    });
    const data = await response.json();
    updateCreditsUI(data.creditsRemaining || 0);
  } catch (err) {
    console.error('Failed to fetch credit balance:', err);
    updateCreditsUI(0);
  }
}

function updateCreditsUI(creditsRemaining) {
  state.creditsRemaining = creditsRemaining;
  creditsPillText.textContent = `${creditsRemaining} credit${creditsRemaining === 1 ? '' : 's'}`;

  if (creditsRemaining > 0) {
    apiStatusTag.innerHTML = `
      <span class="status-indicator green"></span>
      <span class="status-label">${creditsRemaining} credit${creditsRemaining === 1 ? '' : 's'} ready to use</span>
    `;
  } else {
    apiStatusTag.innerHTML = `
      <span class="status-indicator yellow"></span>
      <span class="status-label">No credits yet — buy a pack to generate your own photo</span>
    `;
  }
}

// --- Pricing Modal ---
function setupPricingModal() {
  openPricingBtn.addEventListener('click', openPricing);
  closePricingBtn.addEventListener('click', closePricing);
  pricingBackdrop.addEventListener('click', closePricing);

  pricingCards.forEach((card) => {
    card.addEventListener('click', () => startCheckout(card.dataset.pack));
  });
}

function openPricing() {
  pricingOverlay.classList.remove('hidden');
  pricingBackdrop.classList.remove('hidden');
}

function closePricing() {
  pricingOverlay.classList.add('hidden');
  pricingBackdrop.classList.add('hidden');
}

async function startCheckout(pack) {
  try {
    const response = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pack })
    });
    const data = await response.json();

    if (!response.ok || !data.url) {
      throw new Error(data.error || 'Could not start checkout.');
    }

    window.location.href = data.url;
  } catch (err) {
    alert(`Checkout failed: ${err.message}`);
  }
}

// --- Before/After Split Slider dragging logic ---
function setupSlider() {
  const moveSlider = (clientX) => {
    const rect = sliderContainer.getBoundingClientRect();
    const x = clientX - rect.left;
    let pct = x / rect.width;

    pct = Math.max(0, Math.min(1, pct));
    state.sliderPct = pct;

    sliderDivider.style.left = `${pct * 100}%`;
    imgBeforeWrapper.style.width = `${pct * 100}%`;
  };

  const startDrag = (e) => {
    state.isDraggingSlider = true;
    moveSlider(e.clientX);
    workspaceStatus.innerHTML = `<i data-lucide="scan"></i> Dragging divider...`;
    lucide.createIcons();
  };

  const dragMove = (e) => {
    if (!state.isDraggingSlider) return;
    moveSlider(e.clientX);
  };

  const stopDrag = () => {
    if (!state.isDraggingSlider) return;
    state.isDraggingSlider = false;
    workspaceStatus.innerHTML = `<i data-lucide="info"></i> Drag slider to compare results`;
    lucide.createIcons();
  };

  sliderDivider.addEventListener('mousedown', startDrag);
  window.addEventListener('mousemove', dragMove);
  window.addEventListener('mouseup', stopDrag);

  sliderDivider.addEventListener('touchstart', (e) => {
    state.isDraggingSlider = true;
    moveSlider(e.touches[0].clientX);
  });
  window.addEventListener('touchmove', (e) => {
    if (!state.isDraggingSlider) return;
    moveSlider(e.touches[0].clientX);
  });
  window.addEventListener('touchend', stopDrag);

  sliderContainer.addEventListener('click', (e) => {
    if (e.target.closest('.slider-handle')) return;
    moveSlider(e.clientX);
  });
}

// --- Style Customizer Panels ---
function setupCustomizer() {
  const presets = stylePresets.querySelectorAll('.preset-card');
  presets.forEach(card => {
    card.addEventListener('click', () => {
      presets.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      const type = card.dataset.preset;
      state.activePreset = type;
      applyPresetStyles(type);
    });
  });

  const syncSelectsToState = () => {
    state.wardrobe = selectWardrobe.value;
    state.backdrop = selectBackdrop.value;
    state.lighting = selectLighting.value;
  };

  [selectWardrobe, selectBackdrop, selectLighting].forEach(el => {
    el.addEventListener('change', () => {
      syncSelectsToState();
      presets.forEach(c => c.classList.remove('active'));
      state.activePreset = 'custom';
    });
  });
}

function applyPresetStyles(preset) {
  switch (preset) {
    case 'executive':
      selectWardrobe.value = 'charcoal_suit';
      selectBackdrop.value = 'modern_office';
      selectLighting.value = 'rembrandt';
      break;
    case 'tech':
      selectWardrobe.value = 'navy_blazer';
      selectBackdrop.value = 'city_skyline';
      selectLighting.value = 'natural_window';
      break;
    case 'creative':
      selectWardrobe.value = 'tweed_jacket';
      selectBackdrop.value = 'studio_grey';
      selectLighting.value = 'softbox';
      break;
    case 'editorial':
      selectWardrobe.value = 'smart_casual';
      selectBackdrop.value = 'warm_library';
      selectLighting.value = 'natural_window';
      break;
  }
  state.wardrobe = selectWardrobe.value;
  state.backdrop = selectBackdrop.value;
  state.lighting = selectLighting.value;
}

// Setup Identity preservation JSON Drawer
function setupIdentityConsole() {
  consoleJsonCode.textContent = JSON.stringify(BIOMETRIC_PROTOCOL_JSON, null, 2);

  btnToggleConsole.addEventListener('click', () => {
    biometricConsole.classList.toggle('hidden');
    btnToggleConsole.classList.toggle('open');

    if (biometricConsole.classList.contains('hidden')) {
      consoleArrow.style.transform = 'rotate(0deg)';
    } else {
      consoleArrow.style.transform = 'rotate(180deg)';
    }
  });

  chkLockIdentity.addEventListener('change', (e) => {
    state.isPreservingIdentity = e.target.checked;
    if (state.isPreservingIdentity) {
      lockStatusBadge.className = 'lock-status locked';
      lockStatusBadge.innerHTML = `<i data-lucide="shield-check"></i> Biometric Anchors Active`;
    } else {
      lockStatusBadge.className = 'lock-status unlocked';
      lockStatusBadge.innerHTML = `<i data-lucide="shield-alert"></i> Biometric Locks Bypassed`;
    }
    lucide.createIcons();
  });
}

// --- Upload Drag/Drop Management ---
function setupUploadZone() {
  dropZone.addEventListener('click', () => imageInput.click());

  imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleUploadFile(file);
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const file = dt.files[0];
    if (file) handleUploadFile(file);
  });

  btnClearFile.addEventListener('click', () => {
    clearUploadedFile();
  });
}

function handleUploadFile(file) {
  state.filename = file.name;
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = (e) => {
    state.originalImage = e.target.result;

    imgBefore.src = e.target.result;
    imgAfter.src = e.target.result;
    fileNameSpan.textContent = file.name;
    fileInfoBadge.classList.remove('hidden');
    dropZone.classList.add('hidden');
  };
}

function clearUploadedFile() {
  state.originalImage = null;
  state.filename = '';
  imageInput.value = '';
  fileInfoBadge.classList.add('hidden');
  dropZone.classList.remove('hidden');

  imgBefore.src = 'assets/casual_selfie.png';
  imgAfter.src = 'assets/corporate_headshot.png';
}

// --- Action Triggers ---
function setupUpgradeActions() {
  btnGenerateUpgrade.addEventListener('click', () => {
    triggerUpgradeProcessing({ forceDemo: false });
  });

  btnTryDemo.addEventListener('click', () => {
    triggerUpgradeProcessing({ forceDemo: true });
  });

  btnDownloadHeadshot.addEventListener('click', () => {
    const link = imgAfter.src;
    if (link.startsWith('data:') || link.startsWith('http')) {
      const a = document.createElement('a');
      a.href = link;
      a.download = state.filename ? `upgraded_${state.filename}` : 'corporate_headshot.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  });

  btnUploadToDrive.addEventListener('click', async () => {
    const link = imgAfter.src;
    if (!link || (!link.startsWith('data:') && !link.startsWith('http'))) {
      alert("No upgraded portrait image is available to upload. Please upgrade a portrait first.");
      return;
    }

    const cleanFilename = state.filename
      ? `upgraded_${state.filename.replace(/\.[^/.]+$/, "")}.png`
      : 'corporate_headshot.png';

    showProcessingOverlay("Uploading to Google Drive...", "Saving upgraded headshot into your active session folder.");

    try {
      const response = await fetch('/api/upload-to-drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: link, fileName: cleanFilename })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server upload failed.');
      }

      const result = await response.json();
      hideProcessingOverlay();

      if (result.link) {
        const confirmOpen = confirm(`Successfully uploaded to Google Drive!\n\nDo you want to open the shareable link in a new tab?\n\nLink: ${result.link}`);
        if (confirmOpen) {
          window.open(result.link, '_blank');
        }
      } else {
        alert("Upload completed, but no link was returned.");
      }
    } catch (err) {
      alert(`Google Drive Upload Failed: ${err.message}`);
      hideProcessingOverlay();
    }
  });

  btnDownloadCertification.addEventListener('click', () => {
    const reportData = {
      title: "StudioHeadshot AI Biometric Alignment Certification",
      timestamp: new Date().toISOString(),
      source_image_name: state.filename || 'default_demo.png',
      identity_preservation_locked: state.isPreservingIdentity,
      styling_metadata: {
        wardrobe: state.wardrobe,
        backdrop: state.backdrop,
        lighting: state.lighting,
        preset: state.activePreset
      },
      biometric_locks: BIOMETRIC_PROTOCOL_JSON
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'headshot_identity_certification.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
}

// Dispatch upgrade request. If the user has no credits and this isn't an
// explicit "try demo" click, open the pricing modal instead of generating.
async function triggerUpgradeProcessing({ forceDemo }) {
  const usingRealCredit = !forceDemo && state.creditsRemaining > 0 && state.paidSessionId;

  if (!forceDemo && !usingRealCredit) {
    openPricing();
    return;
  }

  if (usingRealCredit && !state.originalImage) {
    alert("Please upload a portrait image first to generate your custom AI headshot.");
    return;
  }

  showProcessingOverlay("Locking facial geometry...", "Isolating facial landmarks and aligning coordinates.");

  try {
    const response = await fetch('/api/upgrade-headshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: usingRealCredit ? state.originalImage : 'demo',
        wardrobe: state.wardrobe,
        backdrop: state.backdrop,
        lighting: state.lighting,
        modelPreset: state.activePreset,
        sessionId: usingRealCredit ? state.paidSessionId : undefined
      })
    });

    if (!response.ok) {
      const errData = await response.json();
      if (response.status === 402) {
        hideProcessingOverlay();
        openPricing();
        return;
      }
      throw new Error(errData.error || 'Server error occurred during prediction.');
    }

    const result = await response.json();

    if (result.status === 'demo') {
      setTimeout(() => {
        updateProcessingOverlay("Re-clothing subject...", "Upgrading wardrobe layers and neck connections.");
        setTimeout(() => {
          updateProcessingOverlay("Polishing scene lighting...", "Relighting background layers and applying soft box glow.");
          setTimeout(() => {
            imgBefore.src = 'assets/casual_selfie.png';
            imgAfter.src = 'assets/corporate_headshot.png';

            animateSliderTransition();
            hideProcessingOverlay();
          }, 800);
        }, 800);
      }, 900);
    } else if (result.status === 'processing') {
      if (typeof result.creditsRemaining === 'number') {
        updateCreditsUI(result.creditsRemaining);
      }
      startPredictionPolling(result.predictionId);
    }
  } catch (err) {
    alert(`Generation failed: ${err.message}`);
    hideProcessingOverlay();
  }
}

// Poll our own server (never Replicate directly) for prediction status.
function startPredictionPolling(predictionId) {
  updateProcessingOverlay("Submitting to Replicate...", "Warming up model weights.");

  const pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`/api/poll-prediction?id=${encodeURIComponent(predictionId)}`);

      if (!response.ok) {
        throw new Error('Failed to query prediction status.');
      }

      const prediction = await response.json();
      console.log('Prediction Status:', prediction.status);

      if (prediction.status === 'starting') {
        updateProcessingOverlay("Initializing InstantID...", "Loading face identity anchor weights.");
      } else if (prediction.status === 'processing') {
        updateProcessingOverlay("Generating Portrait...", "Refining pixels and blending background layers.");
      } else if (prediction.status === 'succeeded') {
        clearInterval(pollInterval);

        const outputUrl = prediction.output && prediction.output[0] ? prediction.output[0] : prediction.output;
        imgAfter.src = outputUrl;
        imgBefore.src = state.originalImage;

        animateSliderTransition();
        hideProcessingOverlay();
      } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
        clearInterval(pollInterval);
        alert(`Prediction failed: ${prediction.error || 'Generative error.'}`);
        hideProcessingOverlay();
      }
    } catch (err) {
      console.error('Polling error:', err);
      clearInterval(pollInterval);
      alert(`Polling error: ${err.message}`);
      hideProcessingOverlay();
    }
  }, 2000);
}

// Animate the split-slider to show the transformation
function animateSliderTransition() {
  state.sliderPct = 1.0;

  const anim = setInterval(() => {
    state.sliderPct -= 0.02;

    if (state.sliderPct <= 0.4) {
      state.sliderPct = 0.45;
      clearInterval(anim);
    }

    sliderDivider.style.left = `${state.sliderPct * 100}%`;
    imgBeforeWrapper.style.width = `${state.sliderPct * 100}%`;
  }, 25);
}

// --- Processing HUD helpers ---
function showProcessingOverlay(title, desc) {
  processingOverlay.classList.remove('hidden');
  processingTitle.textContent = title;
  processingDesc.textContent = desc;
}

function updateProcessingOverlay(title, desc) {
  processingTitle.textContent = title;
  processingDesc.textContent = desc;
}

function hideProcessingOverlay() {
  processingOverlay.classList.add('hidden');
}
