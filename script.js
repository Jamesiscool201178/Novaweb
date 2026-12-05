
// ==========================================
// NOVAWEB - MAIN WEBSITE SCRIPT
// ==========================================

// MOBILE MENU
const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');

if (menuToggle && navLinks) {
  menuToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');

    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.textContent = open ? '×' : '☰';
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.textContent = '☰';
    });
  });
}

// REVEAL ANIMATIONS
const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach(item => observer.observe(item));
} else {
  revealItems.forEach(item => item.classList.add('visible'));
}

// ==========================================
// PROJECT REQUEST FORM
// ==========================================

const fileInput = document.getElementById('references');
const fileList = document.getElementById('fileList');
const projectForm = document.getElementById('projectForm');
const formMessage = document.getElementById('formMessage');

const MAX_FILES = 4;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const STORAGE_BUCKET = 'project-references';

const allowedTypes = [
  'image/png',
  'image/jpeg',
  'image/webp'
];

function showMessage(text, success = false) {
  if (!formMessage) return;

  formMessage.className = success
    ? 'form-message success'
    : 'form-message error';

  formMessage.textContent = text;
}

// IMAGE VALIDATION AND PREVIEW LIST
if (fileInput && fileList) {
  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files);

    fileList.innerHTML = '';

    if (files.length > MAX_FILES) {
      fileInput.value = '';
      showMessage('Please choose no more than 4 images.');
      return;
    }

    const invalid = files.find(file =>
      !allowedTypes.includes(file.type) ||
      file.size > MAX_FILE_SIZE
    );

    if (invalid) {
      fileInput.value = '';
      showMessage(
        'Images must be PNG, JPG or WEBP and no larger than 5 MB each.'
      );
      return;
    }

    files.forEach(file => {
      const pill = document.createElement('span');
      pill.className = 'file-pill';
      pill.textContent = file.name;
      fileList.appendChild(pill);
    });

    showMessage('');
  });
}

// SUBMIT PROJECT REQUEST TO SUPABASE
if (projectForm) {
  projectForm.addEventListener('submit', async event => {
    event.preventDefault();

    const submitButton = projectForm.querySelector(
      'button[type="submit"]'
    );

    const originalButtonHTML = submitButton.innerHTML;

    try {
      // Check Supabase connection
      if (
        typeof supabaseClient === 'undefined' ||
        !supabaseClient
      ) {
        throw new Error(
          'Supabase has not loaded. Please refresh the page.'
        );
      }

      const data = new FormData(projectForm);
      const files = fileInput
        ? Array.from(fileInput.files)
        : [];

      // Validate images again before uploading
      if (files.length > MAX_FILES) {
        throw new Error('You can upload a maximum of 4 images.');
      }

      for (const file of files) {
        if (
          !allowedTypes.includes(file.type) ||
          file.size > MAX_FILE_SIZE
        ) {
          throw new Error(
            'One of your images is invalid or larger than 5 MB.'
          );
        }
      }

      submitButton.disabled = true;
      submitButton.textContent = 'Sending request...';

      const requestId = crypto.randomUUID();
      const referencePaths = [];

      // Upload reference images
      for (const file of files) {
        const extension = file.type === 'image/jpeg'
          ? 'jpg'
          : file.type.split('/')[1];

        const filePath =
          `${requestId}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabaseClient
          .storage
          .from(STORAGE_BUCKET)
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false
          });

        if (uploadError) {
          throw uploadError;
        }

        referencePaths.push(filePath);
      }

      // Prepare customer request
      const request = {
        id: requestId,
        name: data.get('name').trim(),
        email: data.get('email').trim(),
        discord: data.get('discord').trim() || null,
        website_name: data.get('website_name').trim(),
        website_type: data.get('website_type'),
        budget: data.get('budget'),
        description: data.get('description').trim(),
        deadline: data.get('deadline') || null,
        reference_paths: referencePaths,
        status: 'Request Received'
      };

      // Save request in Supabase
      const { error: insertError } = await supabaseClient
        .from('project_requests')
        .insert(request);

      if (insertError) {
        throw insertError;
      }

      // Successful submission
      projectForm.reset();

      if (fileList) {
        fileList.innerHTML = '';
      }

      showMessage(
        'Your project request has been sent successfully! Thank you for choosing NovaWeb.',
        true
      );

    } catch (error) {
      console.error('NovaWeb submission error:', error);

      showMessage(
        error.message || 'Something went wrong. Please try again.'
      );

    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalButtonHTML;
    }
  });
}
