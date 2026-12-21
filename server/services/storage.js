const { createClient } = require('@supabase/supabase-js');

const RAW_SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '');
const SUPABASE_URL = RAW_SUPABASE_URL && !/^https?:\/\//i.test(RAW_SUPABASE_URL)
  ? `https://${RAW_SUPABASE_URL}`
  : RAW_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/^["']|["']$/g, '');
const STORAGE_BUCKET = (process.env.SUPABASE_STORAGE_BUCKET || 'employee-documents').trim();

let supabase = null;
let bucketReady = false;

if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
  try {
    new URL(SUPABASE_URL);
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  } catch (err) {
    console.error(`[Storage] Invalid SUPABASE_URL ("${SUPABASE_URL.slice(0, 40)}..."):`, err.message);
  }
}

function isStorageConfigured() {
  return Boolean(supabase);
}

function getStorageStatus() {
  if (!supabase) {
    return {
      configured: false,
      provider: 'local-inline-fallback',
      bucket: null
    };
  }
  return {
    configured: true,
    provider: 'supabase-storage',
    bucket: STORAGE_BUCKET
  };
}

async function ensureBucket() {
  if (!supabase || bucketReady) return;
  try {
    const { data: buckets, error } = await supabase.storage.listBuckets();
    if (error) {
      console.warn('[Storage] Unable to list Supabase buckets:', error.message);
      return;
    }
    const exists = (buckets || []).some(b => b.name === STORAGE_BUCKET);
    if (!exists) {
      const { error: createErr } = await supabase.storage.createBucket(STORAGE_BUCKET, {
        public: false,
        fileSizeLimit: 10 * 1024 * 1024
      });
      if (createErr) {
        console.warn('[Storage] Bucket creation note:', createErr.message);
      } else {
        console.log(`[Storage] Created private Supabase bucket "${STORAGE_BUCKET}"`);
      }
    }
    bucketReady = true;
  } catch (err) {
    console.warn('[Storage] Bucket initialization warning:', err.message);
  }
}

function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  return { mimeType, buffer };
}

function sanitizeFileName(name) {
  return String(name || 'document.pdf')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

async function uploadBase64Document({ employeeId, fileName, dataUrl }) {
  if (!supabase || !dataUrl) {
    return null;
  }

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return null;
  }

  await ensureBucket();

  const safeName = sanitizeFileName(fileName);
  const storagePath = `${employeeId}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, parsed.buffer, {
      contentType: parsed.mimeType,
      upsert: false
    });

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  const bytes = parsed.buffer.length;
  const fileSize = bytes > 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return {
    storagePath,
    mimeType: parsed.mimeType,
    fileSize
  };
}

async function createSignedDownloadUrl(storagePath, expiresInSeconds = 300) {
  if (!supabase || !storagePath) return null;

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error) {
    throw new Error(`Failed to generate signed download URL: ${error.message}`);
  }

  return data?.signedUrl || null;
}

async function deleteStoredObject(storagePath) {
  if (!supabase || !storagePath) return;
  await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
}

module.exports = {
  isStorageConfigured,
  getStorageStatus,
  ensureBucket,
  uploadBase64Document,
  createSignedDownloadUrl,
  deleteStoredObject,
  STORAGE_BUCKET
};
