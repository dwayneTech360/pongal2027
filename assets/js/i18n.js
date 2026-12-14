/**
 * Complete English & Tamil (தமிழ்) Internationalization Module.
 * Supports instant, zero-reload UI language switching.
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const LANG_STORAGE_KEY = 'pongal_portal_lang';

  const DICTIONARY = {
    en: {
      // Navigation & Brand
      brand_short: 'Pongal Portal',
      nav_home: 'Home',
      nav_games: 'Games',
      nav_winners: 'Winners',
      nav_admin: 'Admin Panel',
      lang_toggle_label: 'தமிழ்',
      lang_current: 'English',

      // Hero & Home
      hero_badge: 'Thai Pongal Harvest Celebration',
      hero_explore_games: 'Explore All Games',
      hero_view_winners: 'View Winners List',
      stat_total_games: 'Total Games',
      stat_completed_games: 'Completed Games',
      stat_upcoming_games: 'Upcoming & Live',
      stat_total_winners: 'Total Winners',
      home_categories_kicker: 'Age Divisions',
      home_categories_title: 'Festival Game Categories',
      home_featured_kicker: 'Highlights',
      home_featured_title: 'Festival Games & Live Status',
      home_recent_winners_kicker: 'Hall of Honor',
      home_recent_winners_title: 'Latest Published Winners',
      view_all_games: 'View All Games',
      view_all_winners: 'View All Winners',

      // Games Listing & Details
      games_page_title: 'Festival Games Directory',
      games_page_subtitle: 'Browse all Pongal games organized by age category, game type, and live status.',
      search_games_placeholder: 'Search games in English or Tamil...',
      filter_all_categories: 'All Categories',
      filter_all_types: 'All Types',
      filter_all_statuses: 'All Statuses',
      type_individual: 'Individual',
      type_team: 'Team',
      status_upcoming: 'Coming Soon',
      status_in_progress: 'In Progress',
      status_completed: 'Completed',
      prizes_configured: 'Prizes',
      view_details: 'View Details',
      back_to_games: 'Back to Games',
      no_games_found: 'No games match your search or filters.',
      game_details_prizes_title: 'Prizes & Official Winners',
      game_details_no_results: 'Official results have not been published yet. Stay tuned!',
      game_details_draft_note: 'Results are currently being finalized by the organizers.',
      team_members_label: 'Team Members',
      captain_label: 'Captain',
      members_count: 'members',

      // Winners Page
      winners_page_title: 'Consolidated Winners List',
      winners_page_subtitle: 'Celebrate all individual champions and winning teams across every Pongal event.',
      search_winners_placeholder: 'Search winner, team, member, or game...',
      print_winners_btn: 'Print Winners List',
      no_winners_found: 'No published winners match your filter criteria.',
      winner_individual_label: 'Individual Winner',
      winner_team_label: 'Winning Team',

      // Footer
      footer_note: 'Managed dynamically with GitHub-hosted TXT storage.',
      footer_quick_links: 'Quick Links',

      // Admin Common
      admin_panel_title: 'Pongal Admin Portal',
      admin_nav_dashboard: 'Dashboard',
      admin_nav_categories: 'Age Categories',
      admin_nav_games: 'Games',
      admin_nav_participants: 'Participants',
      admin_nav_teams: 'Teams & Members',
      admin_nav_winners: 'Prizes & Winners',
      admin_nav_settings: 'Settings & Backups',
      admin_view_public: 'View Public Site',
      admin_logout: 'Logout',
      sync_mode_serverless: 'GitHub Connected (Serverless API)',
      sync_mode_pat: 'GitHub Connected (Operator Session)',
      sync_mode_sandbox: 'Local Sandbox Mode (Not pushed to GitHub)',
      sync_mode_offline: 'Not Connected',

      // Admin Actions & Messages
      btn_add: 'Add New',
      btn_save: 'Save to GitHub',
      btn_save_draft: 'Save Draft',
      btn_publish: 'Publish Results',
      btn_unpublish: 'Unpublish (Back to Draft)',
      btn_edit: 'Edit',
      btn_delete: 'Delete',
      btn_cancel: 'Cancel',
      btn_confirm_delete: 'Yes, Delete',
      btn_move_up: 'Move Up',
      btn_move_down: 'Move Down',
      btn_refresh: 'Refresh from GitHub',
      confirm_delete_title: 'Confirm Deletion',
      confirm_delete_body: 'Are you sure you want to delete this record? An automatic backup will be saved first.',
      save_success_github: 'Saved and committed to GitHub successfully!',
      save_success_sandbox: 'Saved to local browser storage (Sandbox Mode — NOT pushed to GitHub).',
      save_error_prefix: 'Save failed: ',
      loading_data: 'Loading latest data...',
      search_placeholder: 'Search...',
      actions_col: 'Actions',
      status_col: 'Status',
      enabled_label: 'Enabled',
      disabled_label: 'Disabled',
      order_label: 'Display Order',
      name_en_label: 'Name (English)',
      name_ta_label: 'Name (Tamil / தமிழ்)',
      desc_en_label: 'Description (English)',
      desc_ta_label: 'Description (Tamil / தமிழ்)',

      // Admin Login
      login_back_public: 'Back to Public Site',
      login_title: 'Pongal Admin Portal',
      login_subtitle: 'Sign in with your administrator username and password',
      login_username: 'Username',
      login_password: 'Password',
      login_submit: 'Sign In'
    },
    ta: {
      brand_short: 'பொங்கல் தளம்',
      nav_home: 'முகப்பு',
      nav_games: 'விளையாட்டுகள்',
      nav_winners: 'வெற்றியாளர்கள்',
      nav_admin: 'நிர்வாகம்',
      lang_toggle_label: 'English',
      lang_current: 'தமிழ்',

      hero_badge: 'தைப் பொங்கல் அறுவடைத் திருவிழா',
      hero_explore_games: 'விளையாட்டுகளைப் பார்க்க',
      hero_view_winners: 'வெற்றியாளர் பட்டியல்',
      stat_total_games: 'மொத்த விளையாட்டுகள்',
      stat_completed_games: 'முடிந்த போட்டிகள்',
      stat_upcoming_games: 'வரவிருக்கும் / நடப்பவை',
      stat_total_winners: 'மொத்த வெற்றியாளர்கள்',
      home_categories_kicker: 'வயதுப் பிரிவுகள்',
      home_categories_title: 'திருவிழா விளையாட்டுப் பிரிவுகள்',
      home_featured_kicker: 'சிறப்பம்சங்கள்',
      home_featured_title: 'விளையாட்டுகள் & நேரடி நிலை',
      home_recent_winners_kicker: 'வெற்றி மேடை',
      home_recent_winners_title: 'சமீபத்திய வெற்றியாளர்கள்',
      view_all_games: 'அனைத்து விளையாட்டுகள்',
      view_all_winners: 'அனைத்து வெற்றியாளர்கள்',

      games_page_title: 'திருவிழா விளையாட்டுகள் பட்டியல்',
      games_page_subtitle: 'வயதுப் பிரிவு, போட்டி வகை மற்றும் நிலை அடிப்படையில் அனைத்துப் பொங்கல் விளையாட்டுகளையும் காண்க.',
      search_games_placeholder: 'தமிழ் அல்லது ஆங்கிலத்தில் தேடவும்...',
      filter_all_categories: 'அனைத்துப் பிரிவுகள்',
      filter_all_types: 'அனைத்து வகைகள்',
      filter_all_statuses: 'அனைத்து நிலைகள்',
      type_individual: 'தனிநபர்',
      type_team: 'குழு',
      status_upcoming: 'விரைவில்',
      status_in_progress: 'நடைபெறுகிறது',
      status_completed: 'நிறைவடைந்தது',
      prizes_configured: 'பரிசுகள்',
      view_details: 'விவரம் காண்க',
      back_to_games: 'விளையாட்டுகளுக்குத் திரும்பு',
      no_games_found: 'உங்கள் தேடலுக்குப் பொருந்தும் விளையாட்டுகள் இல்லை.',
      game_details_prizes_title: 'பரிசுகள் & அதிகாரப்பூர்வ வெற்றியாளர்கள்',
      game_details_no_results: 'முடிவுகள் இன்னும் வெளியிடப்படவில்லை. விரைவில் எதிர்பாருங்கள்!',
      game_details_draft_note: 'முடிவுகள் தற்போது ஏற்பாட்டாளர்களால் சரிபார்க்கப்படுகின்றன.',
      team_members_label: 'குழு உறுப்பினர்கள்',
      captain_label: 'தலைவர்',
      members_count: 'உறுப்பினர்கள்',

      winners_page_title: 'ஒருங்கிணைந்த வெற்றியாளர்கள் பட்டியல்',
      winners_page_subtitle: 'அனைத்துப் பொங்கல் போட்டிகளின் தனிநபர் மற்றும் குழு வெற்றியாளர்களைக் கொண்டாடுவோம்.',
      search_winners_placeholder: 'வெற்றியாளர், குழு, உறுப்பினர் அல்லது விளையாட்டைத் தேடு...',
      print_winners_btn: 'வெற்றியாளர் பட்டியலை அச்சிடு',
      no_winners_found: 'தேர்ந்தெடுத்த வடிப்பானுக்குப் பொருந்தும் வெற்றியாளர்கள் இல்லை.',
      winner_individual_label: 'தனிநபர் வெற்றியாளர்',
      winner_team_label: 'வெற்றி பெற்ற குழு',

      footer_note: 'GitHub TXT கோப்புகள் மூலம் நேரடியாக நிர்வகிக்கப்படுகிறது.',
      footer_quick_links: 'விரைவு இணைப்புகள்',

      admin_panel_title: 'பொங்கல் நிர்வாகத் தளம்',
      admin_nav_dashboard: 'முகப்பு பலகை',
      admin_nav_categories: 'வயதுப் பிரிவுகள்',
      admin_nav_games: 'விளையாட்டுகள்',
      admin_nav_participants: 'பங்கேற்பாளர்கள்',
      admin_nav_teams: 'குழுக்கள் & உறுப்பினர்கள்',
      admin_nav_winners: 'பரிசுகள் & வெற்றியாளர்கள்',
      admin_nav_settings: 'அமைப்புகள் & காப்பு',
      admin_view_public: 'பொதுத் தளத்தைப் பார்க்க',
      admin_logout: 'வெளியேறு',
      sync_mode_serverless: 'GitHub இணைக்கப்பட்டது (Serverless API)',
      sync_mode_pat: 'GitHub இணைக்கப்பட்டது (Operator Session)',
      sync_mode_sandbox: 'உள்ளூர் சோதனை முறை (GitHub-க்கு சேமிக்கப்படாது)',
      sync_mode_offline: 'இணைக்கப்படவில்லை',

      btn_add: 'புதிதாக சேர்',
      btn_save: 'GitHub-ல் சேமி',
      btn_save_draft: 'வரைவாகச் சேமி',
      btn_publish: 'முடிவுகளை வெளியிடு',
      btn_unpublish: 'வெளியீட்டை நிறுத்து (வரைவு)',
      btn_edit: 'திருத்து',
      btn_delete: 'நீக்கு',
      btn_cancel: 'ரத்து செய்',
      btn_confirm_delete: 'ஆம், நீக்கு',
      btn_move_up: 'மேலே நகர்த்து',
      btn_move_down: 'கீழே நகர்த்து',
      btn_refresh: 'GitHub-லிருந்து புதுப்பி',
      confirm_delete_title: 'நீக்குவதை உறுதிப்படுத்து',
      confirm_delete_body: 'இந்தப் பதிவை நிச்சயமாக நீக்க வேண்டுமா? முதலில் தானியங்கி காப்புப் பிரதி சேமிக்கப்படும்.',
      save_success_github: 'தரவு GitHub-ல் வெற்றிகரமாகச் சேமிக்கப்பட்டது!',
      save_success_sandbox: 'உள்ளூர் உலாவியில் சேமிக்கப்பட்டது (சோதனை முறை — GitHub-ல் சேமிக்கப்படவில்லை).',
      save_error_prefix: 'சேமிப்பு தோல்வியடைந்தது: ',
      loading_data: 'சமீபத்திய தரவு ஏற்றப்படுகிறது...',
      search_placeholder: 'தேடு...',
      actions_col: 'செயல்கள்',
      status_col: 'நிலை',
      enabled_label: 'செயலில்',
      disabled_label: 'முடக்கப்பட்டது',
      order_label: 'வரிசை எண்',
      name_en_label: 'பெயர் (English)',
      name_ta_label: 'பெயர் (தமிழ்)',
      desc_en_label: 'விளக்கம் (English)',
      desc_ta_label: 'விளக்கம் (தமிழ்)',

      // Admin Login
      login_back_public: 'பொதுத் தளத்திற்குத் திரும்பு',
      login_title: 'பொங்கல் நிர்வாகத் தளம்',
      login_subtitle: 'நிர்வாகி பயனர் பெயர் மற்றும் கடவுச்சொல் மூலம் உள்நுழையவும்',
      login_username: 'பயனர் பெயர்',
      login_password: 'கடவுச்சொல்',
      login_submit: 'உள்நுழைக'
    }
  };

  function getLang() {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'ta' ? 'ta' : 'en';
  }

  function setLang(lang) {
    const next = lang === 'ta' ? 'ta' : 'en';
    localStorage.setItem(LANG_STORAGE_KEY, next);
    document.documentElement.lang = next;
    applyTranslations();
    window.dispatchEvent(new CustomEvent('pongal:langchange', { detail: { lang: next } }));
    return next;
  }

  function toggleLang() {
    return setLang(getLang() === 'en' ? 'ta' : 'en');
  }

  function t(key) {
    const lang = getLang();
    return (DICTIONARY[lang] && DICTIONARY[lang][key]) || DICTIONARY.en[key] || key;
  }

  function pickBi(obj, fallback = '') {
    if (!obj) return fallback;
    if (typeof obj === 'string') return obj;
    const lang = getLang();
    return obj[lang] || obj.en || obj.ta || fallback;
  }

  function pickBiOther(obj) {
    if (!obj || typeof obj === 'string') return '';
    const lang = getLang();
    const other = lang === 'en' ? 'ta' : 'en';
    const primary = obj[lang] || '';
    const secondary = obj[other] || '';
    return secondary && secondary !== primary ? secondary : '';
  }

  function applyTranslations(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key));
    });
  }

  document.documentElement.lang = getLang();

  PongalPortal.i18n = {
    DICTIONARY,
    getLang,
    setLang,
    toggleLang,
    t,
    pickBi,
    pickBiOther,
    applyTranslations
  };
})(window);
