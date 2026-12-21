/**
 * CampusConnect Supabase Auth & Route Protection Layer
 *
 * Uses @supabase/supabase-js v2 for authentication, server-verified session checks (getUser),
 * profile synchronization with public.profiles, and strict route guards.
 */
(function (global) {
  let supabaseClient = null;
  let initPromise = null;
  let authListenerBound = false;
  let recoveryModeActive = false;
  const authListeners = new Set();

  function getStore() {
    return global.Store || (typeof Store !== 'undefined' ? Store : null);
  }

  function getClient() {
    if (supabaseClient) return supabaseClient;
    if (!global.SupabaseConfig || !global.SupabaseConfig.isConfigured()) return null;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      console.warn('[Auth] @supabase/supabase-js library is not loaded.');
      return null;
    }

    const cfg = global.SupabaseConfig.getConfig();
    supabaseClient = global.supabase.createClient(cfg.url, cfg.publishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    });
    return supabaseClient;
  }

  function resetClient() {
    supabaseClient = null;
    initPromise = null;
    authListenerBound = false;
  }

  function isConfigured() {
    return Boolean(global.SupabaseConfig && global.SupabaseConfig.isConfigured() && getClient());
  }

  function isRecoveryMode() {
    const params = new URLSearchParams(global.location.search);
    const hash = global.location.hash || '';
    return recoveryModeActive || params.get('mode') === 'recovery' || hash.includes('type=recovery');
  }

  /**
   * Resolve authoritative role:
   * - Admin privileges come ONLY from app_metadata.role (server/admin-only, never user_metadata).
   * - Organizer/student comes from the RLS-protected profiles table (or requested_role fallback before profile sync).
   */
  function resolveRole(supaUser, profileRow) {
    if (supaUser && supaUser.app_metadata && supaUser.app_metadata.role === 'admin') {
      return 'admin';
    }
    if (profileRow && (profileRow.role === 'admin' || profileRow.role === 'organizer' || profileRow.role === 'student')) {
      return profileRow.role;
    }
    return 'student';
  }

  function mapToStoreUser(supaUser, profileRow) {
    if (!supaUser) return null;
    const meta = supaUser.user_metadata || {};
    const email = (profileRow && profileRow.email) || supaUser.email || '';
    const fallbackName = email ? email.split('@')[0] : 'Campus Member';
    const role = resolveRole(supaUser, profileRow);

    return {
      id: supaUser.id,
      email,
      name: (profileRow && profileRow.name) || meta.name || fallbackName,
      phone: (profileRow && profileRow.phone) || meta.phone || '',
      roll: (profileRow && profileRow.roll) || meta.roll || 'N/A',
      branch: (profileRow && profileRow.branch) || meta.branch || 'General',
      course: (profileRow && profileRow.course) || meta.course || 'Degree',
      stream: (profileRow && profileRow.stream) || meta.stream || 'Campus',
      college: (profileRow && profileRow.college) || meta.college || 'Campus University',
      role,
      bio: (profileRow && profileRow.bio) || 'University student participating in campus events and clubs.',
      skills: Array.isArray(profileRow && profileRow.skills) ? profileRow.skills : ['Teamwork', 'Communication', 'Python'],
      badges: Array.isArray(profileRow && profileRow.badges)
        ? profileRow.badges
        : (role === 'admin' ? ['Campus Overseer'] : ['Campus Newcomer', 'Early Bird']),
      authProvider: 'supabase'
    };
  }

  async function fetchProfileRow(client, userId) {
    try {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error) {
        return null;
      }
      return data || null;
    } catch (e) {
      return null;
    }
  }

  async function syncSessionUser() {
    const client = getClient();
    const store = getStore();
    if (!client) {
      if (store) store.setCurrentUser(null);
      return null;
    }

    try {
      // getUser() validates the session directly with Supabase Auth server
      const { data, error } = await client.auth.getUser();
      if (error || !data || !data.user) {
        if (store) store.setCurrentUser(null);
        return null;
      }

      const profileRow = await fetchProfileRow(client, data.user.id);
      const mapped = mapToStoreUser(data.user, profileRow);
      if (store) store.setCurrentUser(mapped);
      return mapped;
    } catch (e) {
      if (store) store.setCurrentUser(null);
      return null;
    }
  }

  function bindAuthStateListener(client) {
    if (!client || authListenerBound) return;
    authListenerBound = true;

    client.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryModeActive = true;
        if (!global.location.pathname.toLowerCase().endsWith('/login.html') && !global.location.pathname.toLowerCase().endsWith('login.html')) {
          global.location.replace('login.html?mode=recovery');
          return;
        }
      }

      const store = getStore();
      if (event === 'SIGNED_OUT' || !session || !session.user) {
        if (store) store.setCurrentUser(null);
        notifyListeners(event, null);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        const mapped = await syncSessionUser();
        if (mapped) {
          notifyListeners(event, mapped);
        }
      }
    });
  }

  function notifyListeners(event, user) {
    authListeners.forEach((cb) => {
      try {
        cb(event, user);
      } catch (e) {
        console.error('[Auth] listener error:', e);
      }
    });
  }

  function onAuthChange(cb) {
    if (typeof cb === 'function') {
      authListeners.add(cb);
    }
    return () => authListeners.delete(cb);
  }

  async function init(forceRefresh = false) {
    if (initPromise && !forceRefresh) return initPromise;

    initPromise = (async () => {
      const store = getStore();
      const client = getClient();
      if (!client) {
        if (store) store.setCurrentUser(null);
        return null;
      }
      bindAuthStateListener(client);
      return await syncSessionUser();
    })();

    return initPromise;
  }

  function sanitizeRedirectTarget(rawTarget) {
    if (!rawTarget) return 'index.html';
    const trimmed = String(rawTarget).trim();
    // Allow only relative single-level HTML pages within tech project/
    if (
      /^[a-zA-Z0-9_-]+\.html(\?[a-zA-Z0-9_=&%.-]*)?$/.test(trimmed) &&
      !trimmed.toLowerCase().startsWith('login.html')
    ) {
      return trimmed;
    }
    return 'index.html';
  }

  function getCurrentRelativeUrl() {
    const file = global.location.pathname.split('/').pop() || 'index.html';
    const qs = global.location.search || '';
    return sanitizeRedirectTarget(file + qs);
  }

  function showAuthOverlay(message = 'Verifying your session...') {
    let overlay = document.getElementById('ccAuthOverlay');
    if (!overlay && document.body) {
      overlay = document.createElement('div');
      overlay.id = 'ccAuthOverlay';
      overlay.className = 'cc-auth-overlay';
      overlay.innerHTML = `
        <div class="cc-auth-overlay-card">
          <div class="cc-auth-spinner" aria-hidden="true"></div>
          <div class="cc-auth-overlay-title" id="ccAuthOverlayText"></div>
        </div>
      `;
      document.body.appendChild(overlay);
    }
    const label = document.getElementById('ccAuthOverlayText');
    if (label) label.textContent = message;
  }

  function hideAuthOverlay() {
    if (document.body) {
      document.body.classList.remove('cc-auth-checking');
    }
    const overlay = document.getElementById('ccAuthOverlay');
    if (overlay) {
      overlay.remove();
    }
  }

  async function getFastSessionUser() {
    const client = getClient();
    const store = getStore();
    if (!client || typeof client.auth.getSession !== 'function') return null;

    try {
      const { data, error } = await client.auth.getSession();
      const session = data && data.session;
      if (error || !session || !session.user) return null;

      // Ensure cached user matches the active Supabase session user and trust app_metadata for admin
      const cached = store ? store.getCurrentUser() : null;
      const role = resolveRole(session.user, cached && cached.id === session.user.id ? cached : null);
      if (cached && cached.id === session.user.id) {
        return { ...cached, role };
      }
      const mapped = mapToStoreUser(session.user, null);
      if (store) store.setCurrentUser(mapped);
      return mapped;
    } catch (e) {
      return null;
    }
  }

  /**
   * Protect routes before rendering sensitive UI.
   * Uses instant local session check when already signed in to avoid page-switch flicker,
   * while verifying the session against Supabase Auth server (getUser) in the background.
   * options = { requiresAuth?: boolean, requiredRole?: 'admin' | 'organizer' | 'student' }
   */
  async function guardPage(options = {}) {
    const { requiresAuth = false, requiredRole = null } = options;

    if (requiresAuth) {
      const fastUser = await getFastSessionUser();
      if (fastUser && (!requiredRole || fastUser.role === requiredRole)) {
        hideAuthOverlay();
        // Verify against Supabase Auth server in the background without blocking UI
        init().then((verifiedUser) => {
          if (!verifiedUser) {
            const target = getCurrentRelativeUrl();
            const reason = isConfigured() ? 'auth_required' : 'setup_required';
            global.location.replace(`login.html?redirect=${encodeURIComponent(target)}&reason=${reason}`);
            return;
          }
          if (requiredRole && verifiedUser.role !== requiredRole) {
            global.location.reload();
          }
        });
        return { allowed: true, user: fastUser, reason: null };
      }
    }

    let overlayTimer = null;
    if (requiresAuth && document.body) {
      document.body.classList.add('cc-auth-checking');
      overlayTimer = setTimeout(() => {
        if (document.body && document.body.classList.contains('cc-auth-checking')) {
          showAuthOverlay('Verifying CampusConnect session...');
        }
      }, 150);
    }

    const user = await init();
    if (overlayTimer) clearTimeout(overlayTimer);

    if (requiresAuth && !user) {
      const target = getCurrentRelativeUrl();
      const reason = isConfigured() ? 'auth_required' : 'setup_required';
      const redirectUrl = `login.html?redirect=${encodeURIComponent(target)}&reason=${reason}`;
      global.location.replace(redirectUrl);
      return { allowed: false, user: null, reason };
    }

    if (requiredRole && (!user || user.role !== requiredRole)) {
      hideAuthOverlay();
      return { allowed: false, user, reason: 'forbidden' };
    }

    hideAuthOverlay();
    return { allowed: true, user, reason: null };
  }

  async function signIn(email, password) {
    const client = getClient();
    if (!client) {
      return {
        success: false,
        message: 'Supabase is not configured yet. Click "Configure Supabase Connection" below to add your Project URL and Publishable Key.'
      };
    }

    const cleanEmail = String(email || '').trim();
    const cleanPass = String(password || '');
    if (!cleanEmail || !cleanPass) {
      return { success: false, message: 'Email and password are required.' };
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPass
    });

    if (error) {
      return { success: false, message: error.message };
    }

    const profileRow = data.user ? await fetchProfileRow(client, data.user.id) : null;
    const mapped = mapToStoreUser(data.user, profileRow);
    const store = getStore();
    if (store) store.setCurrentUser(mapped);
    initPromise = Promise.resolve(mapped);
    return { success: true, user: mapped };
  }

  async function signUp(userData) {
    const client = getClient();
    if (!client) {
      return {
        success: false,
        message: 'Supabase is not configured yet. Click "Configure Supabase Connection" below to add your Project URL and Publishable Key.'
      };
    }

    const name = String(userData.name || '').trim();
    const email = String(userData.email || '').trim();
    const password = String(userData.password || '');
    const phone = String(userData.phone || '').trim();
    const roll = String(userData.roll || 'N/A').trim();
    const branch = String(userData.branch || 'General').trim();
    // Self-registration cannot request admin privileges
    const requestedRole = userData.role === 'organizer' ? 'organizer' : 'student';

    if (name.length < 2) {
      return { success: false, message: 'Please enter your full name (at least 2 characters).' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, message: 'Please enter a valid university email address.' };
    }
    if (password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters.' };
    }

    const emailRedirectTo = new URL('login.html', global.location.href).href;

    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          name,
          phone,
          roll,
          branch,
          requested_role: requestedRole
        }
      }
    });

    if (error) {
      return { success: false, message: error.message };
    }

    // If email confirmation is enabled in Supabase, session will be null until confirmed
    if (!data.session) {
      return {
        success: true,
        needsEmailConfirmation: true,
        user: null,
        message: 'Account created! Please check your email inbox to confirm your address before signing in.'
      };
    }

    const profileRow = data.user ? await fetchProfileRow(client, data.user.id) : null;
    const mapped = mapToStoreUser(data.user, profileRow);
    const store = getStore();
    if (store) store.setCurrentUser(mapped);
    initPromise = Promise.resolve(mapped);
    return { success: true, needsEmailConfirmation: false, user: mapped };
  }

  async function resetPassword(email) {
    const client = getClient();
    if (!client) {
      return { success: false, message: 'Supabase is not configured yet.' };
    }
    const cleanEmail = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, message: 'Please enter a valid email address.' };
    }

    const redirectTo = new URL('login.html?mode=recovery', global.location.href).href;
    const { error } = await client.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
    if (error) {
      return { success: false, message: error.message };
    }
    return {
      success: true,
      message: 'Password reset link sent! Check your email inbox to set a new password.'
    };
  }

  async function updatePassword(newPassword) {
    const client = getClient();
    if (!client) {
      return { success: false, message: 'Supabase is not configured yet.' };
    }
    if (String(newPassword || '').length < 6) {
      return { success: false, message: 'New password must be at least 6 characters.' };
    }

    const { data, error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, message: error.message };
    }

    recoveryModeActive = false;
    const profileRow = data.user ? await fetchProfileRow(client, data.user.id) : null;
    const mapped = mapToStoreUser(data.user, profileRow);
    const store = getStore();
    if (store) store.setCurrentUser(mapped);
    return { success: true, user: mapped };
  }

  async function updateProfile(updatedFields) {
    const client = getClient();
    const store = getStore();
    const localUpdated = store ? store.updateCurrentUserProfile(updatedFields) : null;
    if (!client) return localUpdated;

    try {
      const { data: userData } = await client.auth.getUser();
      if (!userData || !userData.user) return localUpdated;

      // Whitelist editable profile columns — never send role or id
      const allowedPatch = {};
      ['name', 'bio', 'branch', 'phone', 'roll', 'course', 'stream', 'college', 'skills', 'badges'].forEach((k) => {
        if (updatedFields[k] !== undefined) {
          allowedPatch[k] = updatedFields[k];
        }
      });

      if (Object.keys(allowedPatch).length > 0) {
        await client
          .from('profiles')
          .update(allowedPatch)
          .eq('id', userData.user.id);
      }

      return await syncSessionUser() || localUpdated;
    } catch (e) {
      return localUpdated;
    }
  }

  async function getRegisteredUsersCount() {
    const client = getClient();
    const store = getStore();
    if (!client) return store ? store.getUsers().length : 0;
    try {
      const { count, error } = await client
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      if (!error && typeof count === 'number') return count;
    } catch (e) {}
    return store ? store.getUsers().length : 0;
  }

  async function signOut() {
    const client = getClient();
    const store = getStore();
    if (client) {
      try {
        await client.auth.signOut();
      } catch (e) {
        console.warn('[Auth] signOut error:', e);
      }
    }
    initPromise = Promise.resolve(null);
    if (store) store.setCurrentUser(null);
    global.location.href = 'login.html';
  }

  global.Auth = {
    getClient,
    resetClient,
    isConfigured,
    isRecoveryMode,
    init,
    guardPage,
    onAuthChange,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    getRegisteredUsersCount,
    sanitizeRedirectTarget
  };
})(window);
