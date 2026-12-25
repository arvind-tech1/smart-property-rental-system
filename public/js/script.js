// Example starter JavaScript for disabling form submissions if there are invalid fields
(() => {
  'use strict'

  // Fetch all the forms we want to apply custom Bootstrap validation styles to
  const forms = document.querySelectorAll('.needs-validation')

  // Loop over them and prevent submission
  Array.from(forms).forEach(form => {
    form.addEventListener('submit', event => {
      if (!form.checkValidity()) {
        event.preventDefault()
        event.stopPropagation()
      } else if (form.classList.contains('auth-submit-form')) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
          if (submitBtn.dataset.submitted === 'true') {
            event.preventDefault();
            return;
          }
          submitBtn.dataset.submitted = 'true';
          const loadingText = submitBtn.getAttribute('data-loading-text') || 'Please wait...';
          submitBtn.disabled = true;
          submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${loadingText}`;
        }
      }

      form.classList.add('was-validated')
    }, false)
  })
})()

// Multi-image preview with strict max-4 limit
const imageInput = document.getElementById('imageInput');
if (imageInput) {
  imageInput.addEventListener('change', function (event) {
    const maxFiles = Number(imageInput.getAttribute('data-max-files')) || 4;
    let files = Array.from(event.target.files || []);
    const previewContainer = document.getElementById('imagePreview');
    const fileNameEl = document.getElementById('fileName');
    const previewGrid = document.getElementById('previewGrid');
    const limitMsg = document.getElementById('imageLimitMsg');

    if (files.length > maxFiles) {
      if (typeof DataTransfer !== 'undefined') {
        const dt = new DataTransfer();
        files.slice(0, maxFiles).forEach((f) => dt.items.add(f));
        imageInput.files = dt.files;
        files = Array.from(imageInput.files);
      } else {
        files = files.slice(0, maxFiles);
      }
      if (limitMsg) {
        limitMsg.textContent = `Maximum ${maxFiles} photos allowed per listing — kept the first ${maxFiles}.`;
        limitMsg.className = 'text-danger small d-block mt-1 fw-semibold';
      }
    } else if (limitMsg && files.length > 0) {
      limitMsg.textContent = `${files.length} of ${maxFiles} photo(s) selected.`;
      limitMsg.className = 'text-success small d-block mt-1';
    }

    if (files.length > 0 && previewContainer) {
      if (fileNameEl) fileNameEl.textContent = files.map((f) => f.name).join(', ');
      if (previewGrid) {
        previewGrid.innerHTML = '';
        files.forEach((file) => {
          const reader = new FileReader();
          reader.onload = function (e) {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.alt = file.name;
            img.className = 'rounded border';
            img.style.width = '92px';
            img.style.height = '72px';
            img.style.objectFit = 'cover';
            previewGrid.appendChild(img);
          };
          reader.readAsDataURL(file);
        });
      }
      previewContainer.style.display = 'block';
    } else if (previewContainer) {
      previewContainer.style.display = 'none';
    }
  });
}

// Shared AI description generator handler for new/edit listing forms
const aiDescribeBtn = document.getElementById('aiDescribeBtn');
if (aiDescribeBtn) {
  aiDescribeBtn.addEventListener('click', async () => {
    const statusEl = document.getElementById('aiDescribeStatus');
    const title = document.querySelector('[name="listing[title]"]')?.value || '';
    const location = document.querySelector('[name="listing[location]"]')?.value || '';
    const country = document.querySelector('[name="listing[country]"]')?.value || '';
    const category = document.querySelector('[name="listing[category]"]')?.value || '';
    const stayType = document.querySelector('[name="listing[stayType]"]')?.value || '';
    const nearbyCollege = document.querySelector('[name="listing[nearbyCollege]"]')?.value || '';
    const price = document.querySelector('[name="listing[price]"]')?.value || '';
    const descriptionEl = document.querySelector('[name="listing[description]"]');

    aiDescribeBtn.disabled = true;
    aiDescribeBtn.textContent = 'Generating...';
    if (statusEl) statusEl.textContent = '';

    try {
      const res = await fetch('/api/ai/describe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, location, country, category, stayType, nearbyCollege, price }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (statusEl) statusEl.textContent = data.error || 'Could not generate description.';
      } else if (descriptionEl && data.description) {
        descriptionEl.value = data.description;
        if (statusEl) {
          statusEl.textContent = data.note || 'Description generated!';
        }
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = 'Network error while contacting AI service.';
    } finally {
      aiDescribeBtn.disabled = false;
      aiDescribeBtn.textContent = 'Generate with AI';
    }
  });
}

// Password visibility toggle on Login / Sign Up pages
document.querySelectorAll('.toggle-password-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const input = document.getElementById(targetId);
    if (!input) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    const icon = btn.querySelector('i');
    if (icon) {
      icon.classList.toggle('fa-eye', !isPassword);
      icon.classList.toggle('fa-eye-slash', isPassword);
    }
  });
});

// Smooth AJAX Favourite toggle on Student Dashboard
document.querySelectorAll('.fav-toggle-form').forEach((form) => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('.fav-heart-btn');
    const icon = btn ? btn.querySelector('i') : null;
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) {
        form.submit();
        return;
      }
      const data = await res.json();
      if (btn && icon) {
        btn.classList.toggle('active', Boolean(data.favourited));
        icon.classList.toggle('fa-solid', Boolean(data.favourited));
        icon.classList.toggle('fa-regular', !data.favourited);
      }
      const favCountEl = document.getElementById('favStatCount');
      if (favCountEl && typeof data.count === 'number') {
        favCountEl.textContent = data.count;
      }
    } catch {
      form.submit();
    }
  });
});

// City -> College cascading filter on Student Dashboard
const stuCityEl = document.getElementById('studentCitySelect');
const stuCollegeEl = document.getElementById('studentCollegeSelect');
if (stuCityEl && stuCollegeEl) {
  const syncStudentColleges = () => {
    const chosen = stuCityEl.value;
    stuCollegeEl.querySelectorAll('optgroup').forEach((group) => {
      const show = !chosen || group.label === chosen;
      group.hidden = !show;
      group.disabled = !show;
    });
    const sel = stuCollegeEl.options[stuCollegeEl.selectedIndex];
    if (sel && sel.parentElement.tagName === 'OPTGROUP' && sel.parentElement.hidden) {
      stuCollegeEl.value = '';
    }
  };
    stuCityEl.addEventListener('change', syncStudentColleges);
    syncStudentColleges();
  }

// Shared property location picker (Search Address, Use Current Location, Campus Pins)
const latInput = document.getElementById('lat');
const lngInput = document.getElementById('lng');
const locationInput = document.getElementById('locationInput');
const locationStatus = document.getElementById('locationStatus');

function setLocationStatus(msg, isError = false) {
  if (!locationStatus) return;
  locationStatus.textContent = msg;
  locationStatus.className = isError ? 'small text-danger d-block mt-1' : 'small text-success d-block mt-1';
}

const searchBtn = document.getElementById('searchBtn');
if (searchBtn && latInput && lngInput) {
  searchBtn.addEventListener('click', async () => {
    const query = document.getElementById('locationSearch')?.value?.trim();
    if (!query) {
      setLocationStatus('Please enter an area or address to search.', true);
      return;
    }
    searchBtn.disabled = true;
    setLocationStatus('Searching location...');
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (data.length > 0) {
        latInput.value = Number(data[0].lat).toFixed(6);
        lngInput.value = Number(data[0].lon).toFixed(6);
        if (locationInput && !locationInput.value.trim() && data[0].display_name) {
          locationInput.value = data[0].display_name.split(',').slice(0, 3).join(',').trim();
        }
        setLocationStatus('Coordinates set from address search.');
      } else {
        setLocationStatus('Location not found. Try a broader city or area name.', true);
      }
    } catch {
      setLocationStatus('Could not reach location search service.', true);
    } finally {
      searchBtn.disabled = false;
    }
  });
}

const currentLocationBtn = document.getElementById('currentLocationBtn');
if (currentLocationBtn && latInput && lngInput) {
  currentLocationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation is not supported by your browser.', true);
      return;
    }
    currentLocationBtn.disabled = true;
    setLocationStatus('Detecting your current GPS location...');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        latInput.value = lat;
        lngInput.value = lng;
        setLocationStatus(`Current location detected (${lat}, ${lng}).`);

        // Optional reverse geocode to auto-fill Area / City if blank
        if (locationInput && !locationInput.value.trim()) {
          try {
            const rev = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
            const revData = await rev.json();
            if (revData?.address) {
              const addr = revData.address;
              const areaParts = [addr.suburb || addr.neighbourhood || addr.road, addr.city || addr.town || addr.state_district].filter(Boolean);
              if (areaParts.length > 0) locationInput.value = areaParts.join(', ');
            }
          } catch {
            // Coordinates are already filled; ignore reverse-geocode failure
          }
        }
        currentLocationBtn.disabled = false;
      },
      (error) => {
        currentLocationBtn.disabled = false;
        setLocationStatus('Location access failed: ' + error.message + ' (ensure HTTPS and GPS permission are enabled).', true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}

document.querySelectorAll('.campus-pin-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (latInput) latInput.value = btn.dataset.lat;
    if (lngInput) lngInput.value = btn.dataset.lng;
    if (locationInput && !locationInput.value.trim()) locationInput.value = btn.dataset.area;
    const sel = document.getElementById('nearbyCollegeSelect');
    if (sel) sel.value = btn.dataset.name;
    setLocationStatus(`Pinned coordinates near ${btn.dataset.name}.`);
  });
});

const nearbyColSel = document.getElementById('nearbyCollegeSelect');
if (nearbyColSel && latInput && lngInput) {
  nearbyColSel.addEventListener('change', function () {
    const opt = this.options[this.selectedIndex];
    if (opt && opt.dataset.lat && opt.dataset.lng && !latInput.value) {
      latInput.value = opt.dataset.lat;
      lngInput.value = opt.dataset.lng;
    }
  });
}

// Homepage City -> College cascading filter
const homeCityEl = document.getElementById('homeCitySelect');
const homeCollegeEl = document.getElementById('homeCollegeSelect');
if (homeCityEl && homeCollegeEl) {
  const syncHomeColleges = () => {
    const chosen = homeCityEl.value;
    homeCollegeEl.querySelectorAll('optgroup').forEach((group) => {
      const show = !chosen || group.label === chosen;
      group.hidden = !show;
      group.disabled = !show;
    });
    const sel = homeCollegeEl.options[homeCollegeEl.selectedIndex];
    if (sel && sel.parentElement.tagName === 'OPTGROUP' && sel.parentElement.hidden) {
      homeCollegeEl.value = '';
    }
  };
  homeCityEl.addEventListener('change', syncHomeColleges);
  syncHomeColleges();
}

// Open Login / Register modal for unauthenticated visitor actions with returnTo continuity
document.querySelectorAll('.open-auth-modal').forEach((btn) => {
  btn.addEventListener('click', () => {
    const returnTo = btn.getAttribute('data-return-to') || window.location.pathname;
    const modalEl = document.getElementById('authPromptModal');
    const returnInput = document.getElementById('modalReturnTo');
    const signupLink = document.getElementById('modalSignupLink');
    if (returnInput) returnInput.value = returnTo;
    if (signupLink) signupLink.href = `/signup?returnTo=${encodeURIComponent(returnTo)}`;
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    } else {
      window.location.href = `/login?returnTo=${encodeURIComponent(returnTo)}`;
    }
  });
});

// Register PWA service worker for mobile app readiness
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// Floating Bottom-Right SmartRent AI Chatbot
(function () {
  const fabBtn = document.getElementById('aiFabBtn');
  const chatWindow = document.getElementById('aiChatWindow');
  const closeBtn = document.getElementById('aiChatCloseBtn');
  const form = document.getElementById('smartAiForm');
  const input = document.getElementById('smartAiInput');
  const messagesBox = document.getElementById('smartAiMessages');
  const sendBtn = document.getElementById('smartAiSendBtn');

  if (!fabBtn || !chatWindow) return;

  function toggleChat(forceOpen) {
    const isHidden = chatWindow.classList.contains('d-none');
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : isHidden;
    chatWindow.classList.toggle('d-none', !shouldOpen);
    if (shouldOpen && input) {
      setTimeout(() => input.focus(), 80);
    }
  }

  fabBtn.addEventListener('click', () => toggleChat());
  if (closeBtn) closeBtn.addEventListener('click', () => toggleChat(false));

  function appendMessage(text, isUser) {
    const div = document.createElement('div');
    div.className = `ai-msg ${isUser ? 'ai-msg-user' : 'ai-msg-bot'}`;
    div.textContent = text;
    messagesBox.appendChild(div);
    messagesBox.scrollTop = messagesBox.scrollHeight;
    return div;
  }

  async function submitAiQuery(queryText) {
    const q = (queryText || '').trim();
    if (!q || !messagesBox) return;

    appendMessage(q, true);
    const botBubble = appendMessage('Finding the best stays for you...', false);
    if (sendBtn) sendBtn.disabled = true;

    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      botBubble.textContent = data.summary || 'Here are the best matching stays:';

      if (Array.isArray(data.matches) && data.matches.length > 0) {
        data.matches.forEach((item) => {
          const card = document.createElement('a');
          card.href = `/properties/${item._id}`;
          card.className = 'ai-match-card';
          const priceStr = item.price != null ? `₹${Number(item.price).toLocaleString('en-IN')}/mo` : '';
          const titleDiv = document.createElement('div');
          titleDiv.className = 'fw-bold small';
          titleDiv.textContent = item.title;
          const metaDiv = document.createElement('div');
          metaDiv.className = 'text-muted';
          metaDiv.style.fontSize = '0.74rem';
          metaDiv.textContent = [item.nearbyCollege || item.location, priceStr].filter(Boolean).join(' • ');
          card.appendChild(titleDiv);
          card.appendChild(metaDiv);
          botBubble.appendChild(card);
        });
      }
    } catch {
      botBubble.textContent = 'Sorry, I could not reach the AI service right now. Please try again.';
    } finally {
      if (sendBtn) sendBtn.disabled = false;
      messagesBox.scrollTop = messagesBox.scrollHeight;
    }
  }

  if (form && input) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value;
      input.value = '';
      submitAiQuery(val);
    });
  }

  document.querySelectorAll('.js-widget-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      toggleChat(true);
      submitAiQuery(chip.getAttribute('data-ai-prompt'));
    });
  });
})();