/**
 * CampusConnect Supabase Client Configuration
 *
 * Replace SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY with your project values from:
 * Supabase Dashboard -> Project Settings -> API
 *
 * SECURITY: Only use your Project URL and Publishable key (sb_publishable_... or legacy anon key).
 * Never expose a service_role or sb_secret_ key in client-side code.
 */
(function (global) {
  const FILE_CONFIG = {
    url: 'https://cibefrcjljxprbbnpuav.supabase.co',
    publishableKey: 'sb_publishable_JuhYcsG6NUeeAycfCXGPBQ_T5gOdAh8'
  };

  const RUNTIME_STORAGE_KEY = 'cc_supabase_runtime_config';

  function isSecretKey(key) {
    const val = String(key || '').trim();
    if (!val) return false;
    if (val.startsWith('sb_secret_')) return true;
    // Detect legacy service_role JWT payload
    const parts = val.split('.');
    if (parts.length === 3) {
      try {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(b64));
        if (payload && payload.role === 'service_role') {
          return true;
        }
      } catch (e) {
        // Ignore malformed JWT parse
      }
    }
    return false;
  }

  function isValidUrl(url) {
    const val = String(url || '').trim();
    return /^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(val) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.test(val);
  }

  function getRuntimeConfig() {
    try {
      const raw = localStorage.getItem(RUNTIME_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.url && parsed.publishableKey) {
        return {
          url: String(parsed.url).trim().replace(/\/+$/, ''),
          publishableKey: String(parsed.publishableKey).trim()
        };
      }
    } catch (e) {
      // Ignore invalid localStorage entry
    }
    return null;
  }

  function getConfig() {
    const fileUrl = String(FILE_CONFIG.url || '').trim().replace(/\/+$/, '');
    const fileKey = String(FILE_CONFIG.publishableKey || '').trim();
    if (isValidUrl(fileUrl) && fileKey && !isSecretKey(fileKey)) {
      return { url: fileUrl, publishableKey: fileKey, source: 'file' };
    }

    const runtime = getRuntimeConfig();
    if (runtime && isValidUrl(runtime.url) && runtime.publishableKey && !isSecretKey(runtime.publishableKey)) {
      return { url: runtime.url, publishableKey: runtime.publishableKey, source: 'runtime' };
    }

    return { url: '', publishableKey: '', source: 'none' };
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.publishableKey);
  }

  function saveRuntimeConfig(url, publishableKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(publishableKey || '').trim();

    if (!isValidUrl(cleanUrl)) {
      return { success: false, message: 'Enter a valid Supabase Project URL (https://your-ref.supabase.co).' };
    }
    if (!cleanKey || cleanKey.length < 20) {
      return { success: false, message: 'Enter a valid Supabase Publishable (or anon) key.' };
    }
    if (isSecretKey(cleanKey)) {
      return { success: false, message: 'Secret / service_role keys must NEVER be used in client-side code. Use your publishable or anon key instead.' };
    }

    localStorage.setItem(RUNTIME_STORAGE_KEY, JSON.stringify({ url: cleanUrl, publishableKey: cleanKey }));
    return { success: true };
  }

  function clearRuntimeConfig() {
    localStorage.removeItem(RUNTIME_STORAGE_KEY);
  }

  global.SupabaseConfig = {
    getConfig,
    isConfigured,
    isSecretKey,
    saveRuntimeConfig,
    clearRuntimeConfig
  };
})(window);
