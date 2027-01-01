/**
 * CampusConnect Central Data & Store Management
 * Backed by Supabase PostgreSQL database (no application data stored in localStorage).
 * Only UI theme preference (`cc_theme`) remains in localStorage.
 */

const Store = (function () {
  const THEME_STORAGE_KEY = 'cc_theme';

  // Legacy app-data keys to remove from browsers migrating off localStorage
  const LEGACY_STORAGE_KEYS = [
    'approvedEvents',
    'pendingEvents',
    'cc_rejectedEvents',
    'cc_users',
    'cc_currentUser',
    'cc_bookings',
    'cc_notifications',
    'cc_reviews',
    'cc_squad_chats',
    'cc_checkins',
    'cc_live_questions',
    'cc_project_showcase',
    'cc_claimed_drops',
    'cc_saved_events'
  ];

  // --- In-Memory State (Hydrated from Supabase DB) ---
  const state = {
    currentUser: null,
    venues: [],
    approvedEvents: [],
    pendingEvents: [],
    rejectedEvents: [],
    bookings: [],
    savedEventIds: [],
    notifications: [],
    reviews: [],
    squadsByEvent: {},
    squadChats: {},
    checkins: {},
    liveQuestions: [],
    projectShowcase: [],
    claimedDrops: [],
    dbReady: false,
    dbError: null,
    lastSyncedUserId: null,
    publicSynced: false
  };

  let syncPromise = null;
  const changeListeners = new Set();

  // --- Crisp Stroke SVG Icon Library ---
  const ICONS = {
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
    lightbulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/><path d="M14 20h1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    cap: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    gamepad: '<line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="2"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    rotate: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    bookmark: '<path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    moreVertical: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>'
  };

  function icon(name, extraClass = '') {
    const svg = ICONS[name] || ICONS.compass;
    return `<svg class="cc-icon ${extraClass}" viewBox="0 0 24 24" aria-hidden="true">${svg}</svg>`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeHttpUrl(url) {
    const val = String(url || '').trim();
    if (!val) return false;
    return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val);
  }

  function isSafeImageSrc(url) {
    const val = String(url || '').trim();
    if (!val) return false;
    if (isSafeHttpUrl(val)) return true;
    // Allow compressed raster image data URLs only (never SVG/HTML)
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val);
  }

  function getLocalTodayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysStr(daysOffset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseEventDateTime(dateStr, timeStr, fallbackHour = 0, fallbackMin = 0) {
    const matchDate = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!matchDate) return null;
    const year = parseInt(matchDate[1], 10);
    const month = parseInt(matchDate[2], 10) - 1;
    const day = parseInt(matchDate[3], 10);
    let hour = fallbackHour;
    let minute = fallbackMin;

    const matchTime = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (matchTime) {
      hour = parseInt(matchTime[1], 10);
      minute = parseInt(matchTime[2], 10);
      const meridiem = (matchTime[3] || '').toUpperCase();
      if (meridiem === 'PM' && hour < 12) hour += 12;
      if (meridiem === 'AM' && hour === 12) hour = 0;
    }

    return new Date(year, month, day, hour, minute, 0, 0);
  }

  function hasEventStarted(evt) {
    if (!evt) return false;
    if (evt.isLiveNow === true) return true;
    const startDt = parseEventDateTime(evt.startDate, evt.time, 0, 0);
    if (!startDt) return false;
    return Date.now() >= startDt.getTime();
  }

  function isEventPast(evt) {
    if (!evt) return true;
    const end = evt.endDate || evt.startDate;
    if (!end) return false;
    return end < getLocalTodayStr();
  }

  function isRegistrationClosed(evt) {
    if (!evt) return true;
    return evt.spots <= 0 || isEventPast(evt) || hasEventStarted(evt);
  }

  function formatRelativeTime(iso) {
    if (!iso) return 'Recently';
    const ts = new Date(iso).getTime();
    if (Number.isNaN(ts)) return String(iso);
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
    return new Date(ts).toLocaleDateString();
  }

  // --- Row Mappers (DB snake_case <-> App camelCase) ---
  function mapEventRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      organizer: r.organizer,
      contact: r.contact,
      phone: r.phone,
      eventType: r.event_type,
      category: r.category,
      minGroupSize: r.min_group_size,
      maxGroupSize: r.max_group_size,
      groupRange: r.group_range,
      startDate: r.start_date,
      endDate: r.end_date,
      time: r.time,
      venue: r.venue,
      venueId: r.venue_id,
      capacity: r.capacity,
      spots: r.spots,
      rating: r.rating !== null && r.rating !== undefined ? Number(r.rating) : 5.0,
      reviewCount: r.review_count || 0,
      status: r.status,
      rejectionReason: r.rejection_reason || '',
      isLiveNow: Boolean(r.is_live_now),
      liveStageEndTime: r.live_stage_end_time || null,
      creatorId: r.creator_id || null,
      creatorEmail: r.creator_email || '',
      agenda: Array.isArray(r.agenda) ? r.agenda : [],
      highlights: Array.isArray(r.highlights) ? r.highlights : [],
      eligibility: r.eligibility || 'Open to all university students with a valid student ID.',
      rules: Array.isArray(r.rules) ? r.rules : [],
      prizes: r.prizes || '',
      registrationDeadline: r.registration_deadline || '',
      createdAt: r.created_at
    };
  }

  function mapVenueRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      aliasId: r.alias_id,
      name: r.name,
      code: r.code,
      iconName: r.icon_name || 'building',
      floor: r.floor,
      zone: r.zone,
      capacity: r.capacity,
      currentOccupancy: r.current_occupancy,
      liveEvent: r.live_event,
      activeEvent: r.active_event,
      activeEventId: r.active_event_id,
      amenities: Array.isArray(r.amenities) ? r.amenities : [],
      status: r.status,
      coords: { x: r.coord_x || 0, y: r.coord_y || 0 },
      directions: Array.isArray(r.directions) ? r.directions : [],
      walkMins: r.walk_mins || 3,
      description: r.description || ''
    };
  }

  function mapBookingRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      eventId: r.event_id,
      userId: r.user_id,
      eventTitle: r.event_title,
      eventCategory: r.event_category || 'tech',
      eventDate: r.event_date,
      eventEndDate: r.event_end_date,
      eventTime: r.event_time,
      venue: r.venue || 'Campus Main Ground',
      eventType: r.event_type || 'Solo',
      bookingType: r.booking_type || 'Solo',
      groupSize: r.group_size || 1,
      attendeeName: r.attendee_name,
      attendeeEmail: r.attendee_email,
      attendeePhone: r.attendee_phone || '',
      rollNumber: r.roll_number || 'N/A',
      branch: r.branch || '',
      course: r.course || '',
      collegeDetails: r.college_details || '',
      bookedAt: r.booked_at
    };
  }

  function mapNotificationRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      userId: r.user_id,
      title: r.title,
      message: r.message,
      link: r.link || '#',
      read: Boolean(r.is_read),
      time: formatRelativeTime(r.created_at),
      createdAt: r.created_at
    };
  }

  function mapReviewRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      eventId: r.event_id,
      eventTitle: r.event_title,
      userId: r.user_id,
      reviewerName: r.reviewer_name,
      reviewerBranch: r.reviewer_branch || 'General',
      rating: r.rating || 5,
      comment: r.comment,
      date: r.review_date || (r.created_at ? r.created_at.split('T')[0] : ''),
      photoUrl: r.photo_url || ''
    };
  }

  function mapSquadRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      eventId: r.event_id,
      eventTitle: r.event_title,
      name: r.name,
      leaderId: r.leader_id,
      leader: r.leader_name,
      leaderRole: r.leader_role,
      lookingFor: r.looking_for,
      contact: r.contact,
      members: Array.isArray(r.members) ? r.members : [],
      autoBooked: Boolean(r.auto_booked),
      createdAt: r.created_at
    };
  }

  function mapSquadMessageRow(r) {
    if (!r) return null;
    const dt = r.sent_at ? new Date(r.sent_at) : new Date();
    return {
      id: r.id,
      squadId: r.squad_id,
      squadName: r.squad_name,
      userId: r.user_id,
      sender: r.sender,
      role: r.role || 'Member',
      message: r.message,
      time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAt: r.sent_at
    };
  }

  function mapLiveQuestionRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      eventId: r.event_id,
      userId: r.user_id,
      author: r.author,
      question: r.question,
      upvotes: r.upvotes || 0,
      answered: Boolean(r.answered),
      createdAt: r.created_at
    };
  }

  function mapProjectRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      eventId: r.event_id,
      userId: r.user_id,
      squadName: r.squad_name,
      title: r.title,
      tags: Array.isArray(r.tags) ? r.tags : [],
      votes: r.votes || 0,
      repo: r.repo,
      createdAt: r.created_at
    };
  }

  // --- Supabase Client Access ---
  function getDb() {
    if (typeof window !== 'undefined' && window.Auth && typeof window.Auth.getClient === 'function') {
      return window.Auth.getClient();
    }
    return null;
  }

  function notifyChange(scope = 'all') {
    changeListeners.forEach((cb) => {
      try {
        cb(scope);
      } catch (e) {
        console.error('[Store] listener error:', e);
      }
    });
  }

  function onChange(cb) {
    if (typeof cb === 'function') changeListeners.add(cb);
    return () => changeListeners.delete(cb);
  }

  function cleanupLegacyLocalStorage() {
    try {
      LEGACY_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('cc_teams_')) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      // Ignore storage access restrictions
    }
  }

  // --- Database Synchronization ---
  async function syncPublic(client) {
    const [eventsRes, venuesRes, reviewsRes, notifRes] = await Promise.all([
      client.from('events').select('*').eq('status', 'approved').order('start_date', { ascending: true }),
      client.from('venues').select('*').order('sort_order', { ascending: true }),
      client.from('reviews').select('*').order('created_at', { ascending: false }),
      client.from('notifications').select('*').is('user_id', null).order('created_at', { ascending: false }).limit(15)
    ]);

    if (eventsRes.error) throw eventsRes.error;
    if (venuesRes.error) throw venuesRes.error;
    if (reviewsRes.error) throw reviewsRes.error;

    state.approvedEvents = (eventsRes.data || []).map(mapEventRow);
    state.venues = (venuesRes.data || []).map(mapVenueRow);
    state.reviews = (reviewsRes.data || []).map(mapReviewRow);
    if (!notifRes.error && !state.currentUser) {
      state.notifications = (notifRes.data || []).map(mapNotificationRow);
    }
    state.publicSynced = true;
  }

  async function syncUserData(client, user) {
    if (!user || !user.id) {
      state.pendingEvents = [];
      state.rejectedEvents = [];
      state.bookings = [];
      state.savedEventIds = [];
      state.squadsByEvent = {};
      state.checkins = {};
      state.liveQuestions = [];
      state.projectShowcase = [];
      state.claimedDrops = [];
      state.lastSyncedUserId = null;
      return;
    }

    const isAdmin = user.role === 'admin';

    const pendingReq = isAdmin
      ? client.from('events').select('*').eq('status', 'pending').order('created_at', { ascending: false })
      : client.from('events').select('*').eq('status', 'pending').eq('creator_id', user.id).order('created_at', { ascending: false });

    const rejectedReq = isAdmin
      ? client.from('events').select('*').eq('status', 'rejected').order('created_at', { ascending: false })
      : client.from('events').select('*').eq('status', 'rejected').eq('creator_id', user.id).order('created_at', { ascending: false });

    const bookingsReq = isAdmin
      ? client.from('bookings').select('*').order('booked_at', { ascending: false })
      : client.from('bookings').select('*').eq('user_id', user.id).order('booked_at', { ascending: false });

    const requests = [
      pendingReq,
      rejectedReq,
      bookingsReq,
      client.from('saved_events').select('event_id').eq('user_id', user.id),
      client.from('notifications').select('*').or(`user_id.eq.${user.id},user_id.is.null`).order('created_at', { ascending: false }).limit(25),
      client.from('squads').select('*').order('created_at', { ascending: true }),
      client.from('live_questions').select('*').order('upvotes', { ascending: false }),
      client.from('project_showcase').select('*').order('votes', { ascending: false }),
      client.from('claimed_drops').select('code').eq('user_id', user.id)
    ];

    if (isAdmin) {
      requests.push(client.from('checkins').select('*'));
    }

    const [
      pendingRes,
      rejectedRes,
      bookingsRes,
      savedRes,
      notifRes,
      squadsRes,
      questionsRes,
      projectsRes,
      dropsRes,
      checkinsRes
    ] = await Promise.all(requests);

    if (!pendingRes.error) state.pendingEvents = (pendingRes.data || []).map(mapEventRow);
    if (!rejectedRes.error) state.rejectedEvents = (rejectedRes.data || []).map(mapEventRow);
    if (!bookingsRes.error) state.bookings = (bookingsRes.data || []).map(mapBookingRow);
    if (!savedRes.error) state.savedEventIds = (savedRes.data || []).map((r) => r.event_id);
    if (!notifRes.error) state.notifications = (notifRes.data || []).map(mapNotificationRow);

    if (!squadsRes.error) {
      const grouped = {};
      (squadsRes.data || []).map(mapSquadRow).forEach((sq) => {
        if (!grouped[sq.eventId]) grouped[sq.eventId] = [];
        grouped[sq.eventId].push(sq);
      });
      state.squadsByEvent = grouped;
    }

    if (!questionsRes.error) state.liveQuestions = (questionsRes.data || []).map(mapLiveQuestionRow);
    if (!projectsRes.error) state.projectShowcase = (projectsRes.data || []).map(mapProjectRow);
    if (!dropsRes.error) state.claimedDrops = (dropsRes.data || []).map((r) => r.code);

    if (isAdmin && checkinsRes && !checkinsRes.error) {
      const map = {};
      (checkinsRes.data || []).forEach((row) => {
        map[row.ticket_id] = {
          time: row.checked_in_time,
          date: row.checked_in_date,
          verifiedBy: row.verified_by,
          checkedInAt: row.checked_in_at
        };
      });
      state.checkins = map;
    }

    state.lastSyncedUserId = user.id;
  }

  async function syncFromDb(userOverride = undefined) {
    const client = getDb();
    if (!client) {
      state.dbError = 'Supabase is not configured.';
      return false;
    }

    if (userOverride !== undefined) {
      state.currentUser = userOverride;
    }

    if (syncPromise) {
      try {
        await syncPromise;
      } catch (e) {}
    }

    syncPromise = (async () => {
      try {
        await syncPublic(client);
        await syncUserData(client, state.currentUser);
        state.dbReady = true;
        state.dbError = null;
        notifyChange('sync');
        refreshNotificationWidgetFull();
        return true;
      } catch (err) {
        console.error('[Store] Database sync error:', err);
        state.dbError = err && err.message ? err.message : 'Unable to connect to database.';
        return false;
      } finally {
        syncPromise = null;
      }
    })();

    return syncPromise;
  }

  async function ready() {
    if (syncPromise) {
      await syncPromise;
      return state.dbReady;
    }
    if (!state.publicSynced) {
      return await syncFromDb();
    }
    return state.dbReady;
  }

  function isDbReady() {
    return state.dbReady;
  }

  function getDbError() {
    return state.dbError;
  }

  function init() {
    cleanupLegacyLocalStorage();
    applyTheme(getTheme());
  }

  // --- Theme (UI Preference — kept in localStorage) ---
  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  }

  function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', normalized);
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch (e) {}
    updateThemeButtons(normalized);
    return normalized;
  }

  function updateThemeButtons(theme) {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isDark = theme === 'dark';
      const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
      if (btn.hasAttribute('data-icon-only')) {
        btn.innerHTML = icon(isDark ? 'sun' : 'moon', 'cc-icon-sm');
      } else {
        btn.innerHTML = `${icon(isDark ? 'sun' : 'moon', 'cc-icon-sm')}<span>${isDark ? 'Light Mode' : 'Dark Mode'}</span>`;
      }
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(`Switched to ${next} mode.`, 'info');
    return next;
  }

  // --- Event Bookmarks (Supabase: public.saved_events) & Share Links ---
  function getSavedEventIds() {
    return state.savedEventIds.slice();
  }

  function isEventSaved(eventId) {
    if (!eventId) return false;
    return state.savedEventIds.includes(eventId);
  }

  async function toggleSavedEvent(eventId) {
    if (!eventId) return { saved: false, count: state.savedEventIds.length };
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      return {
        saved: false,
        requiresAuth: true,
        count: state.savedEventIds.length,
        message: 'Please sign in to bookmark events.'
      };
    }

    const currentlySaved = state.savedEventIds.includes(eventId);
    if (currentlySaved) {
      const { error } = await client
        .from('saved_events')
        .delete()
        .eq('user_id', user.id)
        .eq('event_id', eventId);
      if (error) {
        return { saved: true, count: state.savedEventIds.length, error: error.message };
      }
      state.savedEventIds = state.savedEventIds.filter((id) => id !== eventId);
      refreshSidebarSavedBadge();
      notifyChange('saved');
      return { saved: false, count: state.savedEventIds.length };
    } else {
      const { error } = await client
        .from('saved_events')
        .insert({ user_id: user.id, event_id: eventId });
      if (error) {
        return { saved: false, count: state.savedEventIds.length, error: error.message };
      }
      state.savedEventIds = Array.from(new Set([...state.savedEventIds, eventId]));
      refreshSidebarSavedBadge();
      notifyChange('saved');
      return { saved: true, count: state.savedEventIds.length };
    }
  }

  function getSavedEvents() {
    const ids = new Set(state.savedEventIds);
    return state.approvedEvents.filter((evt) => ids.has(evt.id));
  }

  async function shareEvent(eventIndex, eventTitle = 'CampusConnect Event') {
    const shareUrl = typeof window !== 'undefined'
      ? new URL(`book.html?event=${encodeURIComponent(eventIndex)}`, window.location.href).href
      : `book.html?event=${eventIndex}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: eventTitle,
          text: `Check out "${eventTitle}" on CampusConnect`,
          url: shareUrl
        });
        return { shared: true, method: 'native' };
      } catch (e) {
        if (e && e.name === 'AbortError') return { shared: false, method: 'cancelled' };
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Event link copied to clipboard.', 'success');
        return { shared: true, method: 'clipboard', url: shareUrl };
      }
    } catch (e) {}

    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Event link copied to clipboard.', 'success');
      } catch (err) {
        showToast(`Share URL: ${shareUrl}`, 'info');
      }
      ta.remove();
    }
    return { shared: true, method: 'fallback', url: shareUrl };
  }

  // --- Auth State Cache (Source of Truth: Supabase Auth + public.profiles) ---
  function getCurrentUser() {
    return state.currentUser;
  }

  function setCurrentUser(user) {
    state.currentUser = user || null;
  }

  function updateCurrentUserProfile(updatedFields) {
    if (!state.currentUser) return null;
    state.currentUser = { ...state.currentUser, ...updatedFields };
    return state.currentUser;
  }

  function getUsers() {
    return state.currentUser ? [state.currentUser] : [];
  }

  function logout() {
    if (typeof window !== 'undefined' && window.Auth && typeof window.Auth.signOut === 'function') {
      return window.Auth.signOut();
    }
    state.currentUser = null;
    window.location.href = 'login.html';
  }

  // --- Venue & Map APIs (Supabase: public.venues) ---
  function getCampusVenues() {
    return state.venues;
  }

  function getVenueById(id) {
    if (!id) return null;
    return state.venues.find((v) => v.id === id || v.aliasId === id || v.code === id) || null;
  }

  // --- Events APIs (Supabase: public.events) ---
  function getApprovedEvents() {
    return state.approvedEvents;
  }

  function getPendingEvents() {
    return state.pendingEvents;
  }

  function getRejectedEvents() {
    return state.rejectedEvents;
  }

  function getEventById(id) {
    if (!id) return null;
    return (
      state.approvedEvents.find((e) => e.id === id) ||
      state.pendingEvents.find((e) => e.id === id) ||
      state.rejectedEvents.find((e) => e.id === id) ||
      null
    );
  }

  function getGoogleCalendarUrl(evt) {
    if (!evt) return 'https://calendar.google.com/calendar/render?action=TEMPLATE';
    const startRaw = (evt.startDate || evt.eventDate || getLocalTodayStr()).replace(/-/g, '');
    const endRaw = (evt.endDate || evt.startDate || evt.eventDate || getLocalTodayStr()).replace(/-/g, '');
    const parseTime24 = (timeStr, fallbackHour, fallbackMin) => {
      const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (!m) return { h: fallbackHour, min: fallbackMin };
      let h = parseInt(m[1], 10);
      const min = parseInt(m[2], 10);
      const mer = (m[3] || '').toUpperCase();
      if (mer === 'PM' && h < 12) h += 12;
      if (mer === 'AM' && h === 12) h = 0;
      return { h, min };
    };
    const st = parseTime24(evt.time || evt.eventTime, 10, 0);
    const enH = Math.min(23, st.h + 2);
    const pad2 = (n) => String(n).padStart(2, '0');
    const gStart = `${startRaw}T${pad2(st.h)}${pad2(st.min)}00`;
    const gEnd = `${endRaw}T${pad2(enH)}${pad2(st.min)}00`;
    const title = encodeURIComponent(evt.title || evt.eventTitle || 'Campus Event');
    const details = encodeURIComponent(evt.description || 'Booked via CampusConnect');
    const loc = encodeURIComponent(evt.venue || 'Campus');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${gStart}/${gEnd}&details=${details}&location=${loc}`;
  }

  function validateEventPitch(eventData) {
    const title = String(eventData.title || '').trim();
    const description = String(eventData.description || '').trim();
    const venue = String(eventData.venue || '').trim();
    const organizer = String(eventData.organizer || '').trim();
    const contact = String(eventData.contact || '').trim();
    const rawPhone = String(eventData.phone || '').replace(/[\s\-()+]/g, '');
    const startDate = String(eventData.startDate || '').trim();
    const endDate = String(eventData.endDate || startDate).trim();
    const todayStr = getLocalTodayStr();
    const cap = parseInt(eventData.capacity, 10);
    const eventType = eventData.eventType === 'Group' ? 'Group' : 'Solo';
    const minGroupSize = eventType === 'Group' ? parseInt(eventData.minGroupSize, 10) : 1;
    const maxGroupSize = eventType === 'Group' ? parseInt(eventData.maxGroupSize, 10) : 1;

    if (title.length < 4 || title.length > 120) {
      return { valid: false, message: 'Event title must be between 4 and 120 characters.' };
    }
    if (description.length < 15) {
      return { valid: false, message: 'Please provide an event description of at least 15 characters.' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      return { valid: false, message: 'Please choose valid start and end dates.' };
    }
    if (startDate < todayStr) {
      return { valid: false, message: 'Start date cannot be in the past.' };
    }
    if (endDate < startDate) {
      return { valid: false, message: 'End date cannot be earlier than start date.' };
    }
    const daySpan = Math.round((new Date(endDate + 'T00:00:00') - new Date(startDate + 'T00:00:00')) / 86400000);
    if (daySpan > 30) {
      return { valid: false, message: 'Event duration cannot exceed 30 days.' };
    }
    if (venue.length < 3) {
      return { valid: false, message: 'Please specify a valid venue (at least 3 characters).' };
    }
    if (!Number.isFinite(cap) || cap < 5 || cap > 1000) {
      return { valid: false, message: 'Attendee capacity must be between 5 and 1000.' };
    }
    if (eventType === 'Group') {
      if (!Number.isFinite(minGroupSize) || !Number.isFinite(maxGroupSize) || minGroupSize < 2 || maxGroupSize > 20) {
        return { valid: false, message: 'Group size limits must be between 2 and 20 members.' };
      }
      if (maxGroupSize < minGroupSize) {
        return { valid: false, message: 'Maximum team size must be greater than or equal to minimum size.' };
      }
      if (maxGroupSize > cap) {
        return { valid: false, message: 'Maximum team size cannot exceed total event capacity.' };
      }
    }
    if (organizer.length < 2) {
      return { valid: false, message: 'Please enter a valid club or organizer name.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return { valid: false, message: 'Please enter a valid official contact email address.' };
    }
    if (!/^\d{10,12}$/.test(rawPhone)) {
      return { valid: false, message: 'Please enter a valid 10-digit contact phone number.' };
    }

    const activePool = [...state.approvedEvents, ...state.pendingEvents].filter((e) => !isEventPast(e));
    const dupTitle = activePool.find((e) => (e.title || '').trim().toLowerCase() === title.toLowerCase());
    if (dupTitle) {
      return { valid: false, message: `An active or pending event titled "${dupTitle.title}" already exists.` };
    }

    const conflict = checkVenueConflict(venue, startDate, endDate);
    if (conflict) {
      return { valid: false, message: `Venue "${venue}" is already booked for "${conflict.title}" (${conflict.startDate} to ${conflict.endDate}).` };
    }

    return { valid: true };
  }

  function checkVenueConflict(venueName, startDateStr, endDateStr) {
    const vNorm = String(venueName || '').trim().toLowerCase();
    if (!vNorm || !startDateStr) return null;
    const end = endDateStr || startDateStr;
    const activePool = [...state.approvedEvents, ...state.pendingEvents].filter((e) => !isEventPast(e));
    return activePool.find((evt) => {
      const evVenue = String(evt.venue || '').trim().toLowerCase();
      if (!evVenue) return false;
      const venueMatches = evVenue === vNorm || evVenue.includes(vNorm) || vNorm.includes(evVenue);
      if (!venueMatches) return false;
      const evStart = evt.startDate;
      const evEnd = evt.endDate || evt.startDate;
      return startDateStr <= evEnd && end >= evStart;
    }) || null;
  }

  async function pitchEvent(eventData) {
    const validation = validateEventPitch(eventData);
    if (!validation.valid) {
      throw new Error(validation.message);
    }

    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      throw new Error('Please sign in to submit an event pitch.');
    }

    const cap = parseInt(eventData.capacity, 10) || 30;
    const eventType = eventData.eventType === 'Group' ? 'Group' : 'Solo';
    const minG = eventType === 'Group' ? (parseInt(eventData.minGroupSize, 10) || 2) : 1;
    const maxG = eventType === 'Group' ? (parseInt(eventData.maxGroupSize, 10) || 5) : 1;
    const newId = 'evt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);

    const payload = {
      id: newId,
      title: String(eventData.title).trim(),
      description: String(eventData.description).trim(),
      organizer: String(eventData.organizer).trim(),
      contact: String(eventData.contact).trim(),
      phone: String(eventData.phone).trim(),
      event_type: eventType,
      category: eventData.category || 'tech',
      min_group_size: minG,
      max_group_size: maxG,
      group_range: eventType === 'Group' ? `${minG}-${maxG}` : '1-1',
      start_date: eventData.startDate,
      end_date: eventData.endDate || eventData.startDate,
      time: eventData.time || '10:00 AM',
      venue: String(eventData.venue || 'Campus Venue TBD').trim(),
      venue_id: eventData.venueId || 'cs_complex',
      capacity: cap,
      spots: cap,
      rating: 5.0,
      review_count: 0,
      status: 'pending',
      is_live_now: false,
      creator_id: user.id,
      creator_email: user.email
    };

    const { data, error } = await client.from('events').insert(payload).select().single();
    if (error) {
      throw new Error(error.message);
    }

    const created = mapEventRow(data);
    state.pendingEvents.unshift(created);

    await addNotification({
      title: 'Event Pitch Submitted',
      message: `"${created.title}" is awaiting Admin review.`,
      link: 'my_events.html'
    });

    notifyChange('events');
    return created;
  }

  async function approveEvent(indexOrId) {
    const evt = typeof indexOrId === 'string'
      ? state.pendingEvents.find((e) => e.id === indexOrId)
      : state.pendingEvents[indexOrId];
    if (!evt) return { success: false, message: 'Pending event not found.' };

    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { data, error } = await client
      .from('events')
      .update({ status: 'approved', spots: evt.capacity })
      .eq('id', evt.id)
      .select()
      .single();

    if (error) {
      return { success: false, message: error.message };
    }

    const approved = mapEventRow(data);
    state.pendingEvents = state.pendingEvents.filter((e) => e.id !== evt.id);
    state.approvedEvents.push(approved);
    state.approvedEvents.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));

    await addNotification({
      title: 'Event Approved',
      message: `"${approved.title}" is now published on the campus catalog.`,
      link: 'index.html'
    });

    notifyChange('events');
    return { success: true, event: approved };
  }

  async function rejectEvent(indexOrId, reason = 'Not aligned with schedule.') {
    const evt = typeof indexOrId === 'string'
      ? state.pendingEvents.find((e) => e.id === indexOrId)
      : state.pendingEvents[indexOrId];
    if (!evt) return { success: false, message: 'Pending event not found.' };

    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { data, error } = await client
      .from('events')
      .update({ status: 'rejected', rejection_reason: reason })
      .eq('id', evt.id)
      .select()
      .single();

    if (error) {
      return { success: false, message: error.message };
    }

    const rejected = mapEventRow(data);
    state.pendingEvents = state.pendingEvents.filter((e) => e.id !== evt.id);
    state.rejectedEvents.unshift(rejected);

    await addNotification({
      title: 'Pitch Update',
      message: `"${rejected.title}" review note: ${reason}`,
      link: 'my_events.html'
    });

    notifyChange('events');
    return { success: true, event: rejected };
  }

  async function deleteApprovedEvent(indexOrId) {
    const evt = typeof indexOrId === 'string'
      ? state.approvedEvents.find((e) => e.id === indexOrId)
      : state.approvedEvents[indexOrId];
    if (!evt) return { success: false, message: 'Event not found.' };

    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { error } = await client.from('events').delete().eq('id', evt.id);
    if (error) {
      return { success: false, message: error.message };
    }

    state.approvedEvents = state.approvedEvents.filter((e) => e.id !== evt.id);
    state.bookings = state.bookings.filter((b) => b.eventId !== evt.id);
    notifyChange('events');
    return { success: true };
  }

  // --- Bookings APIs (Supabase RPCs: create_booking, cancel_booking) ---
  function getBookings() {
    return state.bookings;
  }

  function getUserBookings(email) {
    if (!email) return state.bookings;
    const norm = email.toLowerCase();
    const user = getCurrentUser();
    return state.bookings.filter((b) => {
      if (user && b.userId && b.userId === user.id) return true;
      return (b.attendeeEmail || '').toLowerCase() === norm;
    });
  }

  async function bookEvent(eventIndexOrId, details) {
    const event = typeof eventIndexOrId === 'string'
      ? state.approvedEvents.find((e) => e.id === eventIndexOrId)
      : state.approvedEvents[eventIndexOrId];
    if (!event) {
      return { success: false, message: 'Event not found.' };
    }
    if (isEventPast(event)) {
      return { success: false, message: 'Registration is closed because this event has already ended.' };
    }
    if (hasEventStarted(event)) {
      return { success: false, message: 'Registration is closed because this event has already started.' };
    }

    const client = getDb();
    if (!client) {
      return { success: false, message: 'Database connection unavailable.' };
    }

    const groupCount = parseInt(details.groupSize, 10) || 1;
    const { data, error } = await client.rpc('create_booking', {
      p_event_id: event.id,
      p_name: details.name || '',
      p_email: details.email || '',
      p_phone: details.phone || '',
      p_roll_number: details.rollNumber || details.roll || 'N/A',
      p_branch: details.branch || '',
      p_course: details.course || '',
      p_college_details: details.collegeDetails || '',
      p_booking_type: details.bookingType || event.eventType || 'Solo',
      p_group_size: groupCount
    });

    if (error) {
      return { success: false, message: error.message };
    }
    if (!data || !data.success) {
      return { success: false, message: (data && data.message) || 'Could not complete reservation.' };
    }

    const booking = mapBookingRow(data.booking);
    state.bookings.unshift(booking);
    if (typeof data.remainingSpots === 'number') {
      event.spots = data.remainingSpots;
    }

    // Refresh notifications quietly so top-bar badge reflects DB notification
    await refreshNotificationsFromDb();
    notifyChange('bookings');

    return { success: true, booking, ticketId: data.ticketId };
  }

  async function cancelBooking(bookingId) {
    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const existing = state.bookings.find((b) => b.id === bookingId);
    const { data, error } = await client.rpc('cancel_booking', {
      p_booking_id: bookingId
    });

    if (error) {
      return { success: false, message: error.message };
    }
    if (!data || !data.success) {
      return { success: false, message: (data && data.message) || 'Could not cancel booking.' };
    }

    state.bookings = state.bookings.filter((b) => b.id !== bookingId);
    if (existing) {
      const evt = state.approvedEvents.find((e) => e.id === existing.eventId);
      if (evt) {
        evt.spots = Math.min(evt.capacity, evt.spots + (existing.groupSize || 1));
      }
    }
    await refreshNotificationsFromDb();
    notifyChange('bookings');

    return { success: true, message: data.message || 'Booking successfully canceled.' };
  }

  // --- Skill Matchmaking Engine ---
  function calculateSynergyScore(userSkills = [], lookingForText = '') {
    const userSkillsArr = Array.isArray(userSkills) ? userSkills : [];
    const normalizedUser = userSkillsArr.map((s) => String(s).toLowerCase().trim());
    const lookingLower = (lookingForText || '').toLowerCase();

    let score = 55;
    const matchedSkills = [];

    const keyCategories = {
      frontend: ['react', 'vue', 'html', 'css', 'ui', 'ux', 'figma', 'frontend', 'tailwind', 'ui/ux design'],
      backend: ['node', 'node.js', 'python', 'django', 'fastapi', 'sql', 'database', 'backend', 'api'],
      ai: ['pytorch', 'tensorflow', 'machine learning', 'llm', 'ml', 'nlp', 'data', 'rag', 'ai'],
      design: ['figma', 'ui', 'ux', 'design', 'adobe', 'wireframe', 'prototyping', 'ui/ux design'],
      pitch: ['presentation', 'pitch', 'leadership', 'management', 'teamwork']
    };

    normalizedUser.forEach((skill) => {
      if (lookingLower.includes(skill)) {
        score += 14;
        matchedSkills.push(skill);
      }
    });

    let userPillars = 0;
    Object.values(keyCategories).forEach((cat) => {
      if (cat.some((k) => normalizedUser.some((u) => u.includes(k) || k.includes(u)))) userPillars++;
    });

    score += userPillars * 5;
    score = Math.min(98, Math.max(50, score));

    const breakdown = {
      frontend: normalizedUser.some((s) => keyCategories.frontend.some((k) => s.includes(k))) ? 90 : 35,
      backend: normalizedUser.some((s) => keyCategories.backend.some((k) => s.includes(k))) ? 85 : 30,
      ai: normalizedUser.some((s) => keyCategories.ai.some((k) => s.includes(k))) ? 95 : 25,
      design: normalizedUser.some((s) => keyCategories.design.some((k) => s.includes(k))) ? 88 : 40,
      pitch: 75
    };

    const badge = score >= 90 ? 'Strong Match' : (score >= 75 ? 'Good Fit' : 'Complementary');

    return {
      score,
      badge,
      matchedSkills,
      breakdown,
      radarCoverage: breakdown
    };
  }

  // --- Academic Clash Checker & Pitch Templates ---
  function checkAcademicClashes(startDateStr, endDateStr) {
    const examWindows = [
      { name: 'Midterm Examination Week', start: addDaysStr(21), end: addDaysStr(27) },
      { name: 'Semester End Finals', start: addDaysStr(45), end: addDaysStr(52) }
    ];

    const clashes = [];
    for (const win of examWindows) {
      if (
        (startDateStr >= win.start && startDateStr <= win.end) ||
        (endDateStr >= win.start && endDateStr <= win.end) ||
        (startDateStr <= win.start && endDateStr >= win.end)
      ) {
        clashes.push({
          title: win.name,
          windowName: win.name,
          start: win.start,
          end: win.end,
          level: 'High Risk',
          warning: `Dates overlap with ${win.name} (${win.start} to ${win.end}). Attendance may be impacted.`
        });
      }
    }

    clashes.clash = clashes.length > 0;
    clashes.level = clashes.length > 0 ? 'High Risk' : 'Safe';
    clashes.warning = clashes.length > 0 ? clashes[0].warning : 'No university exam window clashes detected.';
    return clashes;
  }

  function generateAIPitchIdea(keyword, category) {
    const templates = {
      tech: {
        title: `${keyword ? keyword + ' ' : ''}Campus HackSprint 2026`,
        description: `A 24-hour student hackathon focused on applied web and machine learning systems, including mentor office hours and project demos.`,
        suggestedCapacity: 80,
        time: '10:00 AM',
        venue: 'Turing Innovation & AI Complex',
        agenda: 'Hour 0-2: Kickoff & Team Formation | Hour 2-18: Build Sprint | Hour 18-24: Demos & Judging'
      },
      cultural: {
        title: `${keyword ? keyword + ' ' : ''}Campus Rhythm & Arts Night`,
        description: `An evening showcase featuring live student bands, acoustic sessions, and visual arts installations at the Amphitheatre.`,
        suggestedCapacity: 200,
        time: '05:30 PM',
        venue: 'Grand University Amphitheatre',
        agenda: '05:30 PM: Opening Sets | 07:00 PM: Battle of Bands | 09:30 PM: Closing Finale'
      },
      sports: {
        title: `${keyword ? keyword + ' ' : ''}Inter-Department Cup`,
        description: `Knockout tournament between university departments with certified referees, scoreboard tracking, and hydration stations.`,
        suggestedCapacity: 120,
        time: '09:00 AM',
        venue: 'University Athletics Field & Arena',
        agenda: '09:00 AM: Group Knockouts | 02:00 PM: Semi-Finals | 04:30 PM: Final Match'
      },
      workshop: {
        title: `${keyword ? keyword + ' ' : ''}Engineering Masterclass`,
        description: `A hands-on practical workshop covering system architecture, deployment pipelines, and live code reviews.`,
        suggestedCapacity: 50,
        time: '02:00 PM',
        venue: 'Computing Complex Lab 4',
        agenda: 'Part 1: Core Concepts | Part 2: Guided Lab | Part 3: Q&A'
      },
      gaming: {
        title: `${keyword ? keyword + ' ' : ''}Campus Esports Tournament`,
        description: `Double-elimination collegiate LAN tournament hosted in the Esports Arena with live bracket updates.`,
        suggestedCapacity: 64,
        time: '01:00 PM',
        venue: 'Esports Arena & Cyber Center',
        agenda: '01:00 PM: Check-in | 02:30 PM: Quarter-Finals | 06:00 PM: Grand Finals'
      }
    };

    return templates[category] || templates.tech;
  }

  // --- Squads APIs (Supabase: public.squads & RPC join_squad) ---
  function getEventSquads(eventId) {
    if (!eventId) return [];
    return state.squadsByEvent[eventId] || [];
  }

  async function loadEventSquads(eventId) {
    const client = getDb();
    if (!client || !eventId) return getEventSquads(eventId);
    const { data, error } = await client
      .from('squads')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true });
    if (!error) {
      state.squadsByEvent[eventId] = (data || []).map(mapSquadRow);
    }
    return getEventSquads(eventId);
  }

  async function createSquad(eventId, squadData) {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      return { success: false, message: 'Please sign in to create a squad.' };
    }

    const evt = getEventById(eventId);
    if (!evt) return { success: false, message: 'Event not found.' };

    const leaderName = user.name || 'Student Lead';
    const leaderRole = String(squadData.leaderRole || 'Lead').trim();
    const name = String(squadData.name || '').trim();
    const newId = 'sqd-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);

    const payload = {
      id: newId,
      event_id: evt.id,
      event_title: evt.title,
      name,
      leader_id: user.id,
      leader_name: leaderName,
      leader_role: leaderRole,
      looking_for: String(squadData.lookingFor || '').trim(),
      contact: String(squadData.contact || user.email || '').trim(),
      members: [{ name: leaderName, role: leaderRole, userId: user.id }],
      auto_booked: false
    };

    const { data, error } = await client.from('squads').insert(payload).select().single();
    if (error) {
      if (error.code === '23505') {
        return { success: false, message: `A squad named "${name}" already exists for this event.` };
      }
      return { success: false, message: error.message };
    }

    const created = mapSquadRow(data);
    if (!state.squadsByEvent[evt.id]) state.squadsByEvent[evt.id] = [];
    state.squadsByEvent[evt.id].push(created);
    notifyChange('squads');
    return { success: true, squad: created };
  }

  async function joinSquad(squadId, memberName, memberRole) {
    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { data, error } = await client.rpc('join_squad', {
      p_squad_id: squadId,
      p_member_name: memberName,
      p_member_role: memberRole
    });

    if (error) return { success: false, message: error.message };
    if (!data || !data.success) {
      return { success: false, message: (data && data.message) || 'Could not join squad.' };
    }

    const updated = mapSquadRow(data.squad);
    const list = state.squadsByEvent[updated.eventId] || [];
    const idx = list.findIndex((s) => s.id === updated.id);
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.push(updated);
    }
    state.squadsByEvent[updated.eventId] = list;
    notifyChange('squads');

    return {
      success: true,
      squad: updated,
      shouldAutoBook: Boolean(data.shouldAutoBook)
    };
  }

  // --- Squad Chat APIs (Supabase: public.squad_messages) ---
  function getSquadMessages(squadName) {
    return state.squadChats[squadName] || [];
  }

  async function loadSquadMessages(squadName) {
    const client = getDb();
    if (!client || !squadName) return getSquadMessages(squadName);

    const { data, error } = await client
      .from('squad_messages')
      .select('*')
      .eq('squad_name', squadName)
      .order('sent_at', { ascending: true })
      .limit(100);

    if (!error) {
      state.squadChats[squadName] = (data || []).map(mapSquadMessageRow);
    }
    return state.squadChats[squadName] || [];
  }

  async function postSquadMessage(squadName, sender, role, message, squadId = null) {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      return { success: false, message: 'Please sign in to send messages.' };
    }

    const payload = {
      squad_id: squadId || null,
      squad_name: squadName,
      user_id: user.id,
      sender: sender || user.name || 'Student',
      role: role || user.branch || 'Member',
      message: String(message || '').trim()
    };

    const { data, error } = await client.from('squad_messages').insert(payload).select().single();
    if (error) {
      return { success: false, message: error.message };
    }

    const mapped = mapSquadMessageRow(data);
    if (!state.squadChats[squadName]) state.squadChats[squadName] = [];
    state.squadChats[squadName].push(mapped);
    return { success: true, messages: state.squadChats[squadName] };
  }

  // --- Live Hub APIs (Supabase: live_questions, project_showcase, claimed_drops) ---
  function getLiveQuestions() {
    return state.liveQuestions;
  }

  async function submitLiveQuestion(author, text, eventId = 'evt-1') {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) return state.liveQuestions;

    const payload = {
      id: 'q-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      event_id: eventId,
      user_id: user.id,
      author: author || user.name || 'Attendee',
      question: String(text || '').trim(),
      upvotes: 1,
      answered: false
    };

    const { data, error } = await client.from('live_questions').insert(payload).select().single();
    if (error) {
      showToast(error.message, 'error');
      return state.liveQuestions;
    }

    state.liveQuestions.unshift(mapLiveQuestionRow(data));
    return state.liveQuestions;
  }

  async function upvoteLiveQuestion(id) {
    const client = getDb();
    if (!client) return state.liveQuestions;

    const { data, error } = await client.rpc('upvote_live_question', { p_id: id });
    if (error || !data || !data.success) {
      showToast((error && error.message) || (data && data.message) || 'Could not upvote.', 'error');
      return state.liveQuestions;
    }

    const q = state.liveQuestions.find((item) => item.id === id);
    if (q) q.upvotes = data.upvotes;
    return state.liveQuestions;
  }

  function getProjectShowcase() {
    return state.projectShowcase;
  }

  async function submitProject(data, eventId = 'evt-1') {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) return state.projectShowcase;

    const payload = {
      id: 'proj-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      event_id: eventId,
      user_id: user.id,
      squad_name: String(data.squadName || '').trim(),
      title: String(data.title || '').trim(),
      tags: Array.isArray(data.tags) && data.tags.length ? data.tags : ['Web', 'AI'],
      votes: 1,
      repo: String(data.repo || 'https://github.com').trim()
    };

    const { data: row, error } = await client.from('project_showcase').insert(payload).select().single();
    if (error) {
      showToast(error.message, 'error');
      return state.projectShowcase;
    }

    state.projectShowcase.unshift(mapProjectRow(row));
    return state.projectShowcase;
  }

  async function voteProject(id) {
    const client = getDb();
    if (!client) return state.projectShowcase;

    const { data, error } = await client.rpc('vote_project', { p_id: id });
    if (error || !data || !data.success) {
      showToast((error && error.message) || (data && data.message) || 'Could not vote.', 'error');
      return state.projectShowcase;
    }

    const proj = state.projectShowcase.find((p) => p.id === id);
    if (proj) proj.votes = data.votes;
    return state.projectShowcase;
  }

  function getClaimedDrops() {
    return state.claimedDrops;
  }

  async function claimSecretDrop(code) {
    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { data, error } = await client.rpc('claim_secret_drop', { p_code: code });
    if (error) return { success: false, message: error.message };
    if (!data || !data.success) {
      return { success: false, message: (data && data.message) || 'Invalid attendance badge code.' };
    }

    const clean = data.badge.code;
    if (!state.claimedDrops.includes(clean)) {
      state.claimedDrops.push(clean);
    }
    if (state.currentUser) {
      const badges = Array.isArray(state.currentUser.badges) ? state.currentUser.badges.slice() : [];
      if (!badges.includes(data.badge.title)) {
        badges.push(data.badge.title);
        state.currentUser = { ...state.currentUser, badges };
      }
    }
    await refreshNotificationsFromDb();
    return { success: true, badge: data.badge };
  }

  // --- Notifications APIs (Supabase: public.notifications) ---
  function getNotifications() {
    return state.notifications;
  }

  async function refreshNotificationsFromDb() {
    const client = getDb();
    const user = getCurrentUser();
    if (!client) return state.notifications;

    const query = user
      ? client.from('notifications').select('*').or(`user_id.eq.${user.id},user_id.is.null`).order('created_at', { ascending: false }).limit(25)
      : client.from('notifications').select('*').is('user_id', null).order('created_at', { ascending: false }).limit(15);

    const { data, error } = await query;
    if (!error) {
      state.notifications = (data || []).map(mapNotificationRow);
      refreshNotificationWidgetFull();
    }
    return state.notifications;
  }

  async function addNotification({ title, message, link }) {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) return null;

    const payload = {
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      user_id: user.id,
      title: String(title || '').trim(),
      message: String(message || '').trim(),
      link: link || '#',
      is_read: false
    };

    const { data, error } = await client.from('notifications').insert(payload).select().single();
    if (error) return null;

    const mapped = mapNotificationRow(data);
    state.notifications.unshift(mapped);
    refreshNotificationWidgetFull();
    return mapped;
  }

  async function markAllNotificationsRead() {
    state.notifications.forEach((n) => { n.read = true; });
    refreshNotificationWidget();

    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) return;

    await client
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
  }

  function getUnreadNotificationCount() {
    return state.notifications.filter((n) => !n.read).length;
  }

  // --- Reviews & Gallery APIs (Supabase: public.reviews) ---
  function getReviews() {
    return state.reviews;
  }

  async function addReview(reviewData) {
    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      throw new Error('Please sign in to post a review.');
    }

    const evt = state.approvedEvents.find((e) => e.title === reviewData.eventTitle);
    const payload = {
      id: 'rev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      event_id: evt ? evt.id : null,
      event_title: reviewData.eventTitle,
      user_id: user.id,
      reviewer_name: reviewData.reviewerName || user.name || 'Student',
      reviewer_branch: reviewData.reviewerBranch || user.branch || 'General',
      rating: parseInt(reviewData.rating, 10) || 5,
      comment: String(reviewData.comment || '').trim(),
      photo_url: String(reviewData.photoUrl || '').trim(),
      review_date: getLocalTodayStr()
    };

    const { data, error } = await client.from('reviews').insert(payload).select().single();
    if (error) {
      throw new Error(error.message);
    }

    const newRev = mapReviewRow(data);
    state.reviews.unshift(newRev);

    // Refresh approved events so trigger-updated ratings are reflected
    const { data: evtRows } = await client
      .from('events')
      .select('*')
      .eq('status', 'approved')
      .order('start_date', { ascending: true });
    if (evtRows) {
      state.approvedEvents = evtRows.map(mapEventRow);
    }

    await addNotification({
      title: 'Review Published',
      message: `Your review for "${newRev.eventTitle}" is live.`,
      link: 'reviews.html'
    });

    notifyChange('reviews');
    return newRev;
  }

  // --- Check-ins & Gate Desk APIs (Supabase: public.checkins, Admin only) ---
  function getCheckIns() {
    return state.checkins;
  }

  async function checkInTicket(ticketId) {
    const cleanId = String(ticketId || '').trim().toUpperCase();
    const booking = state.bookings.find((b) => b.id.toUpperCase() === cleanId);
    if (!booking) {
      return { success: false, message: 'Invalid Ticket ID. Pass not found in database.' };
    }

    if (state.checkins[booking.id]) {
      return {
        success: false,
        alreadyCheckedIn: true,
        checkedInAt: state.checkins[booking.id].time,
        booking,
        message: `Already checked in at ${state.checkins[booking.id].time}.`
      };
    }

    const client = getDb();
    const user = getCurrentUser();
    if (!client || !user) {
      return { success: false, message: 'Administrator authentication required.' };
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = getLocalTodayStr();
    const verifiedBy = user.name || 'Gate Staff';

    const { error } = await client.from('checkins').insert({
      ticket_id: booking.id,
      checked_in_time: timeStr,
      checked_in_date: dateStr,
      verified_by: verifiedBy,
      verified_by_id: user.id
    });

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          alreadyCheckedIn: true,
          checkedInAt: 'earlier',
          booking,
          message: 'Pass has already been checked in.'
        };
      }
      return { success: false, message: error.message };
    }

    state.checkins[booking.id] = {
      time: timeStr,
      date: dateStr,
      verifiedBy
    };

    return {
      success: true,
      booking,
      time: timeStr,
      message: 'Check-in verified successfully.'
    };
  }

  // --- Campus Assistant ---
  function queryCampusBot(question) {
    const q = question.toLowerCase();
    const events = state.approvedEvents;
    const user = getCurrentUser();

    if (q.includes('live') || q.includes('now') || q.includes('ongoing')) {
      const liveEvts = events.filter((e) => e.isLiveNow);
      if (liveEvts.length > 0) {
        return {
          answer: `<strong>${escapeHtml(liveEvts[0].title)}</strong> is currently live at <strong>${escapeHtml(liveEvts[0].venue)}</strong>. Check live venue capacity and details in Campus Venues.`,
          actionLink: 'map.html',
          actionText: 'View Campus Venues'
        };
      }
      return { answer: 'No events are broadcasting live right now. Browse upcoming campus events.', actionLink: 'index.html', actionText: 'View Upcoming' };
    }

    if (q.includes('hackathon') || q.includes('coding') || q.includes('tech')) {
      const techIdx = events.findIndex((e) => e.category === 'tech');
      const targetIdx = techIdx >= 0 ? techIdx : 0;
      return {
        answer: `We have <strong>${escapeHtml(events[targetIdx] ? events[targetIdx].title : 'HackCampus 2026')}</strong> open for registration.`,
        actionLink: `book.html?event=${targetIdx}`,
        actionText: 'Reserve Event Spot'
      };
    }

    if (q.includes('map') || q.includes('venue') || q.includes('where') || q.includes('lab')) {
      return {
        answer: 'Open Campus Venues to inspect live building occupancy, amenities, and upcoming event schedules.',
        actionLink: 'map.html',
        actionText: 'Open Campus Venues'
      };
    }

    if (q.includes('squad') || q.includes('team') || q.includes('teammate') || q.includes('partner')) {
      return {
        answer: 'Use the Squad Matchmaker to filter open teams by skill or start a new squad for group events.',
        actionLink: 'find_group.html',
        actionText: 'Open Squad Matcher'
      };
    }

    if (q.includes('ticket') || q.includes('pass') || q.includes('my event')) {
      const count = getUserBookings(user ? user.email : '').length;
      return {
        answer: `You currently have <strong>${count} active event pass${count === 1 ? '' : 'es'}</strong> ready for gate check-in.`,
        actionLink: 'my_events.html',
        actionText: 'View My Passes'
      };
    }

    if (q.includes('certificate') || q.includes('badge')) {
      return {
        answer: 'View your digital student ID card, earned badges, and printable participation certificates on your profile.',
        actionLink: 'profile.html',
        actionText: 'Open Profile'
      };
    }

    return {
      answer: 'I can help you find upcoming events, check campus venues, match with squads, or inspect your digital passes.',
      actionLink: 'index.html',
      actionText: 'Explore Events'
    };
  }

  function renderCampusBotFloating() {
    const firstName = getCurrentUser() ? escapeHtml(getCurrentUser().name.split(' ')[0]) : 'there';
    return `
      <div id="campusBotWidget" class="campus-bot-container">
        <div id="campusBotWindow" class="campus-bot-window">
          <div class="campus-bot-header">
            <div style="display: flex; align-items: center; gap: 10px;">
              <div style="width: 30px; height: 30px; border-radius: 8px; background: rgba(255,255,255,0.12); display: flex; align-items: center; justify-content: center;">
                ${icon('message')}
              </div>
              <div>
                <div style="font-weight: 700; font-size: 0.9rem;">Campus Assistant</div>
                <div style="font-size: 0.72rem; color: #94a3b8;">Quick navigation &amp; event guide</div>
              </div>
            </div>
            <button onclick="Store.toggleCampusBot()" style="color: #cbd5e1; font-size: 1.25rem; line-height: 1;" aria-label="Close assistant">&times;</button>
          </div>
          <div class="campus-bot-messages" id="campusBotMessages">
            <div class="bot-msg-bubble">
              Hi ${firstName}. Ask about live events, campus venues, squad matching, or your passes.
            </div>
          </div>
          <div class="campus-bot-quick-prompts">
            <button type="button" onclick="Store.quickPromptBot('What events are live now?')">Live Events</button>
            <button type="button" onclick="Store.quickPromptBot('Find me a hackathon team')">Find Squad</button>
            <button type="button" onclick="Store.quickPromptBot('Where is the AI lab?')">Campus Map</button>
            <button type="button" onclick="Store.quickPromptBot('Show my ticket passes')">My Passes</button>
          </div>
          <form class="campus-bot-input-row" onsubmit="Store.submitCampusBot(event)">
            <input type="text" id="campusBotInput" placeholder="Ask a question..." required autocomplete="off">
            <button type="submit" aria-label="Send">${icon('send', 'cc-icon-sm')}</button>
          </form>
        </div>
        <button id="campusBotToggleBtn" class="campus-bot-orb" onclick="Store.toggleCampusBot()" title="Campus Assistant" aria-label="Open Campus Assistant">
          ${icon('message', 'cc-icon-lg')}
        </button>
      </div>
    `;
  }

  function toggleCampusBot() {
    const win = document.getElementById('campusBotWindow');
    if (win) win.classList.toggle('active');
  }

  function quickPromptBot(promptText) {
    const input = document.getElementById('campusBotInput');
    if (!input) return;
    input.value = promptText;
    submitCampusBot(new Event('submit'));
  }

  function submitCampusBot(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('campusBotInput');
    const msgContainer = document.getElementById('campusBotMessages');
    if (!input || !msgContainer) return;
    const q = input.value.trim();
    if (!q) return;

    const userDiv = document.createElement('div');
    userDiv.className = 'user-msg-bubble';
    userDiv.textContent = q;
    msgContainer.appendChild(userDiv);
    input.value = '';
    msgContainer.scrollTop = msgContainer.scrollHeight;

    setTimeout(() => {
      const res = queryCampusBot(q);
      const botDiv = document.createElement('div');
      botDiv.className = 'bot-msg-bubble';
      botDiv.innerHTML = `
        <div>${res.answer}</div>
        ${res.actionLink ? `<a href="${res.actionLink}" class="bot-action-link">${escapeHtml(res.actionText)} &rarr;</a>` : ''}
      `;
      msgContainer.appendChild(botDiv);
      msgContainer.scrollTop = msgContainer.scrollHeight;
    }, 220);
  }

  // --- Safe Sample Data Seed (Admin-only RPC) ---
  async function resetAllData() {
    const client = getDb();
    if (!client) return { success: false, message: 'Database unavailable.' };

    const { data, error } = await client.rpc('seed_sample_data');
    if (error) return { success: false, message: error.message };
    if (!data || !data.success) {
      return { success: false, message: (data && data.message) || 'Could not restore sample data.' };
    }

    await syncFromDb();
    return { success: true, message: data.message };
  }

  // --- UI Components Shared Helpers ---
  function renderSidebar(activeKey = 'home') {
    const user = getCurrentUser();
    const isAdmin = user && user.role === 'admin';
    const pendingCount = state.pendingEvents.length;
    const savedCount = state.savedEventIds.length;

    const navItems = [
      { key: 'home', label: 'Explore Events', iconName: 'compass', href: 'index.html' },
      { key: 'saved', label: 'Saved Events', iconName: 'bookmark', href: 'my_events.html?tab=saved', badge: savedCount > 0 ? savedCount : null, badgeId: 'sidebarSavedBadge' },
      { key: 'map', label: 'Campus Venues', iconName: 'map', href: 'map.html' },
      { key: 'group', label: 'Squad Matcher', iconName: 'users', href: 'find_group.html' },
      { key: 'my-events', label: 'My Passes & Pitches', iconName: 'ticket', href: 'my_events.html' },
      { key: 'pitch', label: 'Pitch an Event', iconName: 'lightbulb', href: 'new_event.html' },
      { key: 'reviews', label: 'Reviews & Gallery', iconName: 'star', href: 'reviews.html' },
      { key: 'profile', label: 'Profile & Credentials', iconName: 'award', href: 'profile.html' }
    ];

    const navHtml = navItems.map((item) => `
      <a href="${item.href}" class="nav-link ${activeKey === item.key ? 'active' : ''}">
        <span class="icon">${icon(item.iconName)}</span>
        <span>${item.label}</span>
        ${item.badgeId
          ? `<span class="nav-badge" id="${item.badgeId}" style="${item.badge ? '' : 'display:none;'}">${item.badge || 0}</span>`
          : (item.badge ? `<span class="nav-badge ${item.badge === 'LIVE' ? 'live-pulsing' : 'danger'}">${item.badge === 'LIVE' ? '<span class="live-dot" style="background:#fff;"></span>LIVE' : item.badge}</span>` : '')
        }
      </a>
    `).join('');

    const themeBtnHtml = `
      <button type="button" class="btn-sidebar-action" data-theme-toggle data-icon-only onclick="Store.toggleTheme()" aria-pressed="${getTheme() === 'dark'}" aria-label="${getTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}" title="${getTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}">
        ${icon(getTheme() === 'dark' ? 'sun' : 'moon', 'cc-icon-sm')}
      </button>
    `;

    const userHtml = user ? `
      <div class="user-profile-brief">
        <a href="profile.html" class="user-avatar" title="View Profile">${escapeHtml(user.name.charAt(0).toUpperCase())}</a>
        <div class="user-info">
          <a href="profile.html" class="user-name" title="${escapeHtml(user.name)}">${escapeHtml(user.name)}</a>
          <div class="user-role-badge">${user.role === 'admin' ? 'Administrator' : user.role === 'organizer' ? 'Organizer' : 'Student'}</div>
        </div>
      </div>
      <div class="sidebar-footer-actions">
        ${themeBtnHtml}
        <button onclick="Store.logout()" class="btn-sidebar-action" title="Sign Out" aria-label="Sign Out">
          ${icon('logout', 'cc-icon-sm')}
        </button>
      </div>
    ` : `
      <a href="login.html" class="btn btn-primary btn-sm" style="flex: 1;">Sign In / Register</a>
      ${themeBtnHtml}
    `;

    return `
      <div class="brand">
        <div class="brand-icon">${icon('cap')}</div>
        <div>
          <div class="brand-title">CampusConnect</div>
          <div class="brand-subtitle">Events &amp; Community</div>
        </div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section-title">Portal</div>
        ${navHtml}
        ${isAdmin ? `
          <div class="nav-section-title">Administration</div>
          <a href="approveeventadminpage.html" class="nav-link ${activeKey === 'admin' ? 'active' : ''}">
            <span class="icon">${icon('shield')}</span>
            <span>Admin Approvals</span>
            ${pendingCount > 0 ? `<span class="nav-badge danger">${pendingCount}</span>` : ''}
          </a>
          <a href="checkin.html" class="nav-link ${activeKey === 'checkin' ? 'active' : ''}">
            <span class="icon">${icon('qr')}</span>
            <span>Gate Scanner</span>
          </a>
        ` : ''}
      </nav>
      <div class="sidebar-user">
        ${userHtml}
      </div>
    `;
  }

  function renderTopBarNotificationWidget() {
    const unread = getUnreadNotificationCount();
    const notifs = state.notifications.slice(0, 6);

    const itemsHtml = notifs.length === 0
      ? `<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">No notifications</div>`
      : notifs.map((n) => `
          <a href="${escapeHtml(n.link)}" class="notif-item ${!n.read ? 'unread' : ''}" onclick="Store.markAllNotificationsRead()">
            <div style="font-weight: 600; font-size: 0.84rem; color: var(--text-main);">${escapeHtml(n.title)}</div>
            <div style="font-size: 0.77rem; color: var(--text-muted); margin: 2px 0;">${escapeHtml(n.message)}</div>
            <div style="font-size: 0.7rem; color: var(--text-light);">${escapeHtml(n.time)}</div>
          </a>
        `).join('');

    return `
      <div class="notif-dropdown-wrapper">
        <button class="notif-bell-btn" id="notifBellBtn" onclick="Store.toggleNotificationTray()" title="Notifications" aria-label="Notifications">
          ${icon('bell')}
          ${unread > 0 ? `<span class="notif-unread-count" id="notifBadge">${unread}</span>` : ''}
        </button>
        <div class="notif-dropdown-menu" id="notifDropdownMenu">
          <div class="notif-dropdown-header">
            <span>Campus Alerts</span>
            <div class="notif-header-actions">
              <button type="button" onclick="Store.markAllNotificationsRead();" style="font-size: 0.76rem; color: var(--primary); font-weight: 600;">
                Mark all read
              </button>
              <button type="button" class="notif-close-btn" onclick="Store.toggleNotificationTray()" aria-label="Close notifications">&times;</button>
            </div>
          </div>
          <div class="notif-list">
            ${itemsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function positionNotificationTray() {
    const menu = document.getElementById('notifDropdownMenu');
    const wrap = menu ? menu.closest('.notif-dropdown-wrapper') : null;
    if (!menu || !wrap || !menu.classList.contains('active')) return;

    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const margin = 12;
    const wrapRect = wrap.getBoundingClientRect();

    // Reset inline positioning before calculating
    menu.style.left = '';
    menu.style.right = '';
    menu.style.width = '';
    menu.style.maxWidth = '';

    if (vw <= 640) {
      const targetWidth = Math.min(420, vw - margin * 2);
      const targetLeftViewport = Math.round((vw - targetWidth) / 2);
      menu.style.width = `${targetWidth}px`;
      menu.style.right = 'auto';
      menu.style.left = `${Math.round(targetLeftViewport - wrapRect.left)}px`;
      menu.style.transformOrigin = 'top center';
    } else {
      const desiredWidth = Math.min(350, vw - margin * 2);
      menu.style.width = `${desiredWidth}px`;
      // Default right-aligned to the bell wrapper; shift right if left edge clips viewport
      const leftEdgeIfRightAligned = wrapRect.right - desiredWidth;
      if (leftEdgeIfRightAligned < margin) {
        menu.style.right = 'auto';
        menu.style.left = `${Math.round(margin - wrapRect.left)}px`;
        menu.style.transformOrigin = 'top left';
      } else {
        menu.style.left = 'auto';
        menu.style.right = '0';
        menu.style.transformOrigin = 'top right';
      }
    }
  }

  function toggleNotificationTray() {
    const menu = document.getElementById('notifDropdownMenu');
    if (!menu) return;
    const opening = !menu.classList.contains('active');
    menu.classList.toggle('active', opening);
    if (opening) {
      positionNotificationTray();
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', positionNotificationTray);
  }

  function refreshNotificationWidget() {
    const badge = document.getElementById('notifBadge');
    if (badge) badge.style.display = 'none';
    document.querySelectorAll('.notif-item.unread').forEach((el) => el.classList.remove('unread'));
  }

  function refreshNotificationWidgetFull() {
    if (typeof document === 'undefined') return;
    const slot = document.getElementById('notifWidgetSlot');
    if (slot) {
      slot.innerHTML = renderTopBarNotificationWidget();
    }
  }

  function refreshSidebarSavedBadge() {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('sidebarSavedBadge');
    if (!badge) return;
    const count = state.savedEventIds.length;
    badge.textContent = String(count);
    badge.style.display = count > 0 ? '' : 'none';
  }

  function showToast(message, type = 'info', action = null) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const iconHtml = type === 'success' ? icon('check') : type === 'error' ? icon('alert') : icon('info');
    const color = type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--primary)';
    const actionHtml = action && action.label && action.href
      ? `<a href="${escapeHtml(action.href)}" style="color: var(--primary-text); font-weight: 700; text-decoration: underline; margin-left: 6px; white-space: nowrap;">${escapeHtml(action.label)}</a>`
      : '';
    toast.innerHTML = `
      <span style="color: ${color}; display: flex; align-items: center;">${iconHtml}</span>
      <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">
        <span>${escapeHtml(message)}</span>${actionHtml}
      </div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, action ? 5000 : 3400);
  }

  // --- Shared Rich Event Details Renderer & Modal ---
  function renderEventDetailsSection(evt) {
    if (!evt) return '';
    const venueObj = getVenueById(evt.venueId) || state.venues.find((v) => v.name && evt.venue && v.name.toLowerCase() === evt.venue.toLowerCase()) || null;
    const spotsPct = evt.capacity > 0 ? Math.round(((evt.capacity - evt.spots) / evt.capacity) * 100) : 0;
    const isSoldOut = evt.spots <= 0;
    const dateRange = `${escapeHtml(evt.startDate || 'TBD')}${evt.endDate && evt.endDate !== evt.startDate ? ' to ' + escapeHtml(evt.endDate) : ''}`;
    const formatText = evt.eventType === 'Group'
      ? `Group (${escapeHtml(evt.groupRange || `${evt.minGroupSize || 2}-${evt.maxGroupSize || 5}`)} members)`
      : 'Solo Entry (1 person)';

    const agendaItems = Array.isArray(evt.agenda) && evt.agenda.length > 0
      ? `<ul class="cc-detail-list">${evt.agenda.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`
      : `<p class="cc-detail-empty">Full schedule will be shared by the organizer prior to kickoff.</p>`;

    const highlightItems = Array.isArray(evt.highlights) && evt.highlights.length > 0
      ? `<div class="cc-detail-chips">${evt.highlights.map((h) => `<span class="cc-detail-chip">${icon('check', 'cc-icon-sm')} ${escapeHtml(h)}</span>`).join('')}</div>`
      : '';

    const ruleItems = Array.isArray(evt.rules) && evt.rules.length > 0
      ? `<ul class="cc-detail-list">${evt.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>`
      : '';

    const amenitiesHtml = venueObj && Array.isArray(venueObj.amenities) && venueObj.amenities.length > 0
      ? `<div class="cc-detail-chips">${venueObj.amenities.map((a) => `<span class="cc-detail-chip muted">${escapeHtml(a)}</span>`).join('')}</div>`
      : '';

    return `
      <div class="cc-event-detail-body">
        <p class="cc-detail-description">${escapeHtml(evt.description || '')}</p>

        <div class="cc-detail-meta-grid">
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Dates</span>
            <span class="cc-detail-meta-val">${dateRange}</span>
          </div>
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Start Time</span>
            <span class="cc-detail-meta-val">${escapeHtml(evt.time || 'TBD')}</span>
          </div>
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Format</span>
            <span class="cc-detail-meta-val">${formatText}</span>
          </div>
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Rating</span>
            <span class="cc-detail-meta-val">${escapeHtml(String(evt.rating || '5.0'))} &#9733; (${evt.reviewCount || 0} review${(evt.reviewCount || 0) === 1 ? '' : 's'})</span>
          </div>
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Venue</span>
            <span class="cc-detail-meta-val">${escapeHtml(evt.venue || 'Campus Venue')}${venueObj ? ` &middot; Floor ${venueObj.floor}, ${escapeHtml(venueObj.zone)}` : ''}</span>
          </div>
          <div class="cc-detail-meta-item">
            <span class="cc-detail-meta-label">Registration</span>
            <span class="cc-detail-meta-val">${escapeHtml(evt.registrationDeadline || 'Open until capacity fills')}</span>
          </div>
        </div>

        <div class="spots-progress-box" style="margin: 14px 0;">
          <div class="spots-text-row">
            <span style="color: ${evt.spots <= 10 ? 'var(--danger)' : 'var(--text-main)'}; font-weight: 700;">
              ${isSoldOut ? 'Sold Out — No spots remaining' : `${evt.spots} of ${evt.capacity} spots remaining`}
            </span>
            <span style="color: var(--text-muted); font-size: 0.74rem;">${spotsPct}% booked</span>
          </div>
          <div class="progress-track">
            <div class="progress-bar-fill ${evt.spots <= 10 ? 'warning' : ''}" style="width: ${spotsPct}%;"></div>
          </div>
        </div>

        ${evt.prizes ? `
          <div class="cc-detail-block cc-detail-prizes">
            <h4>${icon('trophy', 'cc-icon-sm')} Prizes &amp; Recognition</h4>
            <p>${escapeHtml(evt.prizes)}</p>
          </div>
        ` : ''}

        <div class="cc-detail-block">
          <h4>${icon('calendar', 'cc-icon-sm')} Schedule &amp; Agenda</h4>
          ${agendaItems}
        </div>

        ${highlightItems ? `
          <div class="cc-detail-block">
            <h4>${icon('sparkles', 'cc-icon-sm')} What&rsquo;s Included</h4>
            ${highlightItems}
          </div>
        ` : ''}

        <div class="cc-detail-block">
          <h4>${icon('users', 'cc-icon-sm')} Eligibility</h4>
          <p class="cc-detail-text">${escapeHtml(evt.eligibility || 'Open to all university students with a valid student ID.')}</p>
        </div>

        ${ruleItems ? `
          <div class="cc-detail-block">
            <h4>${icon('shield', 'cc-icon-sm')} Rules &amp; What to Bring</h4>
            ${ruleItems}
          </div>
        ` : ''}

        ${venueObj ? `
          <div class="cc-detail-block">
            <h4>${icon('pin', 'cc-icon-sm')} Venue Facilities &amp; Directions (${venueObj.walkMins} min walk from Plaza)</h4>
            ${amenitiesHtml}
            ${Array.isArray(venueObj.directions) && venueObj.directions.length ? `<ol class="cc-detail-list" style="margin-top: 8px;">${venueObj.directions.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ol>` : ''}
          </div>
        ` : ''}

        <div class="cc-detail-block cc-detail-organizer">
          <h4>${icon('building', 'cc-icon-sm')} Organizer &amp; Contact</h4>
          <div style="display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.85rem; color: var(--text-secondary);">
            <span><strong>${escapeHtml(evt.organizer || 'Campus Society')}</strong></span>
            ${evt.contact ? `<a href="mailto:${escapeHtml(evt.contact)}" style="color: var(--primary-text); font-weight: 600;">${escapeHtml(evt.contact)}</a>` : ''}
            ${evt.phone ? `<a href="tel:${escapeHtml(evt.phone)}" class="mono" style="color: var(--primary-text); font-weight: 600;">${escapeHtml(evt.phone)}</a>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function ensureEventDetailsModal() {
    if (typeof document === 'undefined') return null;
    let modal = document.getElementById('ccEventDetailsModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'ccEventDetailsModal';
    modal.className = 'modal-overlay';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeEventDetailsModal();
    });
    document.body.appendChild(modal);
    return modal;
  }

  function closeEventDetailsModal() {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('ccEventDetailsModal');
    if (modal) modal.classList.remove('active');
  }

  async function toggleModalSave(eventId) {
    const res = await toggleSavedEvent(eventId);
    if (res.requiresAuth) {
      closeEventDetailsModal();
      showToast(res.message || 'Please sign in to save events.', 'info');
      window.location.href = `login.html?redirect=${encodeURIComponent(window.location.pathname.split('/').pop() || 'index.html')}&reason=auth_required`;
      return;
    }
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    const evt = getEventById(eventId);
    const title = evt ? evt.title : 'Event';
    if (res.saved) {
      showToast(`Saved "${title}".`, 'success', { label: 'View Saved →', href: 'my_events.html?tab=saved' });
    } else {
      showToast(`Removed "${title}" from saved.`, 'info');
    }
    const btn = document.getElementById('ccDetailSaveBtn');
    if (btn) {
      btn.classList.toggle('saved', res.saved);
      btn.innerHTML = `${icon('bookmark', 'cc-icon-sm')} ${res.saved ? 'Saved' : 'Save Event'}`;
    }
    notifyChange('saved');
  }

  function openEventDetailsModal(eventId) {
    const evt = getEventById(eventId);
    if (!evt) return;
    const modal = ensureEventDetailsModal();
    if (!modal) return;
    const realIndex = state.approvedEvents.findIndex((e) => e.id === evt.id);
    const hasEnded = isEventPast(evt);
    const hasStarted = hasEventStarted(evt);
    const isSoldOut = evt.spots <= 0;
    const regClosed = hasEnded || hasStarted || isSoldOut;
    const isSaved = isEventSaved(evt.id);

    modal.innerHTML = `
      <div class="modal-card cc-event-detail-modal">
        <div class="modal-header" style="align-items: flex-start; gap: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge badge-info">${escapeHtml((evt.category || 'Event').toUpperCase())}</span>
              <span class="badge ${evt.eventType === 'Group' ? 'badge-group' : 'badge-solo'}">
                ${evt.eventType === 'Group' ? `Group (${escapeHtml(evt.groupRange || '2-5')})` : 'Solo Entry'}
              </span>
              ${evt.isLiveNow ? `<span class="badge badge-danger">LIVE NOW</span>` : (hasEnded ? `<span class="badge badge-warning">Ended</span>` : (hasStarted ? `<span class="badge badge-warning">Already Started</span>` : ''))}
            </div>
            <h3 style="font-size: 1.28rem; font-weight: 800; line-height: 1.25;">${escapeHtml(evt.title)}</h3>
          </div>
          <span class="modal-close-btn" onclick="Store.closeEventDetailsModal()" role="button" aria-label="Close">&times;</span>
        </div>
        <div class="modal-body" style="max-height: 68vh; overflow-y: auto;">
          ${renderEventDetailsSection(evt)}
        </div>
        <div class="modal-footer" style="flex-wrap: wrap; justify-content: space-between;">
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            ${evt.status === 'approved' ? `
              <button type="button" id="ccDetailSaveBtn" class="btn btn-secondary btn-sm btn-bookmark ${isSaved ? 'saved' : ''}" onclick="Store.toggleModalSave('${escapeHtml(evt.id)}')">
                ${icon('bookmark', 'cc-icon-sm')} ${isSaved ? 'Saved' : 'Save Event'}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="Store.shareEvent(${realIndex >= 0 ? realIndex : 0}, '${escapeHtml(evt.title).replace(/'/g, "\\'")}')">
                ${icon('share', 'cc-icon-sm')} Share
              </button>
              <a href="${getGoogleCalendarUrl(evt)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
                ${icon('calendar', 'cc-icon-sm')} Google Calendar
              </a>
            ` : ''}
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            ${evt.status === 'approved' && evt.eventType === 'Group' && realIndex >= 0 ? `
              <a href="find_group.html?event=${realIndex}" class="btn btn-secondary btn-sm">
                ${icon('users', 'cc-icon-sm')} Squads
              </a>
            ` : ''}
            ${evt.status === 'approved' && !regClosed && realIndex >= 0 ? `
              <a href="book.html?event=${realIndex}" class="btn btn-primary btn-sm">
                ${icon('ticket', 'cc-icon-sm')} Book Spot
              </a>
            ` : `${evt.isLiveNow ? `<a href="live_hub.html" class="btn btn-primary btn-sm">${icon('radio', 'cc-icon-sm')} Live Hub</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" onclick="Store.closeEventDetailsModal()">${regClosed && !hasEnded ? 'Registration Closed' : 'Close'}</button>`}
          </div>
        </div>
      </div>
    `;
    modal.classList.add('active');
  }

  // --- Interactive Click Ripple, 3D Card Tilt & Micro-Animations ---
  function bind3DTilt(selector = '.tilt-3d') {
    document.querySelectorAll(selector).forEach((el) => {
      if (el.dataset.tiltBound) return;
      el.dataset.tiltBound = '1';
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-3px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  function burstParticles(x, y, colors = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b']) {
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('span');
      p.className = 'cc-particle';
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() * 0.4 - 0.2);
      const dist = 36 + Math.random() * 48;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--ty', `${Math.sin(angle) * dist - 14}px`);
      p.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 760);
    }
  }

  function floatPlusOne(targetEl, label = '+1') {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'float-plus-one';
    el.textContent = label;
    el.style.left = `${rect.left + rect.width / 2 - 8}px`;
    el.style.top = `${rect.top - 6}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 720);
  }

  function setupGlobalClickEffects() {
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('.btn, .filter-pill, .nav-link, .qa-upvote-btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const ripple = document.createElement('span');
      ripple.className = 'cc-ripple';
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);
    });

    document.addEventListener('click', (e) => {
      const menu = document.getElementById('notifDropdownMenu');
      const wrap = document.querySelector('.notif-dropdown-wrapper');
      if (menu && menu.classList.contains('active') && wrap && !wrap.contains(e.target)) {
        menu.classList.remove('active');
      }

      const sidebar = document.getElementById('sidebarElement');
      const mobileBtn = document.getElementById('mobileMenuBtn');
      if (
        sidebar &&
        sidebar.classList.contains('open') &&
        !sidebar.contains(e.target) &&
        !(mobileBtn && mobileBtn.contains(e.target))
      ) {
        sidebar.classList.remove('open');
      }
    });
  }

  init();

  if (typeof document !== 'undefined') {
    setupGlobalClickEffects();
    document.addEventListener('DOMContentLoaded', () => {
      const slot = document.getElementById('campusBotSlot');
      if (slot && !slot.innerHTML.trim()) {
        slot.innerHTML = renderCampusBotFloating();
      }
      bind3DTilt();
    });
  }

  return {
    icon,
    escapeHtml,
    isSafeHttpUrl,
    isSafeImageSrc,
    syncFromDb,
    ready,
    isDbReady,
    getDbError,
    onChange,
    getCurrentUser,
    setCurrentUser,
    updateCurrentUserProfile,
    getUsers,
    logout,
    getCampusVenues,
    getVenueById,
    getApprovedEvents,
    getPendingEvents,
    getRejectedEvents,
    getEventById,
    getLocalTodayStr,
    addDaysStr,
    parseEventDateTime,
    hasEventStarted,
    isEventPast,
    isRegistrationClosed,
    getGoogleCalendarUrl,
    validateEventPitch,
    checkVenueConflict,
    pitchEvent,
    approveEvent,
    rejectEvent,
    deleteApprovedEvent,
    getBookings,
    bookEvent,
    cancelBooking,
    getUserBookings,
    calculateSynergyScore,
    checkAcademicClashes,
    generateAIPitchIdea,
    getEventSquads,
    loadEventSquads,
    createSquad,
    joinSquad,
    getSquadMessages,
    loadSquadMessages,
    postSquadMessage,
    getLiveQuestions,
    submitLiveQuestion,
    upvoteLiveQuestion,
    getProjectShowcase,
    submitProject,
    voteProject,
    getClaimedDrops,
    claimSecretDrop,
    getNotifications,
    addNotification,
    markAllNotificationsRead,
    getUnreadNotificationCount,
    getReviews,
    addReview,
    getCheckIns,
    checkInTicket,
    queryCampusBot,
    renderCampusBotFloating,
    toggleCampusBot,
    quickPromptBot,
    submitCampusBot,
    resetAllData,
    renderSidebar,
    renderTopBarNotificationWidget,
    toggleNotificationTray,
    refreshNotificationWidget,
    showToast,
    bind3DTilt,
    burstParticles,
    floatPlusOne,
    getTheme,
    applyTheme,
    toggleTheme,
    getSavedEventIds,
    isEventSaved,
    toggleSavedEvent,
    getSavedEvents,
    shareEvent,
    refreshSidebarSavedBadge,
    renderEventDetailsSection,
    openEventDetailsModal,
    closeEventDetailsModal,
    toggleModalSave
  };
})();

if (typeof window !== 'undefined') {
  window.Store = Store;
}
