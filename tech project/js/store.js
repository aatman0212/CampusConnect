/**
 * CampusConnect Central Data & Store Management
 * Client-side persistence, venues, matchmaking, live stage, credentials & UI micro-interactions.
 */

const Store = (function() {
  const STORAGE_KEYS = {
    APPROVED_EVENTS: 'approvedEvents',
    PENDING_EVENTS: 'pendingEvents',
    USERS: 'cc_users',
    CURRENT_USER: 'cc_currentUser',
    BOOKINGS: 'cc_bookings',
    NOTIFICATIONS: 'cc_notifications',
    REVIEWS: 'cc_reviews',
    SQUAD_CHATS: 'cc_squad_chats',
    CHECKINS: 'cc_checkins',
    LIVE_QUESTIONS: 'cc_live_questions',
    PROJECT_SHOWCASE: 'cc_project_showcase',
    CLAIMED_DROPS: 'cc_claimed_drops',
    SAVED_EVENTS: 'cc_saved_events',
    THEME: 'cc_theme'
  };

  // --- Crisp Stroke SVG Icon Library (No Emoji Spam) ---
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
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'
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

  const DEFAULT_USERS = [
    {
      id: 'usr-1',
      name: 'Alex Rivera',
      email: 'alex.rivera@campus.edu',
      phone: '9876543210',
      roll: 'CS-2023-042',
      branch: 'Computer Science',
      course: 'B.Tech',
      stream: 'Engineering',
      college: 'School of Technology',
      role: 'student',
      bio: 'Junior CS student focused on full-stack web development, applied ML, and open-source hackathons.',
      skills: ['Python', 'React', 'Node.js', 'PyTorch', 'UI/UX Design'],
      badges: ['Hackathon Pioneer', 'Active Attendee', 'Squad Commander', 'Early Bird'],
      password: 'password123'
    },
    {
      id: 'usr-admin',
      name: 'Dean / Events Admin',
      email: 'admin@campus.edu',
      phone: '9123456780',
      roll: 'FAC-001',
      branch: 'Student Affairs',
      course: 'Faculty',
      stream: 'Administration',
      college: 'University Central',
      role: 'admin',
      bio: 'Head of Campus Student Activities & Cultural Affairs Board.',
      skills: ['Event Operations', 'Student Leadership'],
      badges: ['Campus Overseer'],
      password: 'admin123'
    }
  ];

  const CAMPUS_VENUES = [
    {
      id: 'venue-1',
      aliasId: 'cs_complex',
      name: 'Turing Innovation & AI Complex',
      code: 'TECH-B4',
      iconName: 'cpu',
      floor: 2,
      zone: 'North Tech Quad',
      capacity: 140,
      currentOccupancy: 124,
      liveEvent: 'HackCampus 2026: 24h AI Hackathon',
      activeEvent: 'HackCampus 2026: 24h AI Hackathon',
      activeEventId: 'evt-1',
      amenities: ['1 Gbps Fiber WiFi', 'Dual 4K Monitors', 'Hardware Sandbox', 'Coffee Bar'],
      status: 'live',
      coords: { x: 28, y: 35 },
      directions: [
        'Start at Central Student Union Plaza facing North.',
        'Walk 60 meters past the Engineering Courtyard toward North Tech Quad.',
        'Enter Building B4 through the main glass atrium and take the lift to Floor 2.',
        'Turn right at the Computing Commons to enter Turing Innovation & AI Complex.'
      ],
      walkMins: 2,
      description: '24-hour computing and maker laboratory equipped for hackathons, robotics, and cloud sprints.'
    },
    {
      id: 'venue-2',
      aliasId: 'auditorium',
      name: 'Grand University Amphitheatre',
      code: 'CULT-MAIN',
      iconName: 'music',
      floor: 1,
      zone: 'Central Arts Green',
      capacity: 350,
      currentOccupancy: 147,
      liveEvent: null,
      activeEvent: 'Aura 2026: Annual Cultural Night & Battle of Bands',
      activeEventId: 'evt-2',
      amenities: ['Dolby Atmos Audio', 'Stage Lighting Rig', 'Acoustic Shell', 'Green Rooms'],
      status: 'upcoming',
      coords: { x: 62, y: 40 },
      directions: [
        'Exit Student Union Plaza heading East along the Central Arts Green walkway.',
        'Follow the stone colonnade for 90 meters past the Fine Arts Lawn.',
        'Enter Gate A on Ground Level (Floor 1) facing the Amphitheatre stage.'
      ],
      walkMins: 3,
      description: 'Open-air tiered amphitheatre designed for cultural fests, keynote lectures, and music concerts.'
    },
    {
      id: 'venue-3',
      aliasId: 'sports_arena',
      name: 'University Athletics Field & Arena',
      code: 'SPRT-FLD',
      iconName: 'trophy',
      floor: 1,
      zone: 'South Sports Complex',
      capacity: 500,
      currentOccupancy: 350,
      liveEvent: null,
      activeEvent: 'Inter-Department 7-a-Side Football Tournament',
      activeEventId: 'evt-4',
      amenities: ['Turf Pitch', 'Floodlights', 'Medical Support Bay', 'Digital Scoreboard'],
      status: 'upcoming',
      coords: { x: 45, y: 78 },
      directions: [
        'Head South from Student Union Plaza across the Campus Promenade.',
        'Take the pedestrian footbridge beside the Gymnasium.',
        'Check in at the South Sports Complex East Gate (Pitch 1).'
      ],
      walkMins: 5,
      description: 'Official athletic grounds with multi-sport grass fields, locker rooms, and spectator bleachers.'
    },
    {
      id: 'venue-4',
      aliasId: 'design_lab',
      name: 'Design Studio & XR Media Lab',
      code: 'DSGN-2A',
      iconName: 'layers',
      floor: 3,
      zone: 'Creative Block',
      capacity: 45,
      currentOccupancy: 14,
      liveEvent: null,
      activeEvent: 'Figma to Code: UI/UX Design Sprint',
      activeEventId: 'evt-5',
      amenities: ['Pen Displays', 'XR Headsets', 'Color Calibrated Suites'],
      status: 'open',
      coords: { x: 75, y: 22 },
      directions: [
        'Walk Northeast from Student Union Plaza toward the Creative Block.',
        'Take the central stairwell or elevator up to Floor 3.',
        'Studio 2A is located on the North gallery wing.'
      ],
      walkMins: 4,
      description: 'Human-Computer Interaction studio dedicated to product design, prototyping, and frontend sprints.'
    },
    {
      id: 'venue-5',
      aliasId: 'gaming_lounge',
      name: 'Esports Arena & Cyber Center',
      code: 'GAME-CTR',
      iconName: 'gamepad',
      floor: 1,
      zone: 'Student Activity Center',
      capacity: 75,
      currentOccupancy: 64,
      liveEvent: null,
      activeEvent: 'Campus Esports Showdown: Valorant 5v5',
      activeEventId: 'evt-6',
      amenities: ['240Hz Gaming Rigs', 'Shoutcast Deck', 'Streaming Booth', 'Snack Bar'],
      status: 'open',
      coords: { x: 18, y: 70 },
      directions: [
        'Step into the West Wing of the Student Activity Center adjacent to the Plaza.',
        'Follow the lower concourse corridor past the student lounge.',
        'Enter the Esports Arena double doors on your left.'
      ],
      walkMins: 1,
      description: 'Competitive esports arena optimized for LAN tournaments, multiplayer showcases, and streams.'
    },
    {
      id: 'venue-6',
      aliasId: 'seminar_hall',
      name: 'Computing Complex Lab 4',
      code: 'CS-L4',
      iconName: 'code',
      floor: 2,
      zone: 'Academic Wing B',
      capacity: 60,
      currentOccupancy: 57,
      liveEvent: null,
      activeEvent: 'Machine Learning & LLM Fine-Tuning Bootcamp',
      activeEventId: 'evt-3',
      amenities: ['GPU Workstations', 'Dual Projectors', 'Lecture Recording'],
      status: 'upcoming',
      coords: { x: 38, y: 20 },
      directions: [
        'Walk North from Student Union Plaza into Academic Wing B.',
        'Use the West staircase to reach Floor 2.',
        'Lab 4 is the second classroom suite on the left corridor.'
      ],
      walkMins: 3,
      description: 'Deep learning training laboratory equipped with high-memory GPU workstations.'
    }
  ];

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

  function isEventPast(evt) {
    if (!evt) return true;
    const end = evt.endDate || evt.startDate;
    if (!end) return false;
    return end < getLocalTodayStr();
  }

  const DEFAULT_EVENTS = [
    {
      id: 'evt-1',
      title: 'HackCampus 2026: 24h AI Hackathon',
      description: 'Build practical web and machine learning applications in a 24-hour campus sprint. Mentorship, meals, and hardware kits provided.',
      organizer: 'Tech & Coding Club',
      contact: 'hack@campus.edu',
      phone: '9876500001',
      eventType: 'Group',
      category: 'tech',
      minGroupSize: 2,
      maxGroupSize: 4,
      groupRange: '2-4',
      startDate: addDaysStr(0),
      endDate: addDaysStr(1),
      time: '10:00 AM',
      venue: 'Turing Innovation & AI Complex',
      venueId: 'cs_complex',
      capacity: 60,
      spots: 44,
      rating: 4.9,
      reviewCount: 28,
      status: 'approved',
      isLiveNow: true,
      liveStageEndTime: addDaysStr(1) + 'T10:00:00Z',
      createdAt: addDaysStr(-5)
    },
    {
      id: 'evt-2',
      title: 'Aura 2026: Annual Cultural Night & Battle of Bands',
      description: 'Live student bands, acoustic sets, choreography crews, and stage showcases at the Grand University Amphitheatre.',
      organizer: 'Campus Cultural Committee',
      contact: 'cultural@campus.edu',
      phone: '9876500002',
      eventType: 'Group',
      category: 'cultural',
      minGroupSize: 3,
      maxGroupSize: 8,
      groupRange: '3-8',
      startDate: addDaysStr(5),
      endDate: addDaysStr(5),
      time: '05:30 PM',
      venue: 'Grand University Amphitheatre',
      venueId: 'auditorium',
      capacity: 150,
      spots: 98,
      rating: 4.8,
      reviewCount: 42,
      status: 'approved',
      isLiveNow: false,
      createdAt: addDaysStr(-4)
    },
    {
      id: 'evt-3',
      title: 'Machine Learning & LLM Fine-Tuning Bootcamp',
      description: 'Hands-on workshop covering transformer architectures, retrieval augmented generation, and deploying open-source models with PyTorch.',
      organizer: 'AI Research Group',
      contact: 'ai-lead@campus.edu',
      phone: '9876500003',
      eventType: 'Solo',
      category: 'workshop',
      minGroupSize: 1,
      maxGroupSize: 1,
      groupRange: '1-1',
      startDate: addDaysStr(2),
      endDate: addDaysStr(3),
      time: '02:00 PM',
      venue: 'Computing Complex Lab 4',
      venueId: 'seminar_hall',
      capacity: 45,
      spots: 14,
      rating: 5.0,
      reviewCount: 19,
      status: 'approved',
      isLiveNow: false,
      createdAt: addDaysStr(-3)
    },
    {
      id: 'evt-4',
      title: 'Inter-Department 7-a-Side Football Tournament',
      description: '16 departmental squads compete for the Chancellor Trophy with certified referees and match-day hydration stations.',
      organizer: 'Sports Authority & Athletics Club',
      contact: 'sports@campus.edu',
      phone: '9876500004',
      eventType: 'Group',
      category: 'sports',
      minGroupSize: 7,
      maxGroupSize: 10,
      groupRange: '7-10',
      startDate: addDaysStr(9),
      endDate: addDaysStr(11),
      time: '09:00 AM',
      venue: 'University Athletics Field & Arena',
      venueId: 'sports_arena',
      capacity: 80,
      spots: 35,
      rating: 4.7,
      reviewCount: 31,
      status: 'approved',
      isLiveNow: false,
      createdAt: addDaysStr(-3)
    },
    {
      id: 'evt-5',
      title: 'Figma to Code: UI/UX Design Sprint',
      description: 'Practical sprint covering design systems, component tokens, responsive grids, and accessible frontend handoff.',
      organizer: 'Design Guild',
      contact: 'design@campus.edu',
      phone: '9876500005',
      eventType: 'Solo',
      category: 'workshop',
      minGroupSize: 1,
      maxGroupSize: 1,
      groupRange: '1-1',
      startDate: addDaysStr(4),
      endDate: addDaysStr(4),
      time: '11:00 AM',
      venue: 'Design Studio & XR Media Lab',
      venueId: 'design_lab',
      capacity: 35,
      spots: 8,
      rating: 4.9,
      reviewCount: 15,
      status: 'approved',
      isLiveNow: false,
      createdAt: addDaysStr(-2)
    },
    {
      id: 'evt-6',
      title: 'Campus Esports Showdown: Valorant 5v5',
      description: 'Double-elimination collegiate tournament hosted at the Esports Arena with live shoutcasting and team brackets.',
      organizer: 'Esports & Gaming Society',
      contact: 'gaming@campus.edu',
      phone: '9876500006',
      eventType: 'Group',
      category: 'gaming',
      minGroupSize: 5,
      maxGroupSize: 6,
      groupRange: '5-6',
      startDate: addDaysStr(14),
      endDate: addDaysStr(15),
      time: '01:00 PM',
      venue: 'Esports Arena & Cyber Center',
      venueId: 'gaming_lounge',
      capacity: 60,
      spots: 25,
      rating: 4.8,
      reviewCount: 37,
      status: 'approved',
      isLiveNow: false,
      createdAt: addDaysStr(-1)
    }
  ];

  const DEFAULT_PENDING_EVENTS = [
    {
      id: 'evt-pending-1',
      title: 'Robotics Autonomous Rover Challenge',
      description: 'Build and navigate micro-rovers through simulated terrain with obstacle avoidance and line-following sensors.',
      organizer: 'Robotics & Automation Society',
      contact: 'robotics@campus.edu',
      phone: '9876500007',
      eventType: 'Group',
      category: 'tech',
      minGroupSize: 3,
      maxGroupSize: 5,
      groupRange: '3-5',
      startDate: addDaysStr(18),
      endDate: addDaysStr(19),
      time: '10:00 AM',
      venue: 'Robotics Mechanical Lab',
      capacity: 40,
      spots: 40,
      rating: 5.0,
      reviewCount: 0,
      status: 'pending',
      createdAt: addDaysStr(-1)
    }
  ];

  const DEFAULT_NOTIFICATIONS = [
    {
      id: 'notif-live',
      title: 'HackCampus 2026 Live',
      message: 'The 24h AI Hackathon is underway at Turing Innovation & AI Complex.',
      time: 'Live Now',
      read: false,
      link: 'map.html'
    },
    {
      id: 'notif-1',
      title: 'Pass Confirmed (TKT-829104)',
      message: 'Your registration for HackCampus 2026 is confirmed and ready for gate check-in.',
      time: '10 mins ago',
      read: false,
      link: 'my_events.html'
    },
    {
      id: 'notif-2',
      title: 'Squad Update: Neural Ninjas',
      message: 'Alex Rivera posted a coordination update for HackCampus 2026.',
      time: '2 hours ago',
      read: false,
      link: 'find_group.html'
    }
  ];

  const DEFAULT_REVIEWS = [
    {
      id: 'rev-1',
      eventTitle: 'HackCampus 2026: 24h AI Hackathon',
      reviewerName: 'Marcus Vance',
      reviewerBranch: 'Computer Science',
      rating: 5,
      comment: 'Well-organized hackathon with helpful mentors and steady infrastructure throughout the night.',
      date: '2026-09-25',
      photoUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 'rev-2',
      eventTitle: 'Aura 2026: Annual Cultural Night & Battle of Bands',
      reviewerName: 'Priya Sharma',
      reviewerBranch: 'Design & Media',
      rating: 5,
      comment: 'Great sound setup and lighting at the amphitheatre. The band lineup kept the crowd engaged all evening.',
      date: '2026-09-24',
      photoUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 'rev-3',
      eventTitle: 'Machine Learning & LLM Fine-Tuning Bootcamp',
      reviewerName: 'Devon Lee',
      reviewerBranch: 'Data Science',
      rating: 5,
      comment: 'Very practical session. We went from PyTorch basics to fine-tuning a working LoRA adapter in one afternoon.',
      date: '2026-09-22',
      photoUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80'
    }
  ];

  const DEFAULT_LIVE_QUESTIONS = [
    { id: 'q-1', author: 'Devon Lee', question: 'Will judges evaluate local model weights or API latency more heavily in the demo round?', upvotes: 24, answered: false },
    { id: 'q-2', author: 'Rohan Mehta', question: 'Where can we access the GPU cluster credentials for the workshop?', upvotes: 18, answered: true },
    { id: 'q-3', author: 'Sophia Chen', question: 'What is the exact deadline for the GitHub commit freeze tonight?', upvotes: 31, answered: false }
  ];

  const DEFAULT_PROJECTS = [
    { id: 'proj-1', squadName: 'Neural Ninjas', title: 'CampusMind: On-Device Student Wellness Assistant', tags: ['PyTorch', 'FastAPI', 'React'], votes: 47, repo: 'https://github.com/example/campusmind' },
    { id: 'proj-2', squadName: 'CloudCrafters', title: 'EcoTrack: Smart Waste Sorter for Campus Dining', tags: ['Computer Vision', 'YOLOv8', 'Node.js'], votes: 38, repo: 'https://github.com/example/ecotrack' },
    { id: 'proj-3', squadName: 'Quantum Coders', title: 'DormMate: Roommate Matching for Incoming Freshmen', tags: ['Next.js', 'PostgreSQL', 'Tailwind'], votes: 29, repo: 'https://github.com/example/dormmate' }
  ];

  function safeJsonParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function isSafeHttpUrl(url) {
    const val = String(url || '').trim();
    if (!val) return false;
    return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val);
  }

  function init() {
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
    }
    const existingApproved = safeJsonParse(localStorage.getItem(STORAGE_KEYS.APPROVED_EVENTS), null);
    if (!Array.isArray(existingApproved) || existingApproved.length === 0) {
      localStorage.setItem(STORAGE_KEYS.APPROVED_EVENTS, JSON.stringify(DEFAULT_EVENTS));
    } else {
      // Refresh stale dates on seeded default events if they are now in the past
      try {
        const storedApproved = existingApproved;
        const defaultMap = Object.fromEntries(DEFAULT_EVENTS.map(e => [e.id, e]));
        let changed = false;
        const updated = storedApproved.map(evt => {
          if (defaultMap[evt.id] && isEventPast(evt)) {
            changed = true;
            return {
              ...evt,
              startDate: defaultMap[evt.id].startDate,
              endDate: defaultMap[evt.id].endDate,
              liveStageEndTime: defaultMap[evt.id].liveStageEndTime
            };
          }
          return evt;
        });
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.APPROVED_EVENTS, JSON.stringify(updated));
        }
      } catch (e) {}
    }
    if (!localStorage.getItem(STORAGE_KEYS.PENDING_EVENTS)) {
      localStorage.setItem(STORAGE_KEYS.PENDING_EVENTS, JSON.stringify(DEFAULT_PENDING_EVENTS));
    } else {
      try {
        const storedPending = JSON.parse(localStorage.getItem(STORAGE_KEYS.PENDING_EVENTS));
        const defaultPendingMap = Object.fromEntries(DEFAULT_PENDING_EVENTS.map(e => [e.id, e]));
        let changed = false;
        const updatedPending = storedPending.map(evt => {
          if (defaultPendingMap[evt.id] && isEventPast(evt)) {
            changed = true;
            return {
              ...evt,
              startDate: defaultPendingMap[evt.id].startDate,
              endDate: defaultPendingMap[evt.id].endDate
            };
          }
          return evt;
        });
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.PENDING_EVENTS, JSON.stringify(updatedPending));
        }
      } catch (e) {}
    }
    if (!localStorage.getItem(STORAGE_KEYS.BOOKINGS)) {
      const sampleBooking = {
        id: 'TKT-829104',
        eventId: 'evt-1',
        eventTitle: 'HackCampus 2026: 24h AI Hackathon',
        eventDate: addDaysStr(0),
        eventTime: '10:00 AM',
        venue: 'Turing Innovation & AI Complex',
        eventType: 'Group',
        bookingType: 'Group',
        groupSize: 2,
        attendeeName: 'Alex Rivera',
        attendeeEmail: 'alex.rivera@campus.edu',
        attendeePhone: '9876543210',
        rollNumber: 'CS-2023-042',
        branch: 'Computer Science',
        course: 'B.Tech',
        collegeDetails: 'School of Technology',
        bookedAt: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify([sampleBooking]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(DEFAULT_NOTIFICATIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.REVIEWS)) {
      localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(DEFAULT_REVIEWS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.LIVE_QUESTIONS)) {
      localStorage.setItem(STORAGE_KEYS.LIVE_QUESTIONS, JSON.stringify(DEFAULT_LIVE_QUESTIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PROJECT_SHOWCASE)) {
      localStorage.setItem(STORAGE_KEYS.PROJECT_SHOWCASE, JSON.stringify(DEFAULT_PROJECTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CLAIMED_DROPS)) {
      localStorage.setItem(STORAGE_KEYS.CLAIMED_DROPS, JSON.stringify(['CAMPUS-VIP']));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CHECKINS)) {
      localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify({}));
    }
    applyTheme(getTheme());
  }

  // --- Theme (Dark / Light Mode) ---
  function getTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', normalized);
    }
    localStorage.setItem(STORAGE_KEYS.THEME, normalized);
    updateThemeButtons(normalized);
    return normalized;
  }

  function updateThemeButtons(theme) {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isDark = theme === 'dark';
      btn.innerHTML = `${icon(isDark ? 'sun' : 'moon', 'cc-icon-sm')}<span>${isDark ? 'Light Mode' : 'Dark Mode'}</span>`;
      btn.setAttribute('aria-pressed', String(isDark));
    });
  }

  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(`Switched to ${next} mode.`, 'info');
    return next;
  }

  // --- Event Bookmarks & Share Links ---
  function getSavedStorageScope() {
    const user = getCurrentUser();
    return user && user.email ? user.email.toLowerCase() : 'guest';
  }

  function getSavedEventIds() {
    const map = safeJsonParse(localStorage.getItem(STORAGE_KEYS.SAVED_EVENTS), {});
    if (Array.isArray(map)) return map;
    const scope = getSavedStorageScope();
    const list = map && Array.isArray(map[scope]) ? map[scope] : [];
    const guestList = scope !== 'guest' && map && Array.isArray(map.guest) ? map.guest : [];
    return Array.from(new Set([...list, ...guestList]));
  }

  function isEventSaved(eventId) {
    if (!eventId) return false;
    return getSavedEventIds().includes(eventId);
  }

  function toggleSavedEvent(eventId) {
    if (!eventId) return { saved: false, count: 0 };
    const scope = getSavedStorageScope();
    const raw = safeJsonParse(localStorage.getItem(STORAGE_KEYS.SAVED_EVENTS), {});
    const map = Array.isArray(raw) ? { [scope]: raw } : (raw && typeof raw === 'object' ? raw : {});
    const current = new Set(getSavedEventIds());

    let saved;
    if (current.has(eventId)) {
      current.delete(eventId);
      saved = false;
    } else {
      current.add(eventId);
      saved = true;
    }
    const nextArr = Array.from(current);
    map[scope] = nextArr;
    if (scope !== 'guest' && map.guest) {
      delete map.guest;
    }
    localStorage.setItem(STORAGE_KEYS.SAVED_EVENTS, JSON.stringify(map));
    return { saved, count: nextArr.length };
  }

  function getSavedEvents() {
    const ids = new Set(getSavedEventIds());
    return getApprovedEvents().filter(evt => ids.has(evt.id));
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

  // --- Auth APIs ---
  function getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER)) || null;
    } catch (e) {
      return null;
    }
  }

  function setCurrentUser(user) {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  function updateCurrentUserProfile(updatedFields) {
    const user = getCurrentUser();
    if (!user) return false;
    const merged = { ...user, ...updatedFields };
    setCurrentUser(merged);

    const users = getUsers();
    const idx = users.findIndex(u => u.email === user.email);
    if (idx !== -1) {
      users[idx] = merged;
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }
    return merged;
  }

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || [];
    } catch (e) {
      return [];
    }
  }

  function registerUser(userData) {
    const name = String(userData.name || '').trim();
    const email = String(userData.email || '').trim();
    const password = String(userData.password || '');
    if (name.length < 2) {
      return { success: false, message: 'Please enter your full name (at least 2 characters).' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, message: 'Please enter a valid university email address.' };
    }
    if (password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters.' };
    }
    const users = getUsers();
    const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return { success: false, message: 'An account with this email already exists.' };
    }
    // Self-registration cannot mint admin privileges
    const safeRole = userData.role === 'organizer' ? 'organizer' : 'student';
    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      email,
      phone: String(userData.phone || '').trim(),
      roll: String(userData.roll || 'N/A').trim(),
      branch: String(userData.branch || 'General').trim(),
      course: userData.course || 'Degree',
      stream: userData.stream || 'Campus',
      college: userData.college || 'Campus University',
      role: safeRole,
      bio: 'University student participating in campus events and clubs.',
      skills: ['Teamwork', 'Communication', 'Python'],
      badges: ['Campus Newcomer', 'Early Bird'],
      password
    };
    users.push(newUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    setCurrentUser(newUser);
    return { success: true, user: newUser };
  }

  function loginUser(email, password) {
    const users = getUsers();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return { success: false, message: 'No account found with this email address.' };
    }
    if (user.password !== password) {
      return { success: false, message: 'Incorrect password. Please try again.' };
    }
    setCurrentUser(user);
    return { success: true, user };
  }

  function logout() {
    if (typeof window !== 'undefined' && window.Auth && typeof window.Auth.signOut === 'function') {
      return window.Auth.signOut();
    }
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    window.location.href = 'login.html';
  }

  // --- Venue & Map APIs ---
  function getCampusVenues() {
    return CAMPUS_VENUES;
  }

  function getVenueById(id) {
    if (!id) return null;
    return CAMPUS_VENUES.find(v => v.id === id || v.aliasId === id || v.code === id) || null;
  }

  // --- Events APIs ---
  function getApprovedEvents() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.APPROVED_EVENTS)) || [];
    } catch (e) {
      return [];
    }
  }

  function setApprovedEvents(events) {
    localStorage.setItem(STORAGE_KEYS.APPROVED_EVENTS, JSON.stringify(events));
  }

  function getPendingEvents() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.PENDING_EVENTS)) || [];
    } catch (e) {
      return [];
    }
  }

  function setPendingEvents(events) {
    localStorage.setItem(STORAGE_KEYS.PENDING_EVENTS, JSON.stringify(events));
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
    const pad2 = n => String(n).padStart(2, '0');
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

    const activePool = [...getApprovedEvents(), ...getPendingEvents()].filter(e => !isEventPast(e));
    const dupTitle = activePool.find(e => (e.title || '').trim().toLowerCase() === title.toLowerCase());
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
    const activePool = [...getApprovedEvents(), ...getPendingEvents()].filter(e => !isEventPast(e));
    return activePool.find(evt => {
      const evVenue = String(evt.venue || '').trim().toLowerCase();
      if (!evVenue) return false;
      const venueMatches = evVenue === vNorm || evVenue.includes(vNorm) || vNorm.includes(evVenue);
      if (!venueMatches) return false;
      const evStart = evt.startDate;
      const evEnd = evt.endDate || evt.startDate;
      return startDateStr <= evEnd && end >= evStart;
    }) || null;
  }

  function pitchEvent(eventData) {
    const validation = validateEventPitch(eventData);
    if (!validation.valid) {
      throw new Error(validation.message);
    }
    const pending = getPendingEvents();
    const cap = parseInt(eventData.capacity, 10) || 30;
    const eventType = eventData.eventType === 'Group' ? 'Group' : 'Solo';
    const minG = eventType === 'Group' ? (parseInt(eventData.minGroupSize, 10) || 2) : 1;
    const maxG = eventType === 'Group' ? (parseInt(eventData.maxGroupSize, 10) || 5) : 1;
    const newPitch = {
      id: 'evt-' + Date.now(),
      title: String(eventData.title).trim(),
      description: String(eventData.description).trim(),
      organizer: String(eventData.organizer).trim(),
      contact: String(eventData.contact).trim(),
      phone: String(eventData.phone).trim(),
      eventType,
      category: eventData.category || 'tech',
      minGroupSize: minG,
      maxGroupSize: maxG,
      groupRange: eventType === 'Group' ? `${minG}-${maxG}` : '1-1',
      startDate: eventData.startDate,
      endDate: eventData.endDate || eventData.startDate,
      time: eventData.time,
      venue: String(eventData.venue || 'Campus Venue TBD').trim(),
      venueId: eventData.venueId || 'cs_complex',
      capacity: cap,
      spots: cap,
      rating: 5.0,
      reviewCount: 0,
      status: 'pending',
      creatorEmail: getCurrentUser() ? getCurrentUser().email : eventData.contact,
      createdAt: new Date().toISOString()
    };
    pending.push(newPitch);
    setPendingEvents(pending);

    addNotification({
      title: 'Event Pitch Submitted',
      message: `"${newPitch.title}" is awaiting Admin review.`,
      link: 'my_events.html'
    });

    return newPitch;
  }

  function approveEvent(index) {
    const pending = getPendingEvents();
    if (index < 0 || index >= pending.length) return false;
    const approved = getApprovedEvents();
    const event = pending.splice(index, 1)[0];
    event.status = 'approved';
    event.spots = event.capacity;
    approved.push(event);
    setApprovedEvents(approved);
    setPendingEvents(pending);

    addNotification({
      title: 'Event Approved',
      message: `"${event.title}" is now published on the campus catalog.`,
      link: 'index.html'
    });

    return true;
  }

  function getRejectedEvents() {
    const parsed = safeJsonParse(localStorage.getItem('cc_rejectedEvents'), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function rejectEvent(index, reason = 'Not aligned with schedule.') {
    const pending = getPendingEvents();
    if (index < 0 || index >= pending.length) return false;
    const rejected = pending.splice(index, 1)[0];
    rejected.status = 'rejected';
    rejected.rejectionReason = reason;

    const rejectedList = getRejectedEvents();
    rejectedList.push(rejected);
    localStorage.setItem('cc_rejectedEvents', JSON.stringify(rejectedList));
    setPendingEvents(pending);

    addNotification({
      title: 'Pitch Update',
      message: `"${rejected.title}" review note: ${reason}`,
      link: 'my_events.html'
    });

    return true;
  }

  function deleteApprovedEvent(index) {
    const approved = getApprovedEvents();
    if (index < 0 || index >= approved.length) return false;
    approved.splice(index, 1);
    setApprovedEvents(approved);
    return true;
  }

  // --- Bookings APIs ---
  function getBookings() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS)) || [];
    } catch (e) {
      return [];
    }
  }

  function bookEvent(eventIndex, details) {
    const events = getApprovedEvents();
    if (!events[eventIndex]) {
      return { success: false, message: 'Event not found.' };
    }
    const event = events[eventIndex];
    const groupCount = parseInt(details.groupSize) || 1;

    if (event.spots < groupCount) {
      return { success: false, message: `Only ${event.spots} spots remaining.` };
    }

    event.spots -= groupCount;
    events[eventIndex] = event;
    setApprovedEvents(events);

    const ticketId = 'TKT-' + Math.floor(100000 + Math.random() * 900000);
    const newBooking = {
      id: ticketId,
      eventId: event.id || ('evt-' + eventIndex),
      eventIndex: eventIndex,
      eventTitle: event.title,
      eventCategory: event.category || 'tech',
      eventDate: event.startDate,
      eventEndDate: event.endDate,
      eventTime: event.time,
      venue: event.venue || 'Campus Main Ground',
      eventType: event.eventType,
      bookingType: details.bookingType || event.eventType,
      groupSize: groupCount,
      attendeeName: details.name,
      attendeeEmail: details.email,
      attendeePhone: details.phone,
      rollNumber: details.rollNumber || details.roll || 'N/A',
      branch: details.branch || '',
      course: details.course || '',
      collegeDetails: details.collegeDetails || '',
      bookedAt: new Date().toISOString()
    };

    const bookings = getBookings();
    bookings.push(newBooking);
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));

    addNotification({
      title: `Pass Reserved (${ticketId})`,
      message: `Your pass for "${event.title}" is confirmed.`,
      link: 'my_events.html'
    });

    return { success: true, booking: newBooking, ticketId };
  }

  function cancelBooking(bookingId) {
    const bookings = getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return { success: false, message: 'Booking not found.' };

    const booking = bookings[idx];
    const events = getApprovedEvents();
    const event = events.find(e => e.title === booking.eventTitle);
    if (event) {
      event.spots = Math.min(event.capacity, event.spots + (booking.groupSize || 1));
      setApprovedEvents(events);
    }

    bookings.splice(idx, 1);
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));

    addNotification({
      title: 'Pass Canceled',
      message: `Your booking for "${booking.eventTitle}" was canceled and spot released.`,
      link: 'my_events.html'
    });

    return { success: true, message: 'Booking successfully canceled.' };
  }

  function getUserBookings(email) {
    const bookings = getBookings();
    if (!email) return bookings;
    return bookings.filter(b => b.attendeeEmail.toLowerCase() === email.toLowerCase());
  }

  // --- Skill Matchmaking Engine ---
  function calculateSynergyScore(userSkills = [], lookingForText = '', currentSquadRoles = []) {
    const userSkillsArr = Array.isArray(userSkills) ? userSkills : [];
    const normalizedUser = userSkillsArr.map(s => String(s).toLowerCase().trim());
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

    normalizedUser.forEach(skill => {
      if (lookingLower.includes(skill)) {
        score += 14;
        matchedSkills.push(skill);
      }
    });

    let userPillars = 0;
    Object.values(keyCategories).forEach(cat => {
      if (cat.some(k => normalizedUser.some(u => u.includes(k) || k.includes(u)))) userPillars++;
    });

    score += userPillars * 5;
    score = Math.min(98, Math.max(50, score));

    const breakdown = {
      frontend: normalizedUser.some(s => keyCategories.frontend.some(k => s.includes(k))) ? 90 : 35,
      backend: normalizedUser.some(s => keyCategories.backend.some(k => s.includes(k))) ? 85 : 30,
      ai: normalizedUser.some(s => keyCategories.ai.some(k => s.includes(k))) ? 95 : 25,
      design: normalizedUser.some(s => keyCategories.design.some(k => s.includes(k))) ? 88 : 40,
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

  // --- Live Hub APIs ---
  function getLiveQuestions() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.LIVE_QUESTIONS)) || [];
    } catch (e) {
      return [];
    }
  }

  function submitLiveQuestion(author, text) {
    const list = getLiveQuestions();
    const newQ = {
      id: 'q-' + Date.now(),
      author: author || 'Attendee',
      question: text,
      upvotes: 1,
      answered: false
    };
    list.unshift(newQ);
    localStorage.setItem(STORAGE_KEYS.LIVE_QUESTIONS, JSON.stringify(list));
    return list;
  }

  function upvoteLiveQuestion(id) {
    const list = getLiveQuestions();
    const q = list.find(item => item.id === id);
    if (q) {
      q.upvotes++;
      localStorage.setItem(STORAGE_KEYS.LIVE_QUESTIONS, JSON.stringify(list));
    }
    return list;
  }

  function getProjectShowcase() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECT_SHOWCASE)) || [];
    } catch (e) {
      return [];
    }
  }

  function submitProject(data) {
    const list = getProjectShowcase();
    const newProj = {
      id: 'proj-' + Date.now(),
      squadName: data.squadName,
      title: data.title,
      tags: data.tags || ['Web', 'AI'],
      votes: 1,
      repo: data.repo || 'https://github.com'
    };
    list.unshift(newProj);
    localStorage.setItem(STORAGE_KEYS.PROJECT_SHOWCASE, JSON.stringify(list));
    return list;
  }

  function voteProject(id) {
    const list = getProjectShowcase();
    const proj = list.find(p => p.id === id);
    if (proj) {
      proj.votes++;
      localStorage.setItem(STORAGE_KEYS.PROJECT_SHOWCASE, JSON.stringify(list));
    }
    return list;
  }

  function getClaimedDrops() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CLAIMED_DROPS)) || [];
    } catch (e) {
      return [];
    }
  }

  function claimSecretDrop(code) {
    const validCodes = {
      'HACK-AI-2026': { title: 'AI Synthesizer 2026', rarity: 'Legendary', event: 'HackCampus 2026' },
      'CULTURE-AURA': { title: 'Indie Stage Performer', rarity: 'Epic', event: 'Aura 2026' },
      'CAMPUS-VIP': { title: 'Campus Founding Member', rarity: 'Rare', event: 'All-Access' },
      'SPORTS-CHAMP': { title: 'Golden Boot Striker', rarity: 'Epic', event: 'Football Cup' }
    };

    const clean = code.trim().toUpperCase();
    if (!validCodes[clean]) {
      return { success: false, message: 'Invalid or expired attendance badge code.' };
    }

    const claimed = getClaimedDrops();
    if (claimed.includes(clean)) {
      return { success: false, message: 'You have already claimed this event badge.' };
    }

    claimed.push(clean);
    localStorage.setItem(STORAGE_KEYS.CLAIMED_DROPS, JSON.stringify(claimed));

    const user = getCurrentUser();
    if (user) {
      if (!user.badges) user.badges = [];
      if (!user.badges.includes(validCodes[clean].title)) {
        user.badges.push(validCodes[clean].title);
        updateCurrentUserProfile({ badges: user.badges });
      }
    }

    addNotification({
      title: 'Attendance Badge Unlocked',
      message: `Claimed "${validCodes[clean].title}" (${validCodes[clean].rarity}).`,
      link: 'profile.html'
    });

    return { success: true, badge: validCodes[clean] };
  }

  // --- Notifications APIs ---
  function getNotifications() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) || [];
    } catch (e) {
      return [];
    }
  }

  function addNotification({ title, message, link }) {
    const list = getNotifications();
    list.unshift({
      id: 'notif-' + Date.now(),
      title,
      message,
      time: 'Just now',
      read: false,
      link: link || '#'
    });
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  }

  function markAllNotificationsRead() {
    const list = getNotifications();
    list.forEach(n => n.read = true);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  }

  function getUnreadNotificationCount() {
    return getNotifications().filter(n => !n.read).length;
  }

  // --- Reviews & Gallery APIs ---
  function getReviews() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.REVIEWS)) || [];
    } catch (e) {
      return [];
    }
  }

  function addReview(reviewData) {
    const list = getReviews();
    const newRev = {
      id: 'rev-' + Date.now(),
      eventTitle: reviewData.eventTitle,
      reviewerName: reviewData.reviewerName || 'Student',
      reviewerBranch: reviewData.reviewerBranch || 'General',
      rating: parseInt(reviewData.rating) || 5,
      comment: reviewData.comment,
      date: new Date().toISOString().split('T')[0],
      photoUrl: reviewData.photoUrl || ''
    };
    list.unshift(newRev);
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(list));

    const events = getApprovedEvents();
    const evt = events.find(e => e.title === reviewData.eventTitle);
    if (evt) {
      const eventReviews = list.filter(r => r.eventTitle === evt.title);
      const avg = (eventReviews.reduce((sum, r) => sum + r.rating, 0) / eventReviews.length).toFixed(1);
      evt.rating = parseFloat(avg);
      evt.reviewCount = eventReviews.length;
      setApprovedEvents(events);
    }

    addNotification({
      title: 'Review Published',
      message: `Your review for "${newRev.eventTitle}" is live.`,
      link: 'reviews.html'
    });

    return newRev;
  }

  // --- Squad Chat APIs ---
  function getSquadChats() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.SQUAD_CHATS)) || {};
    } catch (e) {
      return {};
    }
  }

  function getSquadMessages(squadName) {
    const chats = getSquadChats();
    return chats[squadName] || [];
  }

  function postSquadMessage(squadName, sender, role, message) {
    const chats = getSquadChats();
    if (!chats[squadName]) chats[squadName] = [];
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    chats[squadName].push({
      sender,
      role: role || 'Member',
      message,
      time: timeStr
    });
    localStorage.setItem(STORAGE_KEYS.SQUAD_CHATS, JSON.stringify(chats));
    return chats[squadName];
  }

  // --- Check-ins & Gate Desk APIs ---
  function getCheckIns() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS)) || {};
    } catch (e) {
      return {};
    }
  }

  function checkInTicket(ticketId) {
    const bookings = getBookings();
    const booking = bookings.find(b => b.id.toUpperCase() === ticketId.trim().toUpperCase());
    if (!booking) {
      return { success: false, message: 'Invalid Ticket ID. Pass not found in system.' };
    }

    const checkins = getCheckIns();
    if (checkins[booking.id]) {
      return {
        success: false,
        alreadyCheckedIn: true,
        checkedInAt: checkins[booking.id].time,
        booking,
        message: `Already checked in at ${checkins[booking.id].time}.`
      };
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    checkins[booking.id] = {
      time: timeStr,
      date: new Date().toISOString().split('T')[0],
      verifiedBy: getCurrentUser() ? getCurrentUser().name : 'Gate Staff'
    };
    localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify(checkins));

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
    const events = getApprovedEvents();
    const user = getCurrentUser();

    if (q.includes('live') || q.includes('now') || q.includes('ongoing')) {
      const liveEvts = events.filter(e => e.isLiveNow);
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
      const techIdx = events.findIndex(e => e.category === 'tech');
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

  // --- Reset to default ---
  function resetAllData() {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
    localStorage.setItem(STORAGE_KEYS.APPROVED_EVENTS, JSON.stringify(DEFAULT_EVENTS));
    localStorage.setItem(STORAGE_KEYS.PENDING_EVENTS, JSON.stringify(DEFAULT_PENDING_EVENTS));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(DEFAULT_NOTIFICATIONS));
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(DEFAULT_REVIEWS));
    localStorage.setItem(STORAGE_KEYS.LIVE_QUESTIONS, JSON.stringify(DEFAULT_LIVE_QUESTIONS));
    localStorage.setItem(STORAGE_KEYS.PROJECT_SHOWCASE, JSON.stringify(DEFAULT_PROJECTS));
    localStorage.setItem(STORAGE_KEYS.CLAIMED_DROPS, JSON.stringify(['CAMPUS-VIP']));
    localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify({}));
  }

  // --- UI Components Shared Helpers ---
  function renderSidebar(activeKey = 'home') {
    const user = getCurrentUser();
    const isAdmin = user && user.role === 'admin';
    const pendingCount = getPendingEvents().length;

    const navItems = [
      { key: 'home', label: 'Explore Events', iconName: 'compass', href: 'index.html' },
      { key: 'map', label: 'Campus Venues', iconName: 'map', href: 'map.html' },
      { key: 'group', label: 'Squad Matcher', iconName: 'users', href: 'find_group.html' },
      { key: 'my-events', label: 'My Passes & Pitches', iconName: 'ticket', href: 'my_events.html' },
      { key: 'pitch', label: 'Pitch an Event', iconName: 'lightbulb', href: 'new_event.html' },
      { key: 'reviews', label: 'Reviews & Gallery', iconName: 'star', href: 'reviews.html' },
      { key: 'profile', label: 'Profile & Credentials', iconName: 'award', href: 'profile.html' }
    ];

    if (isAdmin) {
      navItems.push({
        key: 'admin',
        label: 'Admin Approvals',
        iconName: 'shield',
        href: 'approveeventadminpage.html',
        badge: pendingCount > 0 ? pendingCount : null
      });
    }

    const navHtml = navItems.filter(item => item.key !== 'admin').map(item => `
      <a href="${item.href}" class="nav-link ${activeKey === item.key ? 'active' : ''}">
        <span class="icon">${icon(item.iconName)}</span>
        <span>${item.label}</span>
        ${item.badge ? `<span class="nav-badge ${item.badge === 'LIVE' ? 'live-pulsing' : 'danger'}">${item.badge === 'LIVE' ? '<span class="live-dot" style="background:#fff;"></span>LIVE' : item.badge}</span>` : ''}
      </a>
    `).join('');

    const userHtml = user ? `
      <div class="user-profile-brief">
        <a href="profile.html" class="user-avatar" title="View Profile">${escapeHtml(user.name.charAt(0).toUpperCase())}</a>
        <div class="user-info">
          <a href="profile.html" class="user-name" title="${escapeHtml(user.name)}">${escapeHtml(user.name)}</a>
          <div class="user-role-badge">${user.role === 'admin' ? 'Administrator' : user.role === 'organizer' ? 'Organizer' : 'Student'}</div>
        </div>
      </div>
      <button onclick="Store.logout()" class="btn-sidebar-action" title="Sign Out" aria-label="Sign Out">
        ${icon('logout')}
      </button>
    ` : `
      <a href="login.html" class="btn btn-primary btn-sm btn-block">Sign In / Register</a>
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
      <div class="sidebar-theme-row">
        <button type="button" class="sidebar-theme-btn" data-theme-toggle onclick="Store.toggleTheme()" aria-pressed="${getTheme() === 'dark'}">
          ${icon(getTheme() === 'dark' ? 'sun' : 'moon', 'cc-icon-sm')}
          <span>${getTheme() === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>
      <div class="sidebar-user">
        ${userHtml}
      </div>
    `;
  }

  function renderTopBarNotificationWidget() {
    const unread = getUnreadNotificationCount();
    const notifs = getNotifications().slice(0, 5);

    const itemsHtml = notifs.length === 0
      ? `<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">No notifications</div>`
      : notifs.map(n => `
          <a href="${n.link}" class="notif-item ${!n.read ? 'unread' : ''}" onclick="Store.markAllNotificationsRead()">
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
            <button onclick="Store.markAllNotificationsRead(); Store.refreshNotificationWidget();" style="font-size: 0.75rem; color: var(--primary); font-weight: 600;">
              Mark all read
            </button>
          </div>
          <div class="notif-list">
            ${itemsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function toggleNotificationTray() {
    const menu = document.getElementById('notifDropdownMenu');
    if (menu) {
      menu.classList.toggle('active');
    }
  }

  function refreshNotificationWidget() {
    const badge = document.getElementById('notifBadge');
    if (badge) badge.style.display = 'none';
    const unreadItems = document.querySelectorAll('.notif-item.unread');
    unreadItems.forEach(el => el.classList.remove('unread'));
  }

  function showToast(message, type = 'info') {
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
    toast.innerHTML = `
      <span style="color: ${color}; display: flex; align-items: center;">${iconHtml}</span>
      <div>${escapeHtml(message)}</div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 3400);
  }

  // --- Interactive Click Ripple, 3D Card Tilt & Micro-Animations ---
  function bind3DTilt(selector = '.tilt-3d') {
    document.querySelectorAll(selector).forEach(el => {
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

    // Close notification tray and mobile sidebar drawer when clicking outside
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
    getRejectedEvents,
    getCurrentUser,
    setCurrentUser,
    updateCurrentUserProfile,
    getUsers,
    registerUser,
    loginUser,
    logout,
    getCampusVenues,
    getVenueById,
    getApprovedEvents,
    setApprovedEvents,
    getPendingEvents,
    setPendingEvents,
    getLocalTodayStr,
    addDaysStr,
    isEventPast,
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
    getSquadChats,
    getSquadMessages,
    postSquadMessage,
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
    shareEvent
  };
})();
if (typeof window !== 'undefined') {
  window.Store = Store;
}
