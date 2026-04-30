// ============================================
// COMMAND CENTER - MAIN LANDING PAGE
// ============================================

registerPage('main', async function(container) {

  // ============================================
  // THEME TOKENS
  // ============================================
  const T = {
    // Backgrounds
    pageBg:      '#0f1219',
    navBg:       '#161b26',
    navBorder:   '#1e2536',
    heroBg:      'linear-gradient(135deg,#111827 0%,#0f1729 50%,#131525 100%)',
    contentBg:   '#0f1219',
    cardBg:      '#1a2035',
    cardBorder:  '#242d42',
    cardHover:   '#1e2744',
    cardHoverBorder: '#2d3a56',
    cardHoverShadow: '0 8px 32px rgba(0,148,144,0.08)',
    inputBg:     '#111827',
    inputBorder: '#1e2536',
    inputFocus:  '#009490',
    modalBg:     '#1a2035',
    modalBorder: '#242d42',
    modalOverlay:'rgba(0,0,0,0.7)',
    menuBg:      '#1a2035',
    menuBorder:  '#242d42',
    menuHover:   '#222c44',
    skeletonBg:  '#242d42',
    divider:     '#1e2536',
    // Text
    textPrimary: '#e2e8f0',
    textSecondary:'#94a3b8',
    textMuted:   '#64748b',
    textDim:     '#475569',
    // Accent
    accent:      '#009490',
    accentLight: '#2BB5B6',
    accentGlow:  'rgba(0,148,144,0.15)',
    accentShadow:'0 2px 12px rgba(0,148,144,0.3)',
    // Status
    liveGreen:   '#10b981',
    liveBg:      'rgba(16,185,129,0.12)',
    draftGray:   '#64748b',
    draftBg:     'rgba(100,116,139,0.12)',
    dangerRed:   '#ef4444',
    dangerBg:    'rgba(239,68,68,0.12)',
    dangerBorder:'rgba(239,68,68,0.25)',
    // Badges
    badgeTeal:   { bg: 'rgba(0,148,144,0.12)', text: '#2BB5B6' },
    badgePurple: { bg: 'rgba(139,92,246,0.12)', text: '#a78bfa' },
    badgeAmber:  { bg: 'rgba(217,119,6,0.12)', text: '#fbbf24' },
    badgeGreen:  { bg: 'rgba(16,185,129,0.12)', text: '#34d399' },
  };

  // ============================================
  // STATE
  // ============================================
  let apps = null;
  let activeView = 'dashboard'; // 'dashboard' | 'items' | 'apps'
  let viewMode = 'grid';  // 'grid' | 'list'  (apps view only)
  let appsLoading = true;

  // ============================================
  // RENDER
  // ============================================

  function render() {
    container.innerHTML = '';

    const wrap = document.createElement('div');
    const needsFixedHeight = activeView === 'items';
    wrap.style.cssText = (needsFixedHeight ? 'height:100vh;overflow:hidden;' : 'min-height:100vh;') + 'display:flex;flex-direction:column;background:' + T.pageBg + ';';

    // ---- TOP NAV BAR ----
    const nav = document.createElement('header');
    nav.style.cssText = 'background:' + T.navBg + ';border-bottom:1px solid ' + T.navBorder + ';padding:0 28px;display:flex;align-items:center;gap:0;height:56px;position:sticky;top:0;z-index:50;';

    // Logo
    const logo = document.createElement('div');
    logo.style.cssText = 'display:flex;align-items:center;gap:10px;margin-right:32px;cursor:pointer;';
    logo.innerHTML = '<div style="width:30px;height:30px;background:linear-gradient(135deg,' + T.accent + ',' + T.accentLight + ');border-radius:7px;display:flex;align-items:center;justify-content:center;"><span class="material-icons" style="color:white;font-size:16px;">dashboard_customize</span></div><div><div style="font-size:14px;font-weight:700;color:' + T.textPrimary + ';line-height:1.2;">App Builder</div><div style="font-size:9px;color:' + T.textMuted + ';font-weight:500;letter-spacing:0.06em;">REWST PLATFORM</div></div>';
    logo.onclick = () => { activeView = 'dashboard'; render(); };
    nav.appendChild(logo);

    // Nav items
    const navViews = [
      { key: 'dashboard', label: 'Dashboard', icon: 'home' },
      { key: 'items',     label: 'Items',     icon: 'widgets',  badge: window.__workflowManager ? window.__workflowManager.getCount() : null },
      { key: 'apps',      label: 'My Apps',   icon: 'apps',     badge: apps ? apps.length : null },
    ];
    const navGroup = document.createElement('div');
    navGroup.style.cssText = 'display:flex;align-items:stretch;gap:0;flex:1;height:100%;';
    navViews.forEach(v => {
      const isActive = activeView === v.key;
      const btn = document.createElement('button');
      btn.style.cssText = 'display:flex;align-items:center;gap:6px;padding:0 18px;border:none;border-bottom:2px solid ' + (isActive ? T.accent : 'transparent') + ';background:transparent;color:' + (isActive ? T.accentLight : T.textMuted) + ';font-size:12px;font-weight:' + (isActive ? '600' : '500') + ';cursor:pointer;font-family:inherit;transition:all 0.15s;';
      btn.innerHTML = '<span class="material-icons" style="font-size:15px;">' + v.icon + '</span>' + v.label + (v.badge !== null && v.badge !== undefined ? '<span style="background:' + (isActive ? T.accentGlow : T.cardBg) + ';color:' + (isActive ? T.accentLight : T.textMuted) + ';padding:1px 7px;border-radius:10px;font-size:10px;">' + v.badge + '</span>' : '');
      btn.onmouseenter = function() { if (!isActive) { this.style.color = T.textSecondary; this.style.borderBottomColor = T.divider; } };
      btn.onmouseleave = function() { if (!isActive) { this.style.color = T.textMuted; this.style.borderBottomColor = 'transparent'; } };
      btn.onclick = () => { activeView = v.key; render(); };
      navGroup.appendChild(btn);
    });
    nav.appendChild(navGroup);

    // Right actions
    const navRight = document.createElement('div');
    navRight.style.cssText = 'display:flex;align-items:center;gap:8px;';
    navRight.innerHTML = '<button id="btn-create-form" style="display:flex;align-items:center;gap:5px;padding:6px 14px;background:transparent;color:' + T.accentLight + ';border:1px solid ' + T.accent + ';border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;transition:all 0.15s;font-family:inherit;"><span class="material-icons" style="font-size:14px;">assignment</span>New Form</button><button id="btn-create-new" style="display:flex;align-items:center;gap:5px;padding:6px 14px;background:' + T.accent + ';color:white;border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;box-shadow:' + T.accentShadow + ';transition:all 0.15s;font-family:inherit;"><span class="material-icons" style="font-size:14px;">add</span>New App</button>';
    nav.appendChild(navRight);
    wrap.appendChild(nav);

    // ---- CONTENT AREA ----
    const content = document.createElement('div');

    if (activeView === 'items') {
      content.style.cssText = 'flex:1;display:flex;overflow:hidden;';
      if (window.__workflowManager) {
        window.__workflowManager.renderInto(content);
      } else {
        content.style.cssText = 'padding:24px 32px;';
        content.innerHTML = '<div style="text-align:center;padding:60px;color:' + T.textMuted + ';">Loading...</div>';
      }
    } else if (activeView === 'apps') {
      content.style.cssText = 'padding:24px 32px 48px;';
      renderAppsTab(content);
    } else {
      content.style.cssText = 'padding:32px;';
      renderDashboard(content);
    }

    wrap.appendChild(content);
    container.appendChild(wrap);

    // Animate stat numbers in dashboard
    wrap.querySelectorAll('[data-stat]').forEach(el => {
      const val = parseInt(el.textContent);
      if (val > 0) RewstDOM.animateNumber(el, String(val), 600);
    });

    // ---- EVENT BINDINGS ----
    wrap.querySelector('#btn-create-new').onclick = () => { navigateTo('builder'); };
    wrap.querySelector('#btn-create-new').onmouseenter = function() { this.style.transform = 'translateY(-1px)'; this.style.boxShadow = '0 4px 20px rgba(0,148,144,0.4)'; };
    wrap.querySelector('#btn-create-new').onmouseleave = function() { this.style.transform = ''; this.style.boxShadow = T.accentShadow; };
    wrap.querySelector('#btn-create-form').onclick = () => { showCreateFormModal(); };
    wrap.querySelector('#btn-create-form').onmouseenter = function() { this.style.background = T.accentGlow; this.style.borderColor = T.accentLight; };
    wrap.querySelector('#btn-create-form').onmouseleave = function() { this.style.background = 'transparent'; this.style.borderColor = T.accent; };
  }

  // ============================================
  // DASHBOARD VIEW
  // ============================================

  function renderDashboard(content) {
    const appCount = apps ? apps.length : 0;
    const liveCount = apps ? apps.filter(a => a.isLive).length : 0;
    const wm = window.__workflowManager;
    const workflowCount = wm ? wm.getWorkflowCount() : 0;
    const formCount = wm ? wm.getFormCount() : 0;

    // Greeting / title
    const titleRow = document.createElement('div');
    titleRow.style.cssText = 'margin-bottom:28px;';
    titleRow.innerHTML = '<div style="font-size:24px;font-weight:700;color:' + T.textPrimary + ';margin-bottom:4px;">Command Center</div><div style="font-size:13px;color:' + T.textMuted + ';">Overview of your Rewst platform</div>';
    content.appendChild(titleRow);

    // Stats grid
    const statsGrid = document.createElement('div');
    statsGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-bottom:32px;';
    const statItems = [
      { label: 'Workflows', value: workflowCount, icon: 'account_tree', color: T.accentLight, glow: T.accentGlow, action: () => { activeView = 'items'; render(); } },
      { label: 'Forms',     value: formCount,     icon: 'assignment',   color: '#fbbf24',    glow: 'rgba(251,191,36,0.12)', action: () => { activeView = 'items'; render(); } },
      { label: 'Total Apps',value: appCount,      icon: 'apps',         color: '#34d399',    glow: 'rgba(52,211,153,0.12)', action: () => { activeView = 'apps'; render(); } },
      { label: 'Published', value: liveCount,     icon: 'public',       color: '#a78bfa',    glow: 'rgba(167,139,250,0.12)', action: () => { activeView = 'apps'; render(); } },
    ];
    statItems.forEach(s => {
      const card = document.createElement('div');
      card.style.cssText = 'background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:12px;padding:20px;display:flex;align-items:center;gap:16px;cursor:pointer;transition:all 0.2s;';
      card.onmouseenter = function() { this.style.borderColor = s.color; this.style.boxShadow = '0 0 20px ' + s.glow; this.style.transform = 'translateY(-1px)'; };
      card.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.boxShadow = 'none'; this.style.transform = ''; };
      card.innerHTML = '<div style="width:48px;height:48px;background:' + s.glow + ';border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><span class="material-icons" style="color:' + s.color + ';font-size:24px;">' + s.icon + '</span></div><div><div style="font-size:26px;font-weight:700;color:' + T.textPrimary + ';line-height:1;" data-stat="' + s.label + '">' + s.value + '</div><div style="font-size:12px;color:' + T.textMuted + ';margin-top:3px;">' + s.label + '</div></div>';
      card.onclick = s.action;
      statsGrid.appendChild(card);
    });
    content.appendChild(statsGrid);

    // Quick access row
    const quickRow = document.createElement('div');
    quickRow.style.cssText = 'margin-bottom:28px;';
    quickRow.innerHTML = '<div style="font-size:13px;font-weight:600;color:' + T.textMuted + ';text-transform:uppercase;letter-spacing:0.07em;margin-bottom:12px;">Quick Access</div>';
    const quickBtns = document.createElement('div');
    quickBtns.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';
    [
      { label: 'Browse Items', icon: 'widgets',           action: () => { activeView = 'items'; render(); } },
      { label: 'My Apps',      icon: 'apps',              action: () => { activeView = 'apps'; render(); } },
      { label: 'New App',      icon: 'add_circle_outline', action: () => navigateTo('builder') },
      { label: 'New Form',     icon: 'assignment',        action: () => showCreateFormModal() },
    ].forEach(b => {
      const btn = document.createElement('button');
      btn.style.cssText = 'display:flex;align-items:center;gap:7px;padding:10px 18px;background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:8px;color:' + T.textSecondary + ';font-size:12px;font-weight:500;cursor:pointer;transition:all 0.15s;font-family:inherit;';
      btn.innerHTML = '<span class="material-icons" style="font-size:16px;">' + b.icon + '</span>' + b.label;
      btn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; this.style.background = T.accentGlow; };
      btn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textSecondary; this.style.background = T.cardBg; };
      btn.onclick = b.action;
      quickBtns.appendChild(btn);
    });
    quickRow.appendChild(quickBtns);
    content.appendChild(quickRow);

    // Recent apps preview (if data loaded)
    if (apps && apps.length > 0) {
      const recentSection = document.createElement('div');
      recentSection.innerHTML = '<div style="font-size:13px;font-weight:600;color:' + T.textMuted + ';text-transform:uppercase;letter-spacing:0.07em;margin-bottom:12px;">Recent Apps</div>';
      const recentGrid = document.createElement('div');
      recentGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;';
      apps.slice(0, 6).forEach(app => { recentGrid.appendChild(renderAppCard(app)); });
      recentSection.appendChild(recentGrid);
      content.appendChild(recentSection);
    }
  }

  // ============================================
  // APPS TAB
  // ============================================

  function renderAppsTab(content) {
    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;';
    toolbar.innerHTML = `
      <div style="position:relative;width:320px;">
        <span class="material-icons" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:${T.textMuted};font-size:18px;">search</span>
        <input id="app-search" type="text" placeholder="Search apps..." style="
          width:100%;padding:9px 12px 9px 38px;border:1px solid ${T.inputBorder};border-radius:8px;
          font-size:13px;outline:none;background:${T.inputBg};color:${T.textPrimary};
          transition:border-color 0.15s;font-family:inherit;
        ">
      </div>
      <div style="display:flex;gap:4px;background:${T.cardBg};border:1px solid ${T.cardBorder};border-radius:8px;padding:3px;">
        <button id="view-grid" title="Grid view" style="padding:6px 8px;border:none;border-radius:5px;cursor:pointer;transition:all 0.15s;
          background:${viewMode === 'grid' ? T.accentGlow : 'transparent'};">
          <span class="material-icons" style="font-size:18px;color:${viewMode === 'grid' ? T.accentLight : T.textMuted};">grid_view</span>
        </button>
        <button id="view-list" title="List view" style="padding:6px 8px;border:none;border-radius:5px;cursor:pointer;transition:all 0.15s;
          background:${viewMode === 'list' ? T.accentGlow : 'transparent'};">
          <span class="material-icons" style="font-size:18px;color:${viewMode === 'list' ? T.accentLight : T.textMuted};">view_list</span>
        </button>
      </div>
    `;
    content.appendChild(toolbar);

    // View toggle handlers
    toolbar.querySelector('#view-grid').onclick = () => { if (viewMode !== 'grid') { viewMode = 'grid'; render(); } };
    toolbar.querySelector('#view-list').onclick = () => { if (viewMode !== 'list') { viewMode = 'list'; render(); } };

    // App container
    const grid = document.createElement('div');
    grid.id = 'app-grid';

    if (viewMode === 'grid') {
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px;';
    } else {
      grid.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    }

    if (appsLoading) {
      for (let i = 0; i < 6; i++) {
        const skel = document.createElement('div');
        skel.style.cssText = 'background:' + T.cardBg + ';border-radius:12px;padding:22px;border:1px solid ' + T.cardBorder + ';';
        skel.innerHTML = `
          <div class="animate-pulse">
            <div style="display:flex;justify-content:space-between;margin-bottom:14px;">
              <div style="height:18px;width:55%;background:${T.skeletonBg};border-radius:6px;"></div>
              <div style="height:22px;width:55px;background:${T.skeletonBg};border-radius:12px;"></div>
            </div>
            <div style="height:12px;width:75%;background:${T.skeletonBg};border-radius:4px;margin-bottom:18px;"></div>
            <div style="display:flex;gap:10px;">
              <div style="height:12px;width:25%;background:${T.skeletonBg};border-radius:4px;"></div>
              <div style="height:12px;width:25%;background:${T.skeletonBg};border-radius:4px;"></div>
            </div>
          </div>
        `;
        grid.appendChild(skel);
      }
    } else if (!apps || apps.length === 0) {
      grid.style.cssText = '';
      grid.innerHTML = `
        <div style="text-align:center;padding:60px 20px;background:${T.cardBg};border-radius:14px;border:2px dashed ${T.cardBorder};">
          <span class="material-icons" style="font-size:48px;color:${T.textMuted};margin-bottom:12px;display:block;">rocket_launch</span>
          <div style="font-size:17px;font-weight:700;color:${T.textPrimary};margin-bottom:8px;">No apps yet</div>
          <div style="font-size:13px;color:${T.textMuted};margin-bottom:20px;">Create your first app to get started</div>
          <button onclick="navigateTo('builder')" style="
            padding:10px 24px;background:${T.accent};color:white;border:none;border-radius:8px;
            font-size:13px;font-weight:600;cursor:pointer;box-shadow:${T.accentShadow};
          ">Create Your First App</button>
        </div>
      `;
    } else {
      apps.forEach(app => {
        grid.appendChild(viewMode === 'grid' ? renderAppCard(app) : renderAppListRow(app));
      });
    }

    content.appendChild(grid);

    // Search handler
    const searchInput = toolbar.querySelector('#app-search');
    searchInput.onfocus = function() { this.style.borderColor = T.accent; this.style.boxShadow = '0 0 0 2px ' + T.accentGlow; };
    searchInput.onblur = function() { this.style.borderColor = T.inputBorder; this.style.boxShadow = 'none'; };
    searchInput.oninput = function() {
      const term = this.value.toLowerCase();
      const gridEl = document.getElementById('app-grid');
      if (!gridEl || !apps) return;
      gridEl.innerHTML = '';
      const filtered = apps.filter(a =>
        (a.name || '').toLowerCase().includes(term) ||
        (a.domain || '').toLowerCase().includes(term)
      );
      if (filtered.length === 0) {
        gridEl.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:' + T.textMuted + ';">No apps match your search</div>';
      } else {
        filtered.forEach(a => gridEl.appendChild(viewMode === 'grid' ? renderAppCard(a) : renderAppListRow(a)));
      }
    };
  }

  function renderAppCard(app) {
    const card = document.createElement('div');
    const isLive = app.isLive;
    const pageCount = app.pages?.length || 0;
    const domain = app.domain || '';
    const updatedAgo = app.updatedAt ? timeAgo(parseInt(app.updatedAt)) : '';

    card.style.cssText = `
      background:${T.cardBg};border-radius:12px;padding:22px;cursor:pointer;
      border:1px solid ${T.cardBorder};transition:all 0.2s;position:relative;
    `;
    card.onmouseenter = function() {
      this.style.transform = 'translateY(-2px)';
      this.style.background = T.cardHover;
      this.style.borderColor = T.cardHoverBorder;
      this.style.boxShadow = T.cardHoverShadow;
    };
    card.onmouseleave = function() {
      this.style.transform = '';
      this.style.background = T.cardBg;
      this.style.borderColor = T.cardBorder;
      this.style.boxShadow = 'none';
    };

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
        <div style="font-size:14px;font-weight:700;color:${T.textPrimary};flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${app.name || 'Untitled App'}
        </div>
        <div style="
          padding:3px 10px;border-radius:20px;font-size:10px;font-weight:600;flex-shrink:0;margin-left:8px;
          background:${isLive ? T.liveBg : T.draftBg};color:${isLive ? T.liveGreen : T.draftGray};
        ">${isLive ? 'Live' : 'Draft'}</div>
      </div>
      <div style="font-size:12px;color:${T.textMuted};margin-bottom:14px;display:flex;align-items:center;gap:4px;">
        <span class="material-icons" style="font-size:13px;">language</span>
        ${domain}
      </div>
      <div style="display:flex;align-items:center;gap:14px;padding-top:12px;border-top:1px solid ${T.divider};">
        <div style="font-size:11px;color:${T.textMuted};display:flex;align-items:center;gap:4px;">
          <span class="material-icons" style="font-size:13px;">description</span>
          ${pageCount} page${pageCount !== 1 ? 's' : ''}
        </div>
        ${updatedAgo ? `<div style="font-size:11px;color:${T.textMuted};display:flex;align-items:center;gap:4px;">
          <span class="material-icons" style="font-size:13px;">schedule</span>
          ${updatedAgo}
        </div>` : ''}
        <div style="margin-left:auto;display:flex;gap:4px;">
          <button data-action="open" data-domain="${domain}" title="Open live app" style="
            background:none;border:1px solid ${T.cardBorder};border-radius:5px;padding:3px 7px;cursor:pointer;
            display:flex;align-items:center;color:${T.textMuted};transition:all 0.15s;
          ">
            <span class="material-icons" style="font-size:14px;">open_in_new</span>
          </button>
          <button data-action="menu" data-app-id="${app.id}" title="More actions" style="
            background:none;border:1px solid ${T.cardBorder};border-radius:5px;padding:3px 5px;cursor:pointer;
            display:flex;align-items:center;color:${T.textMuted};transition:all 0.15s;
          ">
            <span class="material-icons" style="font-size:15px;">more_vert</span>
          </button>
        </div>
      </div>
    `;

    card.querySelector('[data-action="open"]').onclick = (e) => {
      e.stopPropagation();
      if (domain) window.open('https://' + domain + '/s/home', '_blank');
    };
    card.querySelector('[data-action="open"]').onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    card.querySelector('[data-action="open"]').onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };

    card.querySelector('[data-action="menu"]').onclick = (e) => {
      e.stopPropagation();
      showAppMenu(app, e.currentTarget);
    };
    card.querySelector('[data-action="menu"]').onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    card.querySelector('[data-action="menu"]').onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };

    card.onclick = () => { showAppDetail(app); };

    return card;
  }

  // ============================================
  // LIST VIEW ROW
  // ============================================

  function renderAppListRow(app) {
    const row = document.createElement('div');
    const isLive = app.isLive;
    const pageCount = app.pages?.length || 0;
    const domain = app.domain || '';
    const updatedAgo = app.updatedAt ? timeAgo(parseInt(app.updatedAt)) : '';

    row.style.cssText = `
      background:${T.cardBg};border-radius:10px;padding:14px 20px;cursor:pointer;
      border:1px solid ${T.cardBorder};transition:all 0.15s;
      display:flex;align-items:center;gap:16px;
    `;
    row.onmouseenter = function() {
      this.style.background = T.cardHover;
      this.style.borderColor = T.cardHoverBorder;
    };
    row.onmouseleave = function() {
      this.style.background = T.cardBg;
      this.style.borderColor = T.cardBorder;
    };

    row.innerHTML = `
      <div style="flex:1;min-width:0;display:flex;align-items:center;gap:12px;">
        <div style="font-size:13px;font-weight:700;color:${T.textPrimary};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:180px;max-width:280px;">
          ${app.name || 'Untitled App'}
        </div>
        <div style="
          padding:3px 9px;border-radius:20px;font-size:10px;font-weight:600;flex-shrink:0;
          background:${isLive ? T.liveBg : T.draftBg};color:${isLive ? T.liveGreen : T.draftGray};
        ">${isLive ? 'Live' : 'Draft'}</div>
      </div>
      <div style="font-size:11px;color:${T.textMuted};display:flex;align-items:center;gap:4px;min-width:180px;">
        <span class="material-icons" style="font-size:13px;">language</span>
        ${domain}
      </div>
      <div style="font-size:11px;color:${T.textMuted};display:flex;align-items:center;gap:4px;min-width:80px;">
        <span class="material-icons" style="font-size:13px;">description</span>
        ${pageCount} page${pageCount !== 1 ? 's' : ''}
      </div>
      <div style="font-size:11px;color:${T.textMuted};display:flex;align-items:center;gap:4px;min-width:80px;">
        ${updatedAgo ? `<span class="material-icons" style="font-size:13px;">schedule</span>${updatedAgo}` : ''}
      </div>
      <div style="display:flex;gap:4px;flex-shrink:0;">
        <button data-action="open" data-domain="${domain}" title="Open live app" style="
          background:none;border:1px solid ${T.cardBorder};border-radius:5px;padding:3px 7px;cursor:pointer;
          display:flex;align-items:center;color:${T.textMuted};transition:all 0.15s;
        ">
          <span class="material-icons" style="font-size:14px;">open_in_new</span>
        </button>
        <button data-action="menu" data-app-id="${app.id}" title="More actions" style="
          background:none;border:1px solid ${T.cardBorder};border-radius:5px;padding:3px 5px;cursor:pointer;
          display:flex;align-items:center;color:${T.textMuted};transition:all 0.15s;
        ">
          <span class="material-icons" style="font-size:15px;">more_vert</span>
        </button>
      </div>
    `;

    row.querySelector('[data-action="open"]').onclick = (e) => {
      e.stopPropagation();
      if (domain) window.open('https://' + domain + '/s/home', '_blank');
    };
    row.querySelector('[data-action="menu"]').onclick = (e) => {
      e.stopPropagation();
      showAppMenu(app, e.currentTarget);
    };
    row.onclick = () => { showAppDetail(app); };

    return row;
  }

  // ============================================
  // APP DETAIL MODAL
  // ============================================

  function showAppDetail(app) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:fixed;inset:0;background:${T.modalOverlay};z-index:9999;
      display:flex;align-items:center;justify-content:center;padding:20px;
      backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
    `;
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    const modal = document.createElement('div');
    modal.style.cssText = `
      background:${T.modalBg};border:1px solid ${T.modalBorder};border-radius:14px;
      width:640px;max-width:95vw;max-height:85vh;overflow-y:auto;
      box-shadow:0 25px 60px rgba(0,0,0,0.5);
    `;

    const isLive = app.isLive;
    const pages = app.pages || [];
    const domain = app.domain || '';

    modal.innerHTML = `
      <div style="padding:22px 26px 14px;border-bottom:1px solid ${T.divider};display:flex;align-items:flex-start;justify-content:space-between;">
        <div>
          <div style="font-size:18px;font-weight:700;color:${T.textPrimary};">${app.name || 'Untitled'}</div>
          <div style="font-size:12px;color:${T.textMuted};margin-top:4px;display:flex;align-items:center;gap:6px;">
            <span class="material-icons" style="font-size:14px;">language</span>
            <a href="https://${domain}/s/home" target="_blank" style="color:${T.accentLight};text-decoration:none;">${domain}</a>
            <span style="padding:2px 8px;border-radius:12px;font-size:10px;font-weight:600;
              background:${isLive ? T.liveBg : T.draftBg};color:${isLive ? T.liveGreen : T.draftGray};">
              ${isLive ? 'LIVE' : 'DRAFT'}
            </span>
          </div>
        </div>
        <button onclick="this.closest('[style*=fixed]').remove()" style="background:none;border:none;cursor:pointer;color:${T.textMuted};font-size:18px;">
          <span class="material-icons">close</span>
        </button>
      </div>

      <div style="padding:18px 26px;">
        <div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap;">
          <button data-detail-action="open" style="
            display:flex;align-items:center;gap:5px;padding:7px 14px;background:${T.accent};color:white;
            border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;
          "><span class="material-icons" style="font-size:15px;">open_in_new</span>Open App</button>
          <button data-detail-action="toggle-publish" style="
            display:flex;align-items:center;gap:5px;padding:7px 14px;
            background:${isLive ? T.dangerBg : T.badgeGreen.bg};color:${isLive ? T.dangerRed : T.liveGreen};
            border:1px solid ${isLive ? T.dangerBorder : 'rgba(16,185,129,0.25)'};border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;
          "><span class="material-icons" style="font-size:15px;">${isLive ? 'unpublished' : 'publish'}</span>${isLive ? 'Unpublish' : 'Publish'}</button>
          <button data-detail-action="copy-link" style="
            display:flex;align-items:center;gap:5px;padding:7px 14px;background:${T.inputBg};color:${T.textSecondary};
            border:1px solid ${T.cardBorder};border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;
          "><span class="material-icons" style="font-size:15px;">content_copy</span>Copy Link</button>
          <button data-detail-action="delete" style="
            display:flex;align-items:center;gap:5px;padding:7px 14px;background:${T.dangerBg};color:${T.dangerRed};
            border:1px solid ${T.dangerBorder};border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;margin-left:auto;
          "><span class="material-icons" style="font-size:15px;">delete</span></button>
        </div>

        <div style="font-size:11px;font-weight:600;color:${T.textMuted};text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">
          Pages (${pages.length})
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          ${pages.length > 0 ? pages.map(p => `
            <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:${T.inputBg};border-radius:8px;border:1px solid ${T.divider};">
              <span class="material-icons" style="font-size:16px;color:${T.textMuted};">description</span>
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:600;color:${T.textPrimary};">${p.name || 'Unnamed'}</div>
                <div style="font-size:10px;color:${T.textMuted};">/${p.path || ''}</div>
              </div>
              <a href="https://${domain}/s/${p.path || ''}" target="_blank"
                style="color:${T.accentLight};font-size:11px;font-weight:600;text-decoration:none;display:flex;align-items:center;gap:3px;">
                Open <span class="material-icons" style="font-size:13px;">open_in_new</span>
              </a>
            </div>
          `).join('') : '<div style="text-align:center;padding:18px;color:' + T.textMuted + ';font-size:12px;">No pages</div>'}
        </div>

        ${app.createdBy?.username ? `<div style="margin-top:18px;font-size:10px;color:${T.textMuted};">
          Created by ${app.createdBy.username}${app.updatedAt ? ' &middot; Updated ' + timeAgo(parseInt(app.updatedAt)) : ''}
        </div>` : ''}
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    modal.querySelector('[data-detail-action="open"]').onclick = () => {
      window.open('https://' + domain + '/s/home', '_blank');
    };

    modal.querySelector('[data-detail-action="copy-link"]').onclick = () => {
      navigator.clipboard.writeText('https://' + domain + '/s/home').then(() => {
        RewstDOM.showSuccess('Link copied to clipboard!', 2000);
      });
    };

    modal.querySelector('[data-detail-action="toggle-publish"]').onclick = async () => {
      const btn = modal.querySelector('[data-detail-action="toggle-publish"]');
      btn.disabled = true;
      btn.innerHTML = '<span class="material-icons animate-spin" style="font-size:15px;">sync</span>Working...';
      try {
        await rewst.publishApp(app.id, !isLive);
        app.isLive = !isLive;
        RewstDOM.showSuccess(app.isLive ? 'App published!' : 'App unpublished', 3000);
        overlay.remove();
        await loadApps();
        render();
      } catch (err) {
        RewstDOM.showError('Failed: ' + err.message);
        btn.disabled = false;
      }
    };

    modal.querySelector('[data-detail-action="delete"]').onclick = async () => {
      if (!confirm('Delete "' + (app.name || 'this app') + '"? This cannot be undone.')) return;
      try {
        await rewst.deleteApp(app.id);
        RewstDOM.showSuccess('App deleted', 3000);
        overlay.remove();
        await loadApps();
        render();
      } catch (err) {
        RewstDOM.showError('Failed to delete: ' + err.message);
      }
    };
  }

  // ============================================
  // APP CONTEXT MENU
  // ============================================

  function showAppMenu(app, anchor) {
    document.querySelectorAll('.app-context-menu').forEach(m => m.remove());

    const menu = document.createElement('div');
    menu.className = 'app-context-menu';
    const rect = anchor.getBoundingClientRect();
    menu.style.cssText = `
      position:fixed;top:${rect.bottom + 4}px;left:${rect.right - 180}px;z-index:9999;
      background:${T.menuBg};border:1px solid ${T.menuBorder};border-radius:8px;padding:5px;
      box-shadow:0 12px 40px rgba(0,0,0,0.4);min-width:170px;
    `;

    const actions = [
      { icon: 'open_in_new', label: 'Open App', action: () => window.open('https://' + app.domain + '/s/home', '_blank') },
      { icon: 'content_copy', label: 'Copy Link', action: () => { navigator.clipboard.writeText('https://' + app.domain + '/s/home'); RewstDOM.showSuccess('Copied!', 1500); } },
      { icon: app.isLive ? 'unpublished' : 'publish', label: app.isLive ? 'Unpublish' : 'Publish', action: async () => {
        try { await rewst.publishApp(app.id, !app.isLive); app.isLive = !app.isLive; RewstDOM.showSuccess(app.isLive ? 'Published!' : 'Unpublished', 2000); render(); }
        catch (e) { RewstDOM.showError(e.message); }
      }},
      { divider: true },
      { icon: 'delete', label: 'Delete', color: T.dangerRed, action: async () => {
        if (!confirm('Delete "' + app.name + '"?')) return;
        try { await rewst.deleteApp(app.id); RewstDOM.showSuccess('Deleted', 2000); await loadApps(); render(); }
        catch (e) { RewstDOM.showError(e.message); }
      }},
    ];

    actions.forEach(a => {
      if (a.divider) {
        menu.appendChild(Object.assign(document.createElement('div'), { style: 'height:1px;background:' + T.divider + ';margin:3px 0;' }));
        return;
      }
      const item = document.createElement('button');
      item.style.cssText = `
        display:flex;align-items:center;gap:9px;width:100%;padding:7px 10px;border:none;background:none;
        font-size:12px;font-weight:500;color:${a.color || T.textSecondary};cursor:pointer;border-radius:5px;text-align:left;
        transition:background 0.1s;font-family:inherit;
      `;
      item.innerHTML = `<span class="material-icons" style="font-size:15px;">${a.icon}</span>${a.label}`;
      item.onmouseenter = function() { this.style.background = T.menuHover; };
      item.onmouseleave = function() { this.style.background = 'none'; };
      item.onclick = () => { menu.remove(); a.action(); };
      menu.appendChild(item);
    });

    document.body.appendChild(menu);
    setTimeout(() => {
      const close = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', close); } };
      document.addEventListener('click', close);
    }, 0);
  }

  // ============================================
  // CREATE FORM MODAL
  // ============================================

  function showCreateFormModal() {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:fixed;inset:0;background:${T.modalOverlay};z-index:9999;
      display:flex;align-items:center;justify-content:center;padding:20px;
      backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
    `;
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    const modal = document.createElement('div');
    modal.style.cssText = `
      background:${T.modalBg};border:1px solid ${T.modalBorder};border-radius:14px;
      width:480px;max-width:95vw;box-shadow:0 25px 60px rgba(0,0,0,0.5);
    `;

    modal.innerHTML = `
      <div style="padding:22px 26px 14px;border-bottom:1px solid ${T.divider};display:flex;align-items:center;justify-content:space-between;">
        <div style="font-size:16px;font-weight:700;color:${T.textPrimary};">Create New Form</div>
        <button id="create-form-close" style="background:none;border:none;cursor:pointer;color:${T.textMuted};">
          <span class="material-icons">close</span>
        </button>
      </div>
      <div style="padding:20px 26px;">
        <div style="margin-bottom:16px;">
          <label style="display:block;font-size:11px;font-weight:600;color:${T.textMuted};text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Form Name</label>
          <input id="create-form-name" type="text" placeholder="e.g. Onboarding Request" style="
            width:100%;padding:10px 12px;border:1px solid ${T.inputBorder};border-radius:8px;
            font-size:13px;outline:none;background:${T.inputBg};color:${T.textPrimary};
            font-family:inherit;box-sizing:border-box;transition:border-color 0.15s;
          ">
        </div>
        <div style="margin-bottom:20px;">
          <label style="display:block;font-size:11px;font-weight:600;color:${T.textMuted};text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Description (optional)</label>
          <input id="create-form-desc" type="text" placeholder="Brief description..." style="
            width:100%;padding:10px 12px;border:1px solid ${T.inputBorder};border-radius:8px;
            font-size:13px;outline:none;background:${T.inputBg};color:${T.textPrimary};
            font-family:inherit;box-sizing:border-box;transition:border-color 0.15s;
          ">
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="create-form-cancel" style="
            padding:9px 18px;background:${T.inputBg};border:1px solid ${T.cardBorder};
            border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;color:${T.textSecondary};font-family:inherit;
          ">Cancel</button>
          <button id="create-form-submit" style="
            padding:9px 18px;background:${T.accent};color:white;border:none;
            border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;box-shadow:${T.accentShadow};font-family:inherit;
          ">Create Form</button>
        </div>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const nameInput = modal.querySelector('#create-form-name');
    const descInput = modal.querySelector('#create-form-desc');

    // Focus name input
    setTimeout(() => nameInput.focus(), 100);

    // Focus styling
    [nameInput, descInput].forEach(inp => {
      inp.onfocus = function() { this.style.borderColor = T.accent; this.style.boxShadow = '0 0 0 2px ' + T.accentGlow; };
      inp.onblur = function() { this.style.borderColor = T.inputBorder; this.style.boxShadow = 'none'; };
    });

    modal.querySelector('#create-form-close').onclick = () => overlay.remove();
    modal.querySelector('#create-form-cancel').onclick = () => overlay.remove();

    modal.querySelector('#create-form-submit').onclick = async () => {
      const name = nameInput.value.trim();
      if (!name) { nameInput.style.borderColor = T.dangerRed; return; }

      const btn = modal.querySelector('#create-form-submit');
      btn.disabled = true;
      btn.textContent = 'Creating...';

      try {
        const newForm = await rewst.createNewForm(name, {
          description: descInput.value.trim() || undefined
        });

        RewstDOM.showSuccess('Form "' + name + '" created!', 3000);
        overlay.remove();

        // Reload unified items and switch to Items view
        if (window.__workflowManager) await window.__workflowManager.loadData();
        activeView = 'items';
        render();

        // Open form in Rewst for editing
        if (newForm && newForm.id) {
          const baseUrl = rewst._getBaseUrl();
          window.open(baseUrl + '/organizations/' + rewst.orgId + '/forms/' + newForm.id, '_blank');
        }
      } catch (err) {
        RewstDOM.showError('Failed to create form: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Create Form';
      }
    };

    // Enter key to submit
    nameInput.onkeydown = (e) => { if (e.key === 'Enter') modal.querySelector('#create-form-submit').click(); };
    descInput.onkeydown = (e) => { if (e.key === 'Enter') modal.querySelector('#create-form-submit').click(); };
  }

  // ============================================
  // HELPERS
  // ============================================

  function timeAgo(timestamp) {
    if (!timestamp) return '';
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return minutes + 'm ago';
    if (hours < 24) return hours + 'h ago';
    if (days < 30) return days + 'd ago';
    return Math.floor(days / 30) + 'mo ago';
  }

  // ============================================
  // DATA LOADING
  // ============================================

  async function loadApps() {
    appsLoading = true;
    try {
      const allApps = await rewst.getApps();
      apps = (allApps || [])
        .filter(a => a.orgId === rewst.orgId)
        .sort((a, b) => (parseInt(b.updatedAt) || 0) - (parseInt(a.updatedAt) || 0));
    } catch (err) {
      console.error('Failed to load apps:', err);
      apps = [];
    }
    appsLoading = false;
  }

  // ============================================
  // INIT
  // ============================================

  render();
  await Promise.all([
    loadApps(),
    window.__workflowManager ? window.__workflowManager.loadData() : Promise.resolve()
  ]);
  render();
});
