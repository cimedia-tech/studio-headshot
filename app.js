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
  replicateToken: '',
  isDraggingSlider: false,
  sliderPct: 0.5 // 50% split default
};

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
const apiStatusTag = document.getElementById('apiStatusTag');

const btnDownloadHeadshot = document.getElementById('btnDownloadHeadshot');
const btnUploadToDrive = document.getElementById('btnUploadToDrive');
const btnDownloadCertification = document.getElementById('btnDownloadCertification');

const settingsDrawer = document.getElementById('settingsDrawer');
const drawerOverlay = document.getElementById('drawerOverlay');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const settingsApiToken = document.getElementById('settingsApiToken');
const btnSaveSettings = document.getElementById('btnSaveSettings');

const processingOverlay = document.getElementById('processingOverlay');
const processingTitle = document.getElementById('processingTitle');
const processingDesc = document.getElementById('processingDesc');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  setupSlider();
  setupCustomizer();
  setupUploadZone();
  setupSettingsDrawer();
  setupIdentityConsole();
  setupUpgradeActions();
  loadSavedSettings();
});

// Load Settings from LocalStorage
function loadSavedSettings() {
  const savedToken = localStorage.getItem('layerextract_replicate_token');
  if (savedToken) {
    settingsApiToken.value = savedToken;
    state.replicateToken = savedToken;
    updateApiStatus(true);
  } else {
    updateApiStatus(false);
  }
}

// Setup Settings Drawer
function setupSettingsDrawer() {
  const openDrawer = () => {
    settingsDrawer.classList.add('open');
    drawerOverlay.classList.add('open');
  };
  const closeDrawer = () => {
    settingsDrawer.classList.remove('open');
    drawerOverlay.classList.remove('open');
  };

  openSettingsBtn.addEventListener('click', openDrawer);
  closeSettingsBtn.addEventListener('click', closeDrawer);
  drawerOverlay.addEventListener('click', closeDrawer);

  btnSaveSettings.addEventListener('click', () => {
    const token = settingsApiToken.value.trim();
    localStorage.setItem('layerextract_replicate_token', token);
    state.replicateToken = token;
    updateApiStatus(!!token);
    closeDrawer();
  });
}

// Update API Status UI Badge
function updateApiStatus(hasToken) {
  if (hasToken) {
    apiStatusTag.innerHTML = `
      <span class="status-indicator green"></span>
      <span class="status-label">Replicate API Token Connected</span>
    `;
  } else {
    apiStatusTag.innerHTML = `
      <span class="status-indicator yellow"></span>
      <span class="status-label">Demo Mode Active (Pre-rendered preview)</span>
    `;
  }
}

// --- Before/After Split Slider dragging logic ---
function setupSlider() {
  // Move slider positioning function
  const moveSlider = (clientX) => {
    const rect = sliderContainer.getBoundingClientRect();
    const x = clientX - rect.left;
    let pct = x / rect.width;
    
    // Bounds check
    pct = Math.max(0, Math.min(1, pct));
    state.sliderPct = pct;
    
    // Apply position styles
    sliderDivider.style.left = `${pct * 100}%`;
    imgBeforeWrapper.style.width = `${pct * 100}%`;
  };

  // Mouse drag events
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

  // Listeners on divider handle
  sliderDivider.addEventListener('mousedown', startDrag);
  window.addEventListener('mousemove', dragMove);
  window.addEventListener('mouseup', stopDrag);

  // Touch support for mobile devices
  sliderDivider.addEventListener('touchstart', (e) => {
    state.isDraggingSlider = true;
    moveSlider(e.touches[0].clientX);
  });
  window.addEventListener('touchmove', (e) => {
    if (!state.isDraggingSlider) return;
    moveSlider(e.touches[0].clientX);
  });
  window.addEventListener('touchend', stopDrag);

  // Click anywhere on container moves slider to that position
  sliderContainer.addEventListener('click', (e) => {
    if (e.target.closest('.slider-handle')) return; // Handle drag separately
    moveSlider(e.clientX);
  });
}

// --- Style Customizer Panels ---
function setupCustomizer() {
  // Preset Grid Selectors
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

  // Select dropdown triggers
  const syncSelectsToState = () => {
    state.wardrobe = selectWardrobe.value;
    state.backdrop = selectBackdrop.value;
    state.lighting = selectLighting.value;
  };
  
  [selectWardrobe, selectBackdrop, selectLighting].forEach(el => {
    el.addEventListener('change', () => {
      syncSelectsToState();
      // Remove active preset highlight since details customized
      presets.forEach(c => c.classList.remove('active'));
      state.activePreset = 'custom';
    });
  });
}

// Preset mapping details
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

// Read image upload file
function handleUploadFile(file) {
  state.filename = file.name;
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = (e) => {
    state.originalImage = e.target.result;
    
    // Update DOM states and show image in viewport
    imgBefore.src = e.target.result;
    imgAfter.src = e.target.result;
    fileNameSpan.textContent = file.name;
    fileInfoBadge.classList.remove('hidden');
    dropZone.classList.add('hidden');
  };
}

// Reset upload form
function clearUploadedFile() {
  state.originalImage = null;
  state.filename = '';
  imageInput.value = '';
  fileInfoBadge.classList.add('hidden');
  dropZone.classList.remove('hidden');
  
  // Reload default demo selfie back
  imgBefore.src = 'assets/casual_selfie.png';
  imgAfter.src = 'assets/corporate_headshot.png';
}

// --- Action Triggers ---
function setupUpgradeActions() {
  btnGenerateUpgrade.addEventListener('click', () => {
    triggerUpgradeProcessing();
  });

  // Download upgrades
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

  // Upload to GDrive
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
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: link,
          fileName: cleanFilename
        })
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

  // Download JSON reports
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

// Dispatch upgrade request
async function triggerUpgradeProcessing() {
  const isDemoMode = !state.replicateToken;
  
  if (!isDemoMode && !state.originalImage) {
    alert("Please upload a portrait image first to test custom AI headshot upgrades.");
    return;
  }

  showProcessingOverlay("Locking facial geometry...", "Isolating facial landmarks and aligning coordinates.");

  try {
    const response = await fetch('/api/upgrade-headshot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': state.replicateToken ? `Bearer ${state.replicateToken}` : ''
      },
      body: JSON.stringify({
        imageBase64: state.originalImage || 'demo',
        wardrobe: state.wardrobe,
        backdrop: state.backdrop,
        lighting: state.lighting,
        modelPreset: state.activePreset
      })
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error || 'Server error occurred during prediction.');
    }

    const result = await response.json();
    
    if (result.status === 'demo') {
      if (state.originalImage) {
        alert("Demo Mode Active: To upgrade your own custom photo, please click the 'Replicate Config' button in the top right and save your Replicate API Token. Continuing with the default template demo.");
      }
      
      // Demo Mode workflow: trigger a 2.5 second mock delay, then load pre-rendered assets
      setTimeout(() => {
        updateProcessingOverlay("Re-clothing subject...", "Upgrading wardrobe layers and neck connections.");
        setTimeout(() => {
          updateProcessingOverlay("Polishing scene lighting...", "Relighting background layers and applying soft box glow.");
          setTimeout(() => {
            // Load Demo Mock Assets
            imgBefore.src = 'assets/casual_selfie.png';
            imgAfter.src = 'assets/corporate_headshot.png';
            
            // Auto slide comparison on complete
            animateSliderTransition();
            hideProcessingOverlay();
          }, 800);
        }, 800);
      }, 900);
    } else if (result.status === 'processing') {
      // Live processing: start polling Replicate output
      startReplicatePolling(result.pollUrl, result.token);
    }

  } catch (err) {
    alert(`Generation failed: ${err.message}`);
    hideProcessingOverlay();
  }
}

// Poll Replicate API for results
function startReplicatePolling(pollUrl, token) {
  updateProcessingOverlay("Submitting to Replicate...", "Warming up model weights.");
  
  const pollInterval = setInterval(async () => {
    try {
      const response = await fetch(pollUrl, {
        headers: {
          'Authorization': `Token ${token}`
        }
      });
      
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
        
        // Load generated output
        const outputUrl = prediction.output[0] || prediction.output;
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
  let step = 0;
  state.sliderPct = 1.0; // Start showing original fully
  
  const anim = setInterval(() => {
    step += 1;
    state.sliderPct -= 0.02; // slide left to reveal upgraded
    
    if (state.sliderPct <= 0.4) {
      state.sliderPct = 0.45; // stop at a beautiful comparison split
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
