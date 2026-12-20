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
      }

      form.classList.add('was-validated')
    }, false)
  })
})()

// Image preview functionality (only present on forms with #imageInput)
const imageInput = document.getElementById('imageInput');
if (imageInput) {
  imageInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    const previewContainer = document.getElementById('imagePreview');
    const fileNameEl = document.getElementById('fileName');
    const previewImg = document.getElementById('previewImg');

    if (file && previewContainer && fileNameEl && previewImg) {
      fileNameEl.textContent = file.name;
      const reader = new FileReader();
      reader.onload = function(e) {
        previewImg.src = e.target.result;
        previewContainer.style.display = 'block';
      };
      reader.readAsDataURL(file);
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