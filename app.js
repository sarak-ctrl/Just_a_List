const SECTIONS = ['movies', 'books', 'cartoons', 'shows', 'dramas', 'games', 'youtube'];
const STORAGE_KEY = 'Just a List';
const IMG_MAX_DIMENSION = 400;
const IMG_QUALITY = 0.70;
let data = loadData();
let editingId = null;
let editingSection = null;
let currentImageBase64 = null;
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      SECTIONS.forEach(s => { if (!saved[s]) saved[s] = []; });
      return saved;
    }
  } catch (e) {}
  const empty = {};
  SECTIONS.forEach(s => (empty[s] = []));
  return empty;
}
function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    if (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) {
      showStorageWarning();
    } else {
      console.error('saveData error:', e);
    }
    return false;
  }
}
function showStorageWarning() {
  const existing = document.getElementById('storage-warning');
  if (existing) existing.remove();
  const banner = document.createElement('div');
  banner.id = 'storage-warning';
  banner.innerHTML = `
    <strong>⚠️ Storage Full</strong>
    Your browser storage is full and the last entry could not be saved.
    Try deleting unused entries, or paste an <em>image URL</em> instead of uploading files.
    <button onclick="this.parentElement.remove()">✕</button>
  `;
  banner.style.cssText = `
    position: fixed; top: 0; left: 0; right: 0; z-index: 9999;
    background: #c0392b; color: #fff; padding: 12px 20px;
    font-size: 14px; display: flex; align-items: center; gap: 10px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
  `;
  banner.querySelector('button').style.cssText = `
    margin-left: auto; background: none; border: 1px solid #fff;
    color: #fff; cursor: pointer; padding: 2px 8px; border-radius: 4px;
    font-size: 14px;
  `;
  document.body.prepend(banner);
}
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = function (e) {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.onload = function () {
        let { width: w, height: h } = img;
        if (w > IMG_MAX_DIMENSION || h > IMG_MAX_DIMENSION) {
          if (w >= h) {
            h = Math.round((h * IMG_MAX_DIMENSION) / w);
            w = IMG_MAX_DIMENSION;
          } else {
            w = Math.round((w * IMG_MAX_DIMENSION) / h);
            h = IMG_MAX_DIMENSION;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', IMG_QUALITY));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
function renderSection(section) {
  const grid = document.getElementById(`${section}-grid`);
  const items = data[section] || [];
  grid.innerHTML = '';
  if (items.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Nothing here yet</p>
        <small>Click "+ Add Entry" to get started</small>
      </div>`;
    return;
  }
  if (section === 'games') {
    items.forEach(item => grid.appendChild(createGameRow(item)));
    return;
  }
  if (section === 'youtube') {
    items.forEach(item => grid.appendChild(createVideoCard(item)));
    return;
  }
  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.id = item.id;
    card.dataset.section = section;
    const imgHTML = item.image
      ? `<img class="card-img" src="${item.image}" alt="${escapeHtml(item.title)}" />`
      : `<div class="card-img-placeholder"><span>+</span></div>`;
    card.innerHTML = `
      ${imgHTML}
      <div class="card-info">
        <div class="card-title">${escapeHtml(item.title)}</div>
        ${item.label ? `<div class="card-label">${escapeHtml(item.label)}</div>` : ''}
      </div>
    `;
    card.addEventListener('click', () => openModal(section, item.id));
    grid.appendChild(card);
  });
}
function createGameRow(item) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'game-row';
  row.innerHTML = `
    <span class="game-title">${escapeHtml(item.title)}</span>
    ${item.label ? `<span class="game-label">${escapeHtml(item.label)}</span>` : ''}
  `;
  row.addEventListener('click', () => openModal('games', item.id));
  return row;
}
function createVideoCard(item) {
  const id = encodeURIComponent(item.videoId);
  const card = document.createElement('div');
  card.className = 'card video-card';
  card.innerHTML = `
    <a class="video-thumb" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" aria-label="Watch ${escapeHtml(item.title)} on YouTube">
      <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" />
      <span class="video-play">Watch</span>
    </a>
    <button type="button" class="card-info video-info">
      <span class="card-title">${escapeHtml(item.title)}</span>
      ${item.label ? `<span class="card-label">${escapeHtml(item.label)}</span>` : ''}
    </button>
  `;
  card.querySelector('.video-info').addEventListener('click', () => openModal('youtube', item.id));
  return card;
}
function getVideoId(link) {
  const match = link.trim().match(
    /^(?:https?:\/\/)?(?:[\w-]+\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:(?:shorts|live|embed|v)\/|watch\/?\?(?:[^#]*&)?v=))([\w-]{11})(?![\w-])/i
  );
  return match ? match[1] : null;
}
function renderAll() {
  SECTIONS.forEach(renderSection);
}
function openModal(section, id = null) {
  const overlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const deleteBtn = document.getElementById('delete-btn');
  editingSection = section;
  currentImageBase64 = null;
  clearDuplicateError();
  clearLinkError();
  document.getElementById('link-field').style.display = section === 'youtube' ? 'block' : 'none';
  document.getElementById('image-field').style.display = section === 'games' || section === 'youtube' ? 'none' : 'block';
  document.getElementById('entry-link').value = '';
  document.getElementById('entry-section').value = section;
  document.getElementById('entry-image').value = '';
  document.getElementById('img-preview-wrap').style.display = 'none';
  document.getElementById('img-preview').src = '';
  if (id) {
    editingId = id;
    const item = (data[section] || []).find(i => i.id === id);
    if (!item) return;
    modalTitle.textContent = 'Edit Entry';
    document.getElementById('entry-id').value = id;
    document.getElementById('entry-title').value = item.title || '';
    document.getElementById('entry-label').value = item.label || '';
    deleteBtn.style.display = 'block';
    if (item.videoId) {
      document.getElementById('entry-link').value = `https://www.youtube.com/watch?v=${item.videoId}`;
    }
    if (item.image) {
      currentImageBase64 = item.image;
      document.getElementById('img-preview').src = item.image;
      document.getElementById('img-preview-wrap').style.display = 'block';
    }
  } else {
    editingId = null;
    modalTitle.textContent = 'Add Entry';
    document.getElementById('entry-id').value = '';
    document.getElementById('entry-title').value = '';
    document.getElementById('entry-label').value = '';
    deleteBtn.style.display = 'none';
  }
  overlay.classList.add('open');
  document.getElementById(section === 'youtube' && !id ? 'entry-link' : 'entry-title').focus();
}
function isDuplicate(section, title, excludeId) {
  const norm = t => t.trim().toLowerCase().replace(/\s+/g, ' ');
  return (data[section] || []).some(i => i.id !== excludeId && norm(i.title) === norm(title));
}
function clearDuplicateError() {
  document.getElementById('duplicate-error')?.remove();
}
document.getElementById('entry-title').addEventListener('input', clearDuplicateError);
function clearLinkError() {
  document.getElementById('link-error')?.remove();
}
function showLinkError(message) {
  clearLinkError();
  document.getElementById('entry-link').insertAdjacentHTML('afterend',
    `<div id="link-error" style="color:#c0392b;font-size:0.8rem;font-weight:700;margin-top:6px">⚠️ ${message}</div>`);
}
document.getElementById('entry-link').addEventListener('input', async function () {
  clearLinkError();
  const videoId = getVideoId(this.value);
  const titleInput = document.getElementById('entry-title');
  if (!videoId || titleInput.value.trim()) return;
  try {
    const res = await fetch('https://noembed.com/embed?url=' +
      encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`));
    const info = await res.json();
    const stillSameVideo = editingSection === 'youtube' && getVideoId(this.value) === videoId;
    if (info.title && stillSameVideo && !titleInput.value.trim()) titleInput.value = info.title;
  } catch (e) {}
});
function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editingId = null;
  editingSection = null;
  currentImageBase64 = null;
}
document.getElementById('entry-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const section = document.getElementById('entry-section').value;
  const title = document.getElementById('entry-title').value.trim();
  const label = document.getElementById('entry-label').value.trim();
  if (!title) return;
  if (!data[section]) data[section] = [];
  const extra = {};
  if (section === 'youtube') {
    const videoId = getVideoId(document.getElementById('entry-link').value);
    if (!videoId) {
      showLinkError('Paste a valid YouTube video link');
      return;
    }
    if (data.youtube.some(i => i.id !== editingId && i.videoId === videoId)) {
      showLinkError('Already in your list');
      return;
    }
    extra.videoId = videoId;
  }
  if (section !== 'youtube' && isDuplicate(section, title, editingId)) {
    clearDuplicateError();
    document.getElementById('entry-title').insertAdjacentHTML('afterend',
      '<div id="duplicate-error" style="color:#c0392b;font-size:0.8rem;font-weight:700;margin-top:6px">⚠️ Already in your list</div>');
    return;
  }
  if (editingId) {
    const idx = data[section].findIndex(i => i.id === editingId);
    if (idx !== -1) {
      data[section][idx] = {
        ...data[section][idx],
        title,
        label,
        image: currentImageBase64 || data[section][idx].image || null,
        ...extra
      };
    }
  } else {
    data[section].push({
      id: generateId(),
      title,
      label,
      image: currentImageBase64 || null,
      createdAt: Date.now(),
      ...extra
    });
  }
  const saved = saveData();
  if (saved) {
    renderSection(section);
    closeModal();
  } else {
    if (editingId) {
      data = loadData();
    } else {
      data[section].pop();
    }
  }
});
document.getElementById('delete-btn').addEventListener('click', function () {
  if (!editingId || !editingSection) return;
  if (!confirm('Delete this entry?')) return;
  data[editingSection] = (data[editingSection] || []).filter(i => i.id !== editingId);
  saveData();
  renderSection(editingSection);
  closeModal();
});
document.getElementById('entry-image').addEventListener('change', async function () {
  const file = this.files[0];
  if (!file) return;
  const previewWrap = document.getElementById('img-preview-wrap');
  const preview = document.getElementById('img-preview');
  previewWrap.style.display = 'block';
  preview.style.opacity = '0.4';
  preview.src = '';
  try {
    const compressed = await compressImage(file);
    currentImageBase64 = compressed;
    preview.src = compressed;
    preview.style.opacity = '1';
  } catch (err) {
    console.error('Image compression failed:', err);
    previewWrap.style.display = 'none';
    alert('Could not process that image. Please try a different file.');
  }
});
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', function () {
    const target = this.dataset.section;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    this.classList.add('active');
    document.getElementById(target).classList.add('active');
  });
});
document.querySelectorAll('.add-btn').forEach(btn => {
  btn.addEventListener('click', function () {
    openModal(this.dataset.section);
  });
});
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-overlay').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeModal();
});
function generateId() {
  return '_' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
document.querySelectorAll('.img-tab').forEach(tab => {
  tab.addEventListener('click', function () {
    document.querySelectorAll('.img-tab').forEach(t => t.classList.remove('active'));
    this.classList.add('active');
    const target = this.dataset.tab;
    document.getElementById('tab-upload').style.display = target === 'upload' ? 'block' : 'none';
    document.getElementById('tab-paste').style.display = target === 'paste' ? 'flex' : 'none';
  });
});
document.getElementById('load-url-btn').addEventListener('click', function () {
  const url = document.getElementById('entry-image-url').value.trim();
  if (!url) return;
  currentImageBase64 = url;
  document.getElementById('img-preview').src = url;
  document.getElementById('img-preview-wrap').style.display = 'block';
});
renderAll();
