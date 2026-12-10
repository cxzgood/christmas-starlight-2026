export const MAX_PHOTO_SLOTS = 44;

function resolvePublicPath(src) {
  if (!src || /^(https?:|blob:|data:)/i.test(src)) return src;
  return './' + src.replace(/^(\.\/|\/)+/, '');
}

const DB_NAME = 'christmas-tree-photos-db';
const STORE_NAME = 'photos';
const RECORD_KEY = 'user-gallery';

const DEMO_MEMORIES = [
  {
    id: 'demo-1',
    title: '冬夜星辰初遇',
    subtitle: 'MEMORY 01',
    date: '2026.12.01',
    caption: '在落雪的冬夜里，抬头刚好遇见整片星海',
    palette: ['#0c2748', '#17758f', '#d7f3ff'],
  },
  {
    id: 'demo-2',
    title: '落雪听风的街角',
    subtitle: 'MEMORY 02',
    date: '2026.12.05',
    caption: '街灯把雪花染成暖金色，风里都是你的笑声',
    palette: ['#1b1846', '#563c9e', '#f2d9ff'],
  },
  {
    id: 'demo-3',
    title: '极光下的愿望清单',
    subtitle: 'MEMORY 03',
    date: '2026.12.09',
    caption: '把今年所有心愿，悄悄折叠进极光深处',
    palette: ['#082c31', '#148e76', '#caffec'],
  },
  {
    id: 'demo-4',
    title: '热可可与零点钟声',
    subtitle: 'MEMORY 04',
    date: '2026.12.12',
    caption: '手心捧着滚烫的可可，等新年的钟声敲响',
    palette: ['#35162b', '#a83c6b', '#ffdceb'],
  },
  {
    id: 'demo-5',
    title: '银河尽头的回响',
    subtitle: 'MEMORY 05',
    date: '2026.12.15',
    caption: '有些瞬间像星尘一样，越久越发亮',
    palette: ['#0e1f45', '#2c65b8', '#cce5ff'],
  },
  {
    id: 'demo-6',
    title: '圣诞树顶第一颗星',
    subtitle: 'MEMORY 06',
    date: '2026.12.18',
    caption: '愿你永远像树顶的星，照亮所有平淡日子',
    palette: ['#282112', '#9c752b', '#fff0c2'],
  },
  {
    id: 'demo-7',
    title: '穿越大雪奔赴而来',
    subtitle: 'MEMORY 07',
    date: '2026.12.20',
    caption: '山海与风雪之间，最幸运的是如约相见',
    palette: ['#12273a', '#3c7da6', '#e6f7ff'],
  },
  {
    id: 'demo-8',
    title: '霓虹与雪花同框',
    subtitle: 'MEMORY 08',
    date: '2026.12.22',
    caption: '烟火落在睫毛上，这一秒值得反复回放',
    palette: ['#26143d', '#8e38a8', '#ffd1fb'],
  },
  {
    id: 'demo-9',
    title: '定格此刻的浪漫',
    subtitle: 'MEMORY 09',
    date: '2026.12.24',
    caption: '平安夜的温柔，全都藏进这帧光影里',
    palette: ['#142e28', '#2c8f73', '#d8fff1'],
  },
  {
    id: 'demo-10',
    title: '岁岁常欢愉 · 2026',
    subtitle: 'MEMORY 10',
    date: '2026.12.25',
    caption: '圣诞快乐，愿往后岁岁年年都如星河璀璨',
    palette: ['#1e1b38', '#485fb0', '#e3ecff'],
  },
];

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveUploadedPhotos(items) {
  const trimmed = items.slice(0, MAX_PHOTO_SLOTS);
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(trimmed, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function loadUploadedPhotos() {
  try {
    const db = await openDb();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return Array.isArray(result)
      ? result.slice(0, MAX_PHOTO_SLOTS).map((item) => ({
          ...item,
          date: item.date || '',
          caption: item.caption || '',
        }))
      : [];
  } catch {
    return [];
  }
}

export async function clearUploadedPhotos() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export function getDemoPhotos() {
  return DEMO_MEMORIES.map((m) => ({
    ...m,
    isDemo: true,
    src: null,
  }));
}

export async function loadInitialPhotos() {
  const uploaded = await loadUploadedPhotos();
  if (uploaded.length > 0) {
    return { items: uploaded, source: 'uploaded' };
  }

  const retryDelays = [350, 900];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      const res = await fetch('./photos/manifest.json', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.photos) && data.photos.length > 0) {
          const items = data.photos.slice(0, MAX_PHOTO_SLOTS).map((entry, idx) => {
            if (typeof entry === 'string') {
              return {
                id: `static-${idx}`,
                src: resolvePublicPath(entry),
                title: `记忆碎片 ${String(idx + 1).padStart(2, '0')}`,
                date: '',
                caption: '',
                isDemo: false,
              };
            }
            return {
              id: `static-${idx}`,
              src: resolvePublicPath(entry.src),
              title: entry.title || `记忆碎片 ${String(idx + 1).padStart(2, '0')}`,
              date: entry.date || '',
              caption: entry.caption || '',
              isDemo: false,
            };
          });
          return { items, source: 'manifest' };
        }
      }
    } catch {
      // Retry transient mobile network errors before falling back
    }
    if (attempt < retryDelays.length) {
      await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
    }
  }

  return { items: getDemoPhotos(), source: 'demo' };
}

/**
 * Downscales large phone camera images to <=1280px JPEG DataURL
 * so textures upload instantaneously to WebGL and fit neatly in IndexedDB.
 */
function formatPhotoDate(timestamp) {
  if (!timestamp) return '2026.12.25';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '2026.12.25';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

export function compressImageFile(file, maxDim = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 24) || '美好瞬间';
      resolve({
        id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        src: dataUrl,
        title: cleanName,
        date: formatPhotoDate(file.lastModified),
        caption: '',
        isDemo: false,
      });
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}
