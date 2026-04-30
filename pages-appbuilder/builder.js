// ============================================
// APP BUILDER - VISUAL BUILDER PAGE
// ============================================

registerPage('builder', async function(container) {

  // ============================================
  // STATE
  // ============================================
  let step = 'config';
  let buildLog = [];
  let result = null;
  let selectedPageIdx = 0;
  let workflows = null; // lazy-loaded
  let workflowsLoading = false;
  let forms = null; // lazy-loaded
  let formsLoading = false;
  let modalState = null; // { rowIdx, itemIdx } — which slot is being edited

  const COMPONENT_TYPES = [
    { value: 'metric',     label: 'Metric Card',  icon: 'speed' },
    { value: 'table',      label: 'Data Table',   icon: 'table_chart' },
    { value: 'bar-chart',  label: 'Bar Chart',    icon: 'bar_chart' },
    { value: 'line-chart', label: 'Line Chart',   icon: 'show_chart' },
    { value: 'pie-chart',  label: 'Pie Chart',    icon: 'pie_chart' },
    { value: 'form',       label: 'Form',         icon: 'assignment' },
  ];

  const ICON_OPTIONS = [
    'speed', 'trending_up', 'people', 'devices', 'security', 'cloud', 'storage',
    'build', 'check_circle', 'warning', 'error', 'info', 'schedule', 'timer',
    'analytics', 'assessment', 'bar_chart', 'show_chart', 'pie_chart', 'table_chart',
    'attach_money', 'payments', 'receipt', 'shopping_cart', 'inventory',
    'email', 'chat', 'notifications', 'task_alt', 'assignment', 'description',
    'folder', 'dns', 'hub', 'lan', 'router', 'memory', 'terminal',
    'bug_report', 'verified', 'shield', 'lock', 'vpn_key', 'admin_panel_settings',
    'business', 'groups', 'person', 'engineering', 'support_agent',
    'sync', 'autorenew', 'published_with_changes', 'update', 'bolt',
  ];

  // Subset of icons well-suited for page/nav items
  const PAGE_ICON_OPTIONS = [
    'dashboard', 'home', 'settings', 'analytics', 'assessment', 'article',
    'people', 'groups', 'person', 'business', 'engineering', 'support_agent',
    'bar_chart', 'show_chart', 'pie_chart', 'table_chart', 'trending_up', 'speed',
    'assignment', 'task_alt', 'description', 'folder', 'inventory',
    'email', 'chat', 'notifications', 'calendar_today',
    'attach_money', 'payments', 'receipt', 'shopping_cart',
    'security', 'shield', 'lock', 'vpn_key', 'admin_panel_settings', 'verified',
    'cloud', 'storage', 'dns', 'hub', 'lan', 'devices', 'memory',
    'build', 'terminal', 'bug_report', 'sync', 'bolt', 'update',
    'info', 'help', 'bookmark', 'star', 'favorite', 'visibility',
  ];

  const COLOR_OPTIONS = [
    { value: 'teal',     label: 'Teal (Primary)',   hex: '#009490' },
    { value: 'fandango', label: 'Fandango (Pink)',   hex: '#C64A9A' },
    { value: 'orange',   label: 'Orange',            hex: '#F9A100' },
    { value: 'success',  label: 'Success (Green)',   hex: '#2BB5B6' },
    { value: 'error',    label: 'Error (Red)',       hex: '#F75B58' },
    { value: 'warning',  label: 'Warning (Amber)',   hex: '#F9A100' },
    { value: 'snooze',   label: 'Snooze (Purple)',   hex: '#504384' },
    { value: 'bask',     label: 'Bask (Coral)',      hex: '#F75B58' },
  ];

  const SIDEBAR_COLOR_OPTIONS = [
    { value: '#1a2332', label: 'Dark Navy' },
    { value: '#1e293b', label: 'Slate' },
    { value: '#0f172a', label: 'Deep Midnight' },
    { value: '#111827', label: 'Charcoal' },
    { value: '#18181b', label: 'Near Black' },
    { value: '#1c1917', label: 'Stone Dark' },
    { value: '#292524', label: 'Warm Gray' },
    { value: '#0c4a6e', label: 'Dark Blue' },
    { value: '#134e4a', label: 'Dark Teal' },
    { value: '#3b0764', label: 'Dark Purple' },
  ];

  // Cache preview data per workflow ID so it persists across modal opens
  const workflowPreviewCache = {};

  // Default 3-row template matching dashboard style: 3 / 2 / 1
  function defaultRows() {
    return [
      { items: [null, null, null] }, // 3 items
      { items: [null, null] },       // 2 items
      { items: [null] },             // 1 item full width
    ];
  }

  const appConfig = {
    name: '',
    domain: '',
    title: 'My App',
    navItems: [
      { name: 'Dashboard', icon: 'dashboard', path: 'dashboard', isHome: true,  rows: defaultRows() },
      { name: 'Settings',  icon: 'settings',  path: 'settings',  isHome: false, rows: defaultRows() },
    ],
    theme: {
      primary:       '#009490',
      primaryLight:  '#2BB5B6',
      sidebar:       '#1a2332',
      sidebarText:   '#94a3b8',
      sidebarActive: '#009490',
    },
    publish: true,
  };

  // ============================================
  // RENDER ROUTER
  // ============================================

  // Load Chart.js for component previews
  if (typeof Chart === 'undefined') {
    await new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/chart.js';
      s.onload = resolve;
      s.onerror = resolve; // don't block if it fails
      document.head.appendChild(s);
    });
  }

  async function render() {
    container.innerHTML = '';
    if (step === 'config') renderConfig();
    else if (step === 'building') renderBuilding();
    else if (step === 'done') renderDone();
  }

  // ============================================
  // WORKFLOW LAZY LOAD
  // ============================================

  async function loadWorkflows() {
    if (workflows !== null || workflowsLoading) return;
    workflowsLoading = true;
    try {
      const wfs = await rewst.getAllWorkflows();
      workflows = wfs || [];
    } catch (e) {
      workflows = [];
    }
    workflowsLoading = false;
  }

  async function loadForms() {
    if (forms !== null || formsLoading) return;
    formsLoading = true;
    try {
      const f = await rewst.getAllForms();
      forms = f || [];
    } catch (e) {
      forms = [];
    }
    formsLoading = false;
  }

  // ============================================
  // STEP 1: CONFIG
  // ============================================

  function renderConfig() {
    // Full-bleed layout: [260px settings panel | canvas fills rest]
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;height:100vh;overflow:hidden;';

    // ---- Left settings panel ----
    const left = document.createElement('div');
    left.style.cssText = `
      width:260px;min-width:260px;
      background:#1e293b;color:#e2e8f0;
      display:flex;flex-direction:column;
      overflow-y:auto;
    `;

    left.innerHTML = `
      <div style="padding:12px 16px;border-bottom:1px solid #334155;">
        <button id="btn-back-to-hub" style="
          display:flex;align-items:center;gap:6px;background:none;border:none;
          color:#94a3b8;font-size:12px;font-weight:500;cursor:pointer;padding:4px 0;
          transition:color 0.15s;
        ">
          <span class="material-icons" style="font-size:16px;">arrow_back</span>
          Back to Command Center
        </button>
      </div>
      <div style="padding:20px 16px 12px;border-bottom:1px solid #334155;">
        <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:12px;">App Settings</div>

        <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;">App Name</label>
        <input id="cfg-name" placeholder="My App" value="${appConfig.name}"
          style="width:100%;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:7px 10px;font-size:13px;color:#e2e8f0;box-sizing:border-box;margin-bottom:10px;">

        <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;">Domain (slug)</label>
        <input id="cfg-domain" placeholder="my-app" value="${appConfig.domain}"
          style="width:100%;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:7px 10px;font-size:13px;color:#e2e8f0;box-sizing:border-box;margin-bottom:10px;">

        <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;">App Title</label>
        <input id="cfg-title" placeholder="My App" value="${appConfig.title}"
          style="width:100%;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:7px 10px;font-size:13px;color:#e2e8f0;box-sizing:border-box;">
      </div>

      <div style="padding:16px 16px 12px;border-bottom:1px solid #334155;">
        <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:12px;">Pages</div>
        <div id="nav-list"></div>
        <button id="add-nav"
          style="width:100%;margin-top:8px;padding:7px;background:transparent;border:1px dashed #334155;border-radius:6px;color:#64748b;font-size:12px;cursor:pointer;">
          + Add Page
        </button>
      </div>

      <div style="padding:16px 16px 12px;border-bottom:1px solid #334155;">
        <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:12px;">Theme Colors</div>

        <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:6px;">Primary / Active</label>
        <div id="cfg-primary-swatches" style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px;"></div>

        <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:6px;">Sidebar</label>
        <div id="cfg-sidebar-swatches" style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:4px;"></div>
      </div>

      <div style="padding:16px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:10px;">
          <input type="checkbox" id="cfg-publish" ${appConfig.publish ? 'checked' : ''}
            style="width:14px;height:14px;accent-color:#009490;">
          <span style="font-size:12px;color:#94a3b8;">Publish after build</span>
        </label>
        <button id="btn-build"
          style="width:100%;padding:10px;background:#009490;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
          Build App
        </button>
      </div>
    `;

    wrap.appendChild(left);

    // ---- Canvas ----
    const canvas = document.createElement('div');
    canvas.id = 'canvas-area';
    canvas.style.cssText = 'flex:1;overflow-y:auto;background:#f1f5f9;display:flex;flex-direction:column;';
    wrap.appendChild(canvas);

    container.appendChild(wrap);

    // Back button
    left.querySelector('#btn-back-to-hub').onclick = () => { navigateTo('main'); };
    left.querySelector('#btn-back-to-hub').onmouseenter = function() { this.style.color = '#e2e8f0'; };
    left.querySelector('#btn-back-to-hub').onmouseleave = function() { this.style.color = '#94a3b8'; };

    // Bind settings inputs
    const nameIn = left.querySelector('#cfg-name');
    const domainIn = left.querySelector('#cfg-domain');
    const titleIn = left.querySelector('#cfg-title');
    nameIn.oninput = () => {
      appConfig.name = nameIn.value;
      // Auto-fill domain slug from app name (only if user hasn't manually edited it)
      const autoSlug = nameIn.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (autoSlug) {
        appConfig.domain = autoSlug;
        domainIn.value = autoSlug;
      }
    };
    domainIn.oninput = () => { appConfig.domain = domainIn.value; };
    titleIn.oninput = () => { appConfig.title = titleIn.value; renderCanvas(); };

    // Render primary color swatches
    function renderPrimarySwatches() {
      const container = left.querySelector('#cfg-primary-swatches');
      container.innerHTML = '';
      COLOR_OPTIONS.forEach(c => {
        const swatch = document.createElement('button');
        const isSelected = appConfig.theme.primary === c.hex;
        swatch.style.cssText = `
          width:28px;height:28px;border-radius:6px;cursor:pointer;
          background:${c.hex};border:2px solid ${isSelected ? 'white' : 'transparent'};
          box-shadow:${isSelected ? '0 0 0 2px #009490' : 'none'};
          transition:all 0.15s;
        `;
        swatch.title = c.label;
        swatch.onclick = () => {
          appConfig.theme.primary = c.hex;
          appConfig.theme.sidebarActive = c.hex;
          renderPrimarySwatches();
          renderCanvas();
        };
        container.appendChild(swatch);
      });
    }

    // Render sidebar color swatches
    function renderSidebarSwatches() {
      const container = left.querySelector('#cfg-sidebar-swatches');
      container.innerHTML = '';
      SIDEBAR_COLOR_OPTIONS.forEach(c => {
        const swatch = document.createElement('button');
        const isSelected = appConfig.theme.sidebar === c.value;
        swatch.style.cssText = `
          width:28px;height:28px;border-radius:6px;cursor:pointer;
          background:${c.value};border:2px solid ${isSelected ? 'white' : '#475569'};
          box-shadow:${isSelected ? '0 0 0 2px #009490' : 'none'};
          transition:all 0.15s;
        `;
        swatch.title = c.label;
        swatch.onclick = () => {
          appConfig.theme.sidebar = c.value;
          renderSidebarSwatches();
          renderCanvas();
        };
        container.appendChild(swatch);
      });
    }

    renderPrimarySwatches();
    renderSidebarSwatches();
    left.querySelector('#cfg-publish').onchange = (e) => { appConfig.publish = e.target.checked; };

    left.querySelector('#add-nav').onclick = () => {
      appConfig.navItems.push({
        name: 'New Page', icon: 'article', path: `page-${Date.now()}`, isHome: false, rows: defaultRows(),
      });
      selectedPageIdx = appConfig.navItems.length - 1;
      renderNavList();
      renderCanvas();
    };

    left.querySelector('#btn-build').onclick = async () => {
      appConfig.name = nameIn.value.trim();
      appConfig.domain = domainIn.value.trim();
      appConfig.title = titleIn.value.trim() || 'My App';
      if (!appConfig.name || !appConfig.domain) {
        alert('Please fill in App Name and Domain before building.');
        return;
      }
      step = 'building';
      render();
    };

    renderNavList();
    renderCanvas();
    loadWorkflows(); // kick off background load
    loadForms(); // kick off background load
  }

  // ============================================
  // NAV LIST (hoisted so both renderConfig and renderCanvas can call it)
  // ============================================

  function renderNavList() {
    const navList = document.getElementById('nav-list');
    if (!navList) return;
    navList.innerHTML = '';
    appConfig.navItems.forEach((item, idx) => {
      const row = document.createElement('div');
      row.style.cssText = `
        display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:6px;cursor:pointer;
        margin-bottom:2px;background:${idx === selectedPageIdx ? 'rgba(0,148,144,0.2)' : 'transparent'};
        position:relative;
      `;

      row.innerHTML = `
        <button data-icon-btn="${idx}" title="Change icon"
          style="background:none;border:1px solid transparent;border-radius:4px;color:#64748b;cursor:pointer;padding:2px;display:flex;align-items:center;transition:border-color 0.15s;">
          <span class="material-icons" style="font-size:15px;">${item.icon}</span>
        </button>
        <input value="${item.name}"
          style="flex:1;background:transparent;border:none;outline:none;color:#e2e8f0;font-size:13px;min-width:0;cursor:text;"
          data-nav-name="${idx}">
        ${appConfig.navItems.length > 1 ? `<button data-del-nav="${idx}" style="background:none;border:none;color:#64748b;cursor:pointer;padding:0;font-size:14px;">✕</button>` : ''}
      `;

      row.onclick = (e) => {
        if (e.target.dataset.delNav !== undefined) return;
        if (e.target.closest('[data-icon-btn]')) return;
        if (e.target.tagName === 'INPUT') return; // don't steal focus from name input
        selectedPageIdx = idx;
        renderNavList();
        renderCanvas();
      };

      // Icon picker button
      const iconBtn = row.querySelector(`[data-icon-btn="${idx}"]`);
      iconBtn.onmouseenter = () => { iconBtn.style.borderColor = '#475569'; };
      iconBtn.onmouseleave = () => { iconBtn.style.borderColor = 'transparent'; };
      iconBtn.onclick = (e) => {
        e.stopPropagation();
        selectedPageIdx = idx;
        // Close any existing icon picker
        const existingPicker = document.getElementById('icon-picker-dropdown');
        if (existingPicker) { existingPicker.remove(); return; }
        // Create icon picker dropdown
        const picker = document.createElement('div');
        picker.id = 'icon-picker-dropdown';
        picker.style.cssText = `
          position:absolute;top:100%;left:0;z-index:100;
          background:#1e293b;border:1px solid #475569;border-radius:8px;
          padding:8px;width:240px;max-height:200px;overflow-y:auto;
          display:flex;flex-wrap:wrap;gap:2px;
          box-shadow:0 8px 24px rgba(0,0,0,0.4);
        `;
        PAGE_ICON_OPTIONS.forEach(ic => {
          const icBtn = document.createElement('button');
          const isActive = item.icon === ic;
          icBtn.style.cssText = `
            width:30px;height:30px;display:flex;align-items:center;justify-content:center;
            border-radius:4px;cursor:pointer;border:none;
            background:${isActive ? 'rgba(0,148,144,0.3)' : 'transparent'};
            color:${isActive ? '#2BB5B6' : '#94a3b8'};
            transition:all 0.1s;
          `;
          icBtn.innerHTML = `<span class="material-icons" style="font-size:18px;">${ic}</span>`;
          icBtn.title = ic;
          icBtn.onmouseenter = () => { if (!isActive) { icBtn.style.background = 'rgba(255,255,255,0.08)'; icBtn.style.color = '#e2e8f0'; }};
          icBtn.onmouseleave = () => { if (!isActive) { icBtn.style.background = 'transparent'; icBtn.style.color = '#94a3b8'; }};
          icBtn.onclick = (ev) => {
            ev.stopPropagation();
            appConfig.navItems[idx].icon = ic;
            picker.remove();
            renderNavList();
            renderCanvas();
          };
          picker.appendChild(icBtn);
        });
        row.appendChild(picker);
        // Close on outside click
        const closeHandler = (ev) => {
          if (!picker.contains(ev.target) && ev.target !== iconBtn) {
            picker.remove();
            document.removeEventListener('click', closeHandler);
          }
        };
        setTimeout(() => document.addEventListener('click', closeHandler), 0);
      };

      const nameInput = row.querySelector(`[data-nav-name="${idx}"]`);
      nameInput.oninput = () => { appConfig.navItems[idx].name = nameInput.value; renderCanvas(); };
      nameInput.onfocus = () => {
        if (selectedPageIdx !== idx) {
          selectedPageIdx = idx;
          // Update highlight without destroying the focused input
          document.querySelectorAll('#nav-list > div').forEach((r, i) => {
            r.style.background = i === idx ? 'rgba(0,148,144,0.2)' : 'transparent';
          });
          renderCanvas();
        }
      };

      const delBtn = row.querySelector(`[data-del-nav="${idx}"]`);
      if (delBtn) {
        delBtn.onclick = (e) => {
          e.stopPropagation();
          appConfig.navItems.splice(idx, 1);
          if (selectedPageIdx >= appConfig.navItems.length) selectedPageIdx = appConfig.navItems.length - 1;
          renderNavList();
          renderCanvas();
        };
      }

      navList.appendChild(row);
    });
  }

  // ============================================
  // CANVAS RENDER
  // ============================================

  function renderCanvas() {
    const canvas = document.getElementById('canvas-area');
    if (!canvas) return;
    canvas.innerHTML = '';

    const page = appConfig.navItems[selectedPageIdx];
    const theme = appConfig.theme;

    // Simulated app shell
    const shell = document.createElement('div');
    shell.style.cssText = 'display:flex;flex:1;min-height:100%;';

    // Simulated sidebar
    const sb = document.createElement('div');
    sb.style.cssText = `
      width:200px;min-width:200px;background:${theme.sidebar};
      display:flex;flex-direction:column;padding:20px 0;
    `;
    // Build sidebar header
    const sbHeader = document.createElement('div');
    sbHeader.style.cssText = 'padding:0 16px 20px;border-bottom:1px solid rgba(255,255,255,0.08);';
    sbHeader.innerHTML = `<div style="font-size:15px;font-weight:700;color:white;">${appConfig.title || 'My App'}</div>`;
    sb.appendChild(sbHeader);

    // Build sidebar nav with clickable items
    const sbNav = document.createElement('nav');
    sbNav.style.cssText = 'padding:12px 8px;flex:1;';
    appConfig.navItems.forEach((navItem, idx) => {
      const navEl = document.createElement('div');
      navEl.style.cssText = `
        display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:6px;margin-bottom:2px;
        background:${idx === selectedPageIdx ? theme.primary : 'transparent'};
        color:${idx === selectedPageIdx ? 'white' : theme.sidebarText};
        font-size:13px;cursor:pointer;transition:background 0.15s;
      `;
      navEl.innerHTML = `<span class="material-icons" style="font-size:16px;">${navItem.icon}</span>${navItem.name}`;
      navEl.onmouseenter = () => { if (idx !== selectedPageIdx) navEl.style.background = 'rgba(255,255,255,0.06)'; };
      navEl.onmouseleave = () => { if (idx !== selectedPageIdx) navEl.style.background = 'transparent'; };
      navEl.onclick = () => {
        selectedPageIdx = idx;
        renderNavList();
        renderCanvas();
      };
      sbNav.appendChild(navEl);
    });
    sb.appendChild(sbNav);

    // Page content area
    const content = document.createElement('div');
    content.style.cssText = 'flex:1;padding:24px;overflow-y:auto;min-width:0;';

    // Page title bar with editable name
    const titleBar = document.createElement('div');
    titleBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;';

    const titleInput = document.createElement('input');
    titleInput.value = page.name;
    titleInput.style.cssText = `
      font-size:20px;font-weight:700;color:#1e293b;border:none;outline:none;
      background:transparent;padding:2px 0;border-bottom:2px solid transparent;
      transition:border-color 0.15s;min-width:0;flex:1;max-width:400px;
      font-family:inherit;
    `;
    titleInput.onfocus = () => { titleInput.style.borderBottomColor = theme.primary; };
    titleInput.onblur = () => { titleInput.style.borderBottomColor = 'transparent'; };
    titleInput.oninput = () => {
      appConfig.navItems[selectedPageIdx].name = titleInput.value;
      // Update path slug from name if it hasn't been manually customized
      const autoPath = titleInput.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (autoPath) appConfig.navItems[selectedPageIdx].path = autoPath;
      renderNavList();
      // Re-render sidebar nav items (without re-rendering entire canvas which would lose focus)
      const sbNav = document.querySelector('#canvas-area nav');
      if (sbNav) {
        const navItems = sbNav.querySelectorAll('div');
        navItems.forEach((el, idx) => {
          if (idx < appConfig.navItems.length) {
            el.innerHTML = `<span class="material-icons" style="font-size:16px;">${appConfig.navItems[idx].icon}</span>${appConfig.navItems[idx].name}`;
          }
        });
      }
    };

    const titleRight = document.createElement('div');
    titleRight.style.cssText = 'display:flex;gap:8px;';
    titleRight.innerHTML = `
      <button id="canvas-add-row"
        style="padding:7px 14px;background:${theme.primary};color:white;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        + Add Row
      </button>
    `;

    titleBar.appendChild(titleInput);
    titleBar.appendChild(titleRight);
    content.appendChild(titleBar);

    // Rows
    const rowsWrap = document.createElement('div');
    rowsWrap.id = 'rows-container';
    renderRows(rowsWrap, page, theme);
    content.appendChild(rowsWrap);

    shell.appendChild(sb);
    shell.appendChild(content);
    canvas.appendChild(shell);

    // Add Row button
    titleBar.querySelector('#canvas-add-row').onclick = () => {
      page.rows.push({ items: [null] });
      renderRows(rowsWrap, page, theme);
    };
  }

  function renderRows(rowsWrap, page, theme) {
    rowsWrap.innerHTML = '';

    page.rows.forEach((row, rowIdx) => {
      const rowEl = document.createElement('div');
      rowEl.style.cssText = 'margin-bottom:16px;';

      // Row header controls
      const rowHeader = document.createElement('div');
      rowHeader.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:8px;';
      rowHeader.innerHTML = `
        <span style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.07em;color:#94a3b8;">Row ${rowIdx + 1}</span>
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <button data-row-up="${rowIdx}" title="Move up"
          style="background:none;border:1px solid #e2e8f0;border-radius:4px;color:#94a3b8;cursor:pointer;padding:2px 6px;font-size:12px;">↑</button>
        <button data-row-down="${rowIdx}" title="Move down"
          style="background:none;border:1px solid #e2e8f0;border-radius:4px;color:#94a3b8;cursor:pointer;padding:2px 6px;font-size:12px;">↓</button>
        <button data-row-add-item="${rowIdx}" title="Add item to row"
          style="background:none;border:1px solid #e2e8f0;border-radius:4px;color:#64748b;cursor:pointer;padding:2px 8px;font-size:12px;">+ Item</button>
        <button data-row-del="${rowIdx}" title="Delete row"
          style="background:none;border:1px solid #fee2e2;border-radius:4px;color:#ef4444;cursor:pointer;padding:2px 6px;font-size:12px;">✕</button>
      `;
      rowEl.appendChild(rowHeader);

      // Row items
      const rowItems = document.createElement('div');
      rowItems.style.cssText = 'display:flex;gap:12px;';

      row.items.forEach((item, itemIdx) => {
        const cell = document.createElement('div');
        cell.style.cssText = `
          flex:1;min-width:0;border-radius:10px;overflow:hidden;
          box-shadow:0 1px 3px rgba(0,0,0,0.08);
          border:2px dashed ${item ? 'transparent' : '#cbd5e1'};
          background:${item ? 'white' : '#f8fafc'};
          position:relative;
          min-height:120px;
        `;

        if (item) {
          // Filled component
          cell.style.border = '2px solid #e2e8f0';
          cell.appendChild(renderComponentPreview(item, theme));

          // Edit overlay button
          const editBtn = document.createElement('div');
          editBtn.style.cssText = `
            position:absolute;top:8px;right:8px;display:flex;gap:4px;
          `;
          editBtn.innerHTML = `
            <button data-edit-item="${rowIdx}-${itemIdx}"
              style="background:rgba(0,0,0,0.6);color:white;border:none;border-radius:4px;padding:4px 8px;font-size:11px;cursor:pointer;">
              Edit
            </button>
            <button data-del-item="${rowIdx}-${itemIdx}"
              style="background:rgba(239,68,68,0.8);color:white;border:none;border-radius:4px;padding:4px 6px;font-size:11px;cursor:pointer;">
              ✕
            </button>
          `;
          cell.appendChild(editBtn);
        } else {
          // Empty slot
          cell.innerHTML = `
            <div data-add-item="${rowIdx}-${itemIdx}"
              style="width:100%;height:100%;min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;gap:6px;">
              <span class="material-icons" style="font-size:28px;color:#cbd5e1;">add_circle_outline</span>
              <span style="font-size:12px;font-weight:600;color:#94a3b8;">Add Component</span>
            </div>
          `;
        }

        rowItems.appendChild(cell);
      });

      rowEl.appendChild(rowItems);
      rowsWrap.appendChild(rowEl);

      // Row control events
      rowHeader.querySelector(`[data-row-up="${rowIdx}"]`).onclick = () => {
        if (rowIdx === 0) return;
        [page.rows[rowIdx - 1], page.rows[rowIdx]] = [page.rows[rowIdx], page.rows[rowIdx - 1]];
        renderRows(rowsWrap, page, theme);
      };
      rowHeader.querySelector(`[data-row-down="${rowIdx}"]`).onclick = () => {
        if (rowIdx === page.rows.length - 1) return;
        [page.rows[rowIdx], page.rows[rowIdx + 1]] = [page.rows[rowIdx + 1], page.rows[rowIdx]];
        renderRows(rowsWrap, page, theme);
      };
      rowHeader.querySelector(`[data-row-add-item="${rowIdx}"]`).onclick = () => {
        page.rows[rowIdx].items.push(null);
        renderRows(rowsWrap, page, theme);
      };
      rowHeader.querySelector(`[data-row-del="${rowIdx}"]`).onclick = () => {
        page.rows.splice(rowIdx, 1);
        renderRows(rowsWrap, page, theme);
      };

      // Item events (add / edit / delete)
      rowItems.querySelectorAll('[data-add-item]').forEach(el => {
        el.onclick = () => {
          const [ri, ii] = el.dataset.addItem.split('-').map(Number);
          openModal(ri, ii);
        };
      });
      rowItems.querySelectorAll('[data-edit-item]').forEach(el => {
        el.onclick = () => {
          const [ri, ii] = el.dataset.editItem.split('-').map(Number);
          openModal(ri, ii);
        };
      });
      rowItems.querySelectorAll('[data-del-item]').forEach(el => {
        el.onclick = () => {
          const [ri, ii] = el.dataset.delItem.split('-').map(Number);
          page.rows[ri].items[ii] = null;
          renderRows(rowsWrap, page, theme);
        };
      });
    });
  }

  // Helper: resolve a dotted path from an object (e.g. "result.count" from data)
  function resolveFieldValue(data, fieldPath) {
    if (!data || !fieldPath) return undefined;
    const parts = fieldPath.split('.');
    let current = data;
    for (const part of parts) {
      if (current === null || current === undefined) return undefined;
      if (Array.isArray(current)) current = current[0]; // drill into first element
      current = current[part];
    }
    return current;
  }

  // Helper: resolve chart data from cached workflow output
  // Walks the xField/yField paths, finds the array, and maps all elements
  function resolveChartData(data, xField, yField) {
    if (!data || !xField || !yField) return null;
    const xParts = xField.split('.');
    const yParts = yField.split('.');

    // Find common prefix path (where the array lives)
    let commonLen = 0;
    for (let i = 0; i < Math.min(xParts.length, yParts.length) - 1; i++) {
      if (xParts[i] === yParts[i]) commonLen = i + 1;
      else break;
    }

    // Walk to the common prefix to find the array
    let current = data;
    for (let i = 0; i < commonLen; i++) {
      if (current === null || current === undefined) return null;
      if (Array.isArray(current)) {
        // Found the array before reaching the prefix — map from here
        const xRest = xParts.slice(i).join('.');
        const yRest = yParts.slice(i).join('.');
        return current.map(el => ({
          [xField]: resolveFieldValue(el, xRest),
          [yField]: resolveFieldValue(el, yRest),
        })).filter(r => r[xField] !== undefined || r[yField] !== undefined);
      }
      current = current[xParts[i]];
    }

    // If current is now an array, map xField/yField remainders from each element
    if (Array.isArray(current)) {
      const xRest = xParts.slice(commonLen).join('.');
      const yRest = yParts.slice(commonLen).join('.');
      return current.map(el => ({
        [xField]: resolveFieldValue(el, xRest),
        [yField]: resolveFieldValue(el, yRest),
      })).filter(r => r[xField] !== undefined || r[yField] !== undefined);
    }

    // No common array found — try walking xField path to find any array
    current = data;
    for (let i = 0; i < xParts.length - 1; i++) {
      if (current === null || current === undefined) return null;
      current = current[xParts[i]];
      if (Array.isArray(current)) {
        const xRest = xParts.slice(i + 1).join('.');
        const yRest = yParts.slice(i + 1).join('.');
        return current.map(el => ({
          [xField]: resolveFieldValue(el, xRest),
          [yField]: resolveFieldValue(el, yRest),
        })).filter(r => r[xField] !== undefined || r[yField] !== undefined);
      }
    }

    // Also try: if data itself is an array
    if (Array.isArray(data)) {
      return data.map(el => ({
        [xField]: resolveFieldValue(el, xField),
        [yField]: resolveFieldValue(el, yField),
      })).filter(r => r[xField] !== undefined || r[yField] !== undefined);
    }

    return null;
  }

  // Helper: resolve table data from cached workflow output
  // Takes column paths (e.g. ["company_time.company_name", "company_time.seconds_saved"])
  // Finds the common array root and maps all elements
  function resolveTableData(data, columnPaths) {
    if (!data || !columnPaths || columnPaths.length === 0) return null;

    // Split all paths into parts
    const allParts = columnPaths.map(p => p.split('.'));

    // Find common prefix across all column paths (minus the last segment which is the leaf)
    let commonLen = 0;
    const minDepth = Math.min(...allParts.map(p => p.length)) - 1;
    for (let i = 0; i < minDepth; i++) {
      const segment = allParts[0][i];
      if (allParts.every(p => p[i] === segment)) {
        commonLen = i + 1;
      } else {
        break;
      }
    }

    // Walk to common prefix to find the array
    let current = data;
    for (let i = 0; i < commonLen; i++) {
      if (current === null || current === undefined) return null;
      if (Array.isArray(current)) {
        // Found array before reaching prefix — map from here
        return current.map(el => {
          const row = {};
          columnPaths.forEach((colPath, idx) => {
            const rest = allParts[idx].slice(i).join('.');
            row[colPath] = resolveFieldValue(el, rest);
          });
          return row;
        });
      }
      current = current[allParts[0][i]];
    }

    // If current is an array, map leaf fields from each element
    if (Array.isArray(current)) {
      return current.map(el => {
        const row = {};
        columnPaths.forEach((colPath, idx) => {
          const rest = allParts[idx].slice(commonLen).join('.');
          row[colPath] = resolveFieldValue(el, rest);
        });
        return row;
      });
    }

    // No common array — try walking each column path to find any array
    for (let depth = 0; depth < allParts[0].length - 1; depth++) {
      let walker = data;
      for (let i = 0; i <= depth; i++) {
        if (walker === null || walker === undefined) break;
        walker = walker[allParts[0][i]];
      }
      if (Array.isArray(walker)) {
        return walker.map(el => {
          const row = {};
          columnPaths.forEach((colPath, idx) => {
            const rest = allParts[idx].slice(depth + 1).join('.');
            row[colPath] = resolveFieldValue(el, rest);
          });
          return row;
        });
      }
    }

    // Data itself is an array
    if (Array.isArray(data)) {
      return data.map(el => {
        const row = {};
        columnPaths.forEach(colPath => {
          row[colPath] = resolveFieldValue(el, colPath);
        });
        return row;
      });
    }

    return null;
  }

  function renderComponentPreview(item, theme) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'width:100%;height:100%;overflow:hidden;';

    if (item.type === 'metric') {
      // Try to get actual value from preview data (check cache too)
      let displayValue = '—';
      const cachedData = item.workflowId ? workflowPreviewCache[item.workflowId] : previewData;
      if (cachedData && item.valueField) {
        const val = resolveFieldValue(cachedData, item.valueField);
        if (val !== undefined && val !== null) displayValue = String(val);
      }
      const card = RewstDOM.createMetricCard({
        title: item.title || 'Metric',
        icon: item.icon || 'speed',
        color: item.color || 'teal',
        value: displayValue,
        solidBackground: true,
        subtitle: item.workflowId ? 'Workflow linked' : 'No workflow linked',
      });
      wrap.appendChild(card);

    } else if (item.type === 'table') {
      const cols = (item.columns || '').split(',').map(c => c.trim()).filter(Boolean);
      const sampleCols = cols.length > 0 ? cols : ['Column A', 'Column B', 'Column C'];

      // Try to use real workflow data from cache
      let tableData = null;
      const cachedData = item.workflowId ? workflowPreviewCache[item.workflowId] : previewData;
      if (cachedData && cols.length > 0) {
        tableData = resolveTableData(cachedData, cols);
      }

      // Fall back to placeholder data if no real data
      if (!tableData || tableData.length === 0) {
        tableData = [1, 2, 3].map(i => {
          const row = {};
          sampleCols.forEach(c => { row[c] = '—'; });
          return row;
        });
      }

      const tbl = RewstDOM.createTable(tableData, {
        title: item.title || 'Table',
        columns: sampleCols,
        sortable: true,
        searchable: tableData.length > 5,
        pagination: tableData.length > 10 ? 10 : false,
        refreshable: false,
      });
      wrap.appendChild(tbl);

    } else if (item.type === 'bar-chart' || item.type === 'line-chart' || item.type === 'pie-chart') {
      const xKey = item.xField || 'label';
      const yKey = item.yField || 'value';
      const chartTypeMap = { 'bar-chart': 'bar', 'line-chart': 'line', 'pie-chart': 'pie' };

      // Try to use real workflow data from cache
      let chartData = null;
      const cachedData = item.workflowId ? workflowPreviewCache[item.workflowId] : previewData;
      if (cachedData && item.xField && item.yField) {
        chartData = resolveChartData(cachedData, item.xField, item.yField);
      }

      // Fall back to sample data if no real data available
      if (!chartData || chartData.length === 0) {
        const sampleLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May'];
        chartData = sampleLabels.map(l => ({ [xKey]: l, [yKey]: Math.floor(20 + Math.random() * 60) }));
      }

      const chart = RewstDOM.createChart(chartData, {
        type: chartTypeMap[item.type],
        title: item.title || item.type,
        x: xKey,
        y: yKey,
        refreshable: false,
      });
      wrap.appendChild(chart);

    } else if (item.type === 'form') {
      const formData = (forms || []).find(f => f.id === item.formId);
      const formName = formData?.name || item.title || 'Form';
      const fields = (formData?.fields || []).filter(f => f.type !== 'TEXT');

      const formPreview = document.createElement('div');
      formPreview.style.cssText = 'padding:16px;background:white;height:100%;';
      formPreview.innerHTML = `
        <div style="font-size:14px;font-weight:600;color:#1e293b;margin-bottom:12px;">${formName}</div>
        ${fields.length > 0 ? fields.slice(0, 5).map(f => {
          const label = f.schema?.label || f.schema?.name || 'Field';
          const type = f.type || '';
          const isCheckbox = type === 'CHECKBOX';
          if (isCheckbox) {
            return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <div style="width:14px;height:14px;border:2px solid #cbd5e1;border-radius:3px;"></div>
              <span style="font-size:12px;color:#475569;">${label}</span>
            </div>`;
          }
          return `<div style="margin-bottom:8px;">
            <div style="font-size:10px;font-weight:500;color:#64748b;margin-bottom:3px;">${label}</div>
            <div style="height:30px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:6px;"></div>
          </div>`;
        }).join('') + (fields.length > 5 ? `<div style="font-size:10px;color:#94a3b8;">+${fields.length - 5} more fields</div>` : '')
        : '<div style="color:#94a3b8;font-size:12px;">No form selected</div>'}
        ${item.formId ? `<div style="margin-top:10px;">
          <div style="display:inline-block;padding:6px 16px;background:#009490;color:white;border-radius:6px;font-size:11px;font-weight:600;">Submit</div>
        </div>` : ''}
      `;
      wrap.appendChild(formPreview);

    } else {
      wrap.innerHTML = `<div style="padding:16px;text-align:center;color:#94a3b8;">${item.title || item.type}</div>`;
    }

    return wrap;
  }

  // ============================================
  // MODAL COMPONENT EDITOR
  // ============================================

  // Working copy of item being edited
  let modalItem = null;
  let previewData = null;
  let previewLoading = false;
  let previewFields = []; // collected leaf field paths from preview data

  function openModal(rowIdx, itemIdx) {
    modalState = { rowIdx, itemIdx };
    const page = appConfig.navItems[selectedPageIdx];
    const existing = page.rows[rowIdx].items[itemIdx];
    modalItem = existing ? { ...existing } : {
      type: 'metric',
      title: '',
      workflowId: '',
      dataPath: '',
      // metric
      icon: 'speed',
      color: 'teal',
      valueField: '',
      // table
      columns: '',
      // charts
      xField: '',
      yField: '',
      // form
      formId: '',
    };
    previewLoading = false;
    // Restore preview data from cache if this workflow was already previewed
    if (modalItem.workflowId && workflowPreviewCache[modalItem.workflowId]) {
      previewData = workflowPreviewCache[modalItem.workflowId];
      previewFields = collectFieldPaths(previewData, '');
    } else {
      previewData = null;
      previewFields = [];
    }

    renderModal();
  }

  function closeModal() {
    modalState = null;
    modalItem = null;
    // Keep previewData alive so canvas previews can show real values
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.remove();
  }

  function renderModal() {
    const existing = document.getElementById('modal-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'modal-overlay';
    overlay.style.cssText = `
      position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;
      display:flex;align-items:center;justify-content:center;
      padding:20px;
    `;
    overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };

    const hasPreview = previewData && previewFields.length > 0;
    const modal = document.createElement('div');
    modal.style.cssText = `
      background:white;border-radius:12px;width:${hasPreview ? '1100px' : '920px'};max-width:95vw;max-height:92vh;
      display:flex;flex-direction:column;overflow:hidden;
      box-shadow:0 25px 60px rgba(0,0,0,0.25);transition:width 0.2s ease;
    `;

    modal.innerHTML = `
      <div style="padding:20px 24px 16px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
        <h3 style="font-size:16px;font-weight:700;color:#1e293b;margin:0;">Configure Component</h3>
        <button id="modal-close" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;line-height:1;">✕</button>
      </div>

      <div style="flex:1;display:flex;overflow:hidden;">
        
        <div style="flex:1;overflow-y:auto;padding:20px 24px;min-width:0;">

          
          <div style="margin-bottom:20px;">
            <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">Component Type</div>
            <div id="type-picker" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
          </div>

          
          <div style="margin-bottom:16px;">
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Title</label>
            <input id="modal-title" placeholder="Component title" value="${modalItem.title}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>

          
          <div id="modal-workflow-section" style="margin-bottom:16px;${modalItem.type === 'form' ? 'display:none;' : ''}">
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Workflow</label>
            <div style="display:flex;gap:8px;align-items:flex-start;">
              <div id="modal-workflow-autocomplete" style="flex:1;"></div>
              <button id="modal-preview-btn"
                style="padding:9px 14px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;color:#475569;white-space:nowrap;">
                Preview Data
              </button>
            </div>
          </div>

          
          <div id="modal-form-section" style="margin-bottom:16px;${modalItem.type === 'form' ? '' : 'display:none;'}">
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Form</label>
            <select id="modal-form-select"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;background:white;">
              <option value="">-- Select form --</option>
            </select>
            <div id="modal-form-preview" style="margin-top:10px;"></div>
          </div>

          
          <input type="hidden" id="modal-datapath" value="${modalItem.dataPath}">

          
          <div id="modal-type-fields"></div>

          
          <datalist id="field-suggestions"></datalist>

        </div>

        
        <div id="modal-preview-area" style="width:340px;min-width:340px;border-left:1px solid #e2e8f0;background:#f8fafc;overflow-y:auto;padding:16px;display:${hasPreview ? 'block' : 'none'};">
          <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">Workflow Output</div>
          <div id="modal-preview-content" style="font-size:12px;"></div>
        </div>
      </div>

      <div style="padding:16px 24px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:10px;">
        <button id="modal-cancel"
          style="padding:9px 20px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;color:#475569;">
          Cancel
        </button>
        <button id="modal-save"
          style="padding:9px 20px;background:#009490;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
          Save Component
        </button>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Populate type picker
    const typePicker = modal.querySelector('#type-picker');
    COMPONENT_TYPES.forEach(t => {
      const btn = document.createElement('button');
      btn.style.cssText = `
        display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;
        border:2px solid ${modalItem.type === t.value ? '#009490' : '#e2e8f0'};
        background:${modalItem.type === t.value ? '#f0fffe' : 'white'};
        color:${modalItem.type === t.value ? '#009490' : '#64748b'};
      `;
      btn.innerHTML = `<span class="material-icons" style="font-size:15px;">${t.icon}</span>${t.label}`;
      btn.onclick = () => {
        modalItem.type = t.value;
        renderModal(); // re-render modal with new type
      };
      typePicker.appendChild(btn);
    });

    // Populate workflow autocomplete
    const wfContainer = modal.querySelector('#modal-workflow-autocomplete');
    const buildWorkflowAutocomplete = (wfList) => {
      wfContainer.innerHTML = '';
      const autocomplete = RewstDOM.createAutocomplete(wfList, {
        labelKey: 'name',
        valueKey: 'id',
        placeholder: 'Search workflows...',
        maxResults: 15,
        portalMode: true,
        onSelect: async (item) => {
          modalItem.workflowId = item.id;
          if (item.id) {
            if (workflowPreviewCache[item.id]) {
              previewData = workflowPreviewCache[item.id];
              previewFields = collectFieldPaths(previewData, '');
              showPreviewPanel(modal);
              const content = modal.querySelector('#modal-preview-content');
              if (content) {
                renderPreviewContent(content, previewData, modal);
              }
              const btn = modal.querySelector('#modal-preview-btn');
              if (btn) btn.textContent = 'Refresh';
              renderTypeFields(modal);
            } else {
              previewData = null;
              previewFields = [];
              await loadPreviewData(item.id, modal);
              renderTypeFields(modal);
            }
          }
        }
      });
      // Pre-select if editing an existing component
      if (modalItem.workflowId && autocomplete.setValue) {
        autocomplete.setValue(modalItem.workflowId);
      }
      wfContainer.appendChild(autocomplete);
    };

    if (workflows && workflows.length > 0) {
      buildWorkflowAutocomplete(workflows);
    } else {
      wfContainer.innerHTML = '<span style="color:#94a3b8;font-size:13px;">Loading workflows...</span>';
      if (workflows === null) {
        loadWorkflows().then(() => {
          if (document.getElementById('modal-workflow-autocomplete')) {
            buildWorkflowAutocomplete(workflows || []);
          }
        });
      }
    }

    // Render type-specific fields
    renderTypeFields(modal);

    // If we have cached preview data, show it immediately
    if (previewData && previewFields.length > 0) {
      const content = modal.querySelector('#modal-preview-content');
      if (content) {
        renderPreviewContent(content, previewData, modal);
        renderTypeFields(modal); // re-render with field suggestions
      }
      // Change button text to Refresh since data is loaded
      const btn = modal.querySelector('#modal-preview-btn');
      if (btn) btn.textContent = 'Refresh';
    }

    // Bind inputs
    modal.querySelector('#modal-title').oninput = (e) => { modalItem.title = e.target.value; };
    modal.querySelector('#modal-preview-btn').onclick = async () => {
      if (!modalItem.workflowId) { alert('Select a workflow first.'); return; }
      await loadPreviewData(modalItem.workflowId, modal);
    };

    // Populate form select
    const formSelect = modal.querySelector('#modal-form-select');
    if (formSelect) {
      if (forms && forms.length > 0) {
        forms.forEach(f => {
          const opt = document.createElement('option');
          opt.value = f.id;
          opt.textContent = f.name || f.id;
          if (f.id === modalItem.formId) opt.selected = true;
          formSelect.appendChild(opt);
        });
        // If form is already selected, show preview
        if (modalItem.formId) renderFormPreview(modal, modalItem.formId);
      } else {
        const loadingOpt = document.createElement('option');
        loadingOpt.textContent = forms === null ? 'Loading forms...' : 'No forms found';
        loadingOpt.disabled = true;
        formSelect.appendChild(loadingOpt);

        if (forms === null) {
          loadForms().then(() => {
            const sel = document.getElementById('modal-form-select');
            if (!sel) return;
            const placeholder = sel.querySelector('option[disabled]');
            if (placeholder) placeholder.remove();
            (forms || []).forEach(f => {
              const opt = document.createElement('option');
              opt.value = f.id;
              opt.textContent = f.name || f.id;
              if (f.id === modalItem.formId) opt.selected = true;
              sel.appendChild(opt);
            });
            if (modalItem.formId) renderFormPreview(modal, modalItem.formId);
          });
        }
      }
      formSelect.onchange = (e) => {
        modalItem.formId = e.target.value;
        modalItem.title = modalItem.title || formSelect.options[formSelect.selectedIndex]?.textContent || '';
        const titleIn = modal.querySelector('#modal-title');
        if (titleIn && !titleIn.value) titleIn.value = modalItem.title;
        renderFormPreview(modal, e.target.value);
      };
    }

    modal.querySelector('#modal-close').onclick = closeModal;
    modal.querySelector('#modal-cancel').onclick = closeModal;
    modal.querySelector('#modal-save').onclick = saveModalItem;
  }

  // Show a preview of the form's fields in the modal
  function renderFormPreview(modal, formId) {
    const previewEl = modal.querySelector('#modal-form-preview');
    if (!previewEl || !formId) { if (previewEl) previewEl.innerHTML = ''; return; }

    const form = (forms || []).find(f => f.id === formId);
    if (!form) { previewEl.innerHTML = ''; return; }

    const fields = (form.fields || []).filter(f => f.type !== 'TEXT');
    if (fields.length === 0) {
      previewEl.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:8px 0;">No input fields in this form.</div>';
      return;
    }

    let html = `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-top:8px;">
      <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">Form Fields (${fields.length})</div>`;

    fields.forEach(f => {
      const name = f.schema?.label || f.schema?.name || f.id;
      const type = f.type || 'unknown';
      const required = f.schema?.required ? '<span style="color:#ef4444;">*</span>' : '';
      html += `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;">
        <span class="material-icons" style="font-size:14px;color:#94a3b8;">${getFormFieldIcon(type)}</span>
        <span style="font-size:12px;color:#334155;">${name} ${required}</span>
        <span style="font-size:10px;color:#94a3b8;margin-left:auto;">${type}</span>
      </div>`;
    });

    html += '</div>';
    previewEl.innerHTML = html;
  }

  function getFormFieldIcon(type) {
    const map = {
      'TEXT_INPUT': 'short_text', 'EMAIL_INPUT': 'email', 'NUMBER_INPUT': 'pin',
      'TEXTAREA': 'notes', 'CHECKBOX': 'check_box', 'RADIO': 'radio_button_checked',
      'DROPDOWN': 'arrow_drop_down_circle', 'SELECT': 'arrow_drop_down_circle',
      'MULTISELECT': 'checklist', 'DATE': 'calendar_today',
    };
    return map[type] || 'input';
  }

  function renderTypeFields(modal) {
    const area = modal.querySelector('#modal-type-fields');
    area.innerHTML = '';

    if (modalItem.type === 'metric') {
      area.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Value Field</label>
            <input id="modal-valuefield" list="field-suggestions" placeholder="${previewFields.length ? 'Type to search fields...' : 'e.g. count'}" value="${modalItem.valueField}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Icon</label>
            <select id="modal-icon"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;background:white;">
              ${ICON_OPTIONS.map(ic => `<option value="${ic}" ${modalItem.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Color</label>
            <div id="modal-color-picker" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
          </div>
        </div>
      `;
      modal.querySelector('#modal-valuefield').oninput = (e) => { modalItem.valueField = e.target.value; };
      modal.querySelector('#modal-icon').onchange = (e) => { modalItem.icon = e.target.value; };
      // Color swatch picker
      const colorPicker = modal.querySelector('#modal-color-picker');
      if (colorPicker) {
        COLOR_OPTIONS.forEach(c => {
          const swatch = document.createElement('button');
          const isSelected = modalItem.color === c.value;
          swatch.style.cssText = `
            width:32px;height:32px;border-radius:8px;cursor:pointer;border:3px solid ${isSelected ? '#1e293b' : 'transparent'};
            background:${c.hex};box-shadow:${isSelected ? '0 0 0 2px white, 0 0 0 4px #009490' : '0 1px 3px rgba(0,0,0,0.15)'};
            transition:all 0.15s;
          `;
          swatch.title = c.label;
          swatch.onclick = (e) => {
            e.preventDefault();
            modalItem.color = c.value;
            renderTypeFields(modal);
          };
          colorPicker.appendChild(swatch);
        });
      }
    }

    if (modalItem.type === 'table') {
      // For table columns, show clickable field chips when preview data is available
      const hasFields = previewFields.length > 0;
      area.innerHTML = `
        <div>
          <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">
            Columns <span style="font-weight:400;text-transform:none;font-size:10px;">(comma-separated — ${hasFields ? 'click fields below to add' : 'e.g. name, status, createdAt'})</span>
          </label>
          <input id="modal-columns" placeholder="${hasFields ? 'Click fields below or type...' : 'e.g. name, status, createdAt'}" value="${modalItem.columns}"
            style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;margin-bottom:${hasFields ? '8px' : '0'};">
          ${hasFields ? '<div id="column-field-chips" style="display:flex;flex-wrap:wrap;gap:4px;"></div>' : ''}
        </div>
      `;
      // Populate clickable field chips for table columns
      if (hasFields) {
        const chipsEl = area.querySelector('#column-field-chips');
        const selectedCols = (modalItem.columns || '').split(',').map(s => s.trim()).filter(Boolean);
        previewFields.slice(0, 20).forEach(f => {
          const chip = document.createElement('button');
          const isSelected = selectedCols.includes(f.path);
          chip.style.cssText = `
            padding:3px 10px;border-radius:16px;font-size:11px;cursor:pointer;font-weight:500;border:1px solid;
            background:${isSelected ? '#009490' : '#f0fffe'};color:${isSelected ? 'white' : '#009490'};border-color:${isSelected ? '#009490' : '#2BB5B6'};
          `;
          chip.textContent = f.path;
          chip.title = String(f.val).slice(0, 80);
          chip.onclick = (e) => {
            e.preventDefault();
            const existing = modalItem.columns ? modalItem.columns.split(',').map(s => s.trim()).filter(Boolean) : [];
            if (existing.includes(f.path)) {
              // Remove
              modalItem.columns = existing.filter(c => c !== f.path).join(', ');
            } else {
              // Add
              existing.push(f.path);
              modalItem.columns = existing.join(', ');
            }
            const colIn = modal.querySelector('#modal-columns');
            if (colIn) colIn.value = modalItem.columns;
            renderTypeFields(modal); // re-render to update chip states
          };
          chipsEl.appendChild(chip);
        });
      }
      modal.querySelector('#modal-columns').oninput = (e) => { modalItem.columns = e.target.value; };
    }

    if (modalItem.type === 'bar-chart' || modalItem.type === 'line-chart') {
      area.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">X Field (label)</label>
            <input id="modal-xfield" list="field-suggestions" placeholder="${previewFields.length ? 'Type to search...' : 'e.g. date'}" value="${modalItem.xField}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Y Field (value)</label>
            <input id="modal-yfield" list="field-suggestions" placeholder="${previewFields.length ? 'Type to search...' : 'e.g. count'}" value="${modalItem.yField}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>
        </div>
      `;
      modal.querySelector('#modal-xfield').oninput = (e) => { modalItem.xField = e.target.value; };
      modal.querySelector('#modal-yfield').oninput = (e) => { modalItem.yField = e.target.value; };
    }

    if (modalItem.type === 'pie-chart') {
      area.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Label Field</label>
            <input id="modal-xfield" list="field-suggestions" placeholder="${previewFields.length ? 'Type to search...' : 'e.g. category'}" value="${modalItem.xField}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Value Field</label>
            <input id="modal-yfield" list="field-suggestions" placeholder="${previewFields.length ? 'Type to search...' : 'e.g. count'}" value="${modalItem.yField}"
              style="width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;outline:none;">
          </div>
        </div>
      `;
      modal.querySelector('#modal-xfield').oninput = (e) => { modalItem.xField = e.target.value; };
      modal.querySelector('#modal-yfield').oninput = (e) => { modalItem.yField = e.target.value; };
    }
  }

  // Show/hide the right preview panel and resize modal
  function showPreviewPanel(modal) {
    const area = modal.querySelector('#modal-preview-area');
    const modalEl = modal.closest ? modal : modal.parentElement;
    // Find the actual modal container (the white box)
    const box = document.querySelector('#modal-overlay > div');
    if (area) area.style.display = 'block';
    if (box) box.style.width = '1100px';
  }

  async function loadPreviewData(workflowId, modal) {
    const btn = modal.querySelector('#modal-preview-btn');
    const area = modal.querySelector('#modal-preview-area');
    const content = modal.querySelector('#modal-preview-content');

    btn.textContent = 'Loading...';
    btn.disabled = true;
    previewLoading = true;
    showPreviewPanel(modal);
    content.innerHTML = '<div style="color:#94a3b8;">Fetching workflow data...</div>';

    try {
      let data = null;

      // Try last execution first
      try {
        const exec = await rewst.getLastWorkflowExecution(workflowId);
        if (exec && exec.output) {
          data = exec.output;
        }
      } catch (e) {
        // ignore, try schema
      }

      // Fall back to workflow schema / context vars
      if (!data) {
        try {
          const schema = await rewst.getWorkflowSchema(workflowId);
          if (schema) data = schema;
        } catch (e) {
          // ignore
        }
      }

      if (!data) {
        content.innerHTML = '<div style="color:#f59e0b;">No execution history or schema found for this workflow.</div>';
        btn.textContent = 'Preview Data';
        btn.disabled = false;
        previewLoading = false;
        return;
      }

      previewData = data;
      workflowPreviewCache[workflowId] = data; // Cache for re-opens
      renderPreviewContent(content, data, modal);
      // Re-render type fields so autocomplete connects to new data
      renderTypeFields(modal);

    } catch (err) {
      content.innerHTML = `<div style="color:#ef4444;">Error: ${err.message || 'Could not fetch data'}</div>`;
    }

    btn.textContent = 'Refresh';
    btn.disabled = false;
    previewLoading = false;
  }

  // Helper: collect leaf fields from data object
  function collectFieldPaths(obj, prefix) {
    const fields = [];
    function walk(o, p) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { if (o.length > 0) walk(o[0], p); return; }
      Object.keys(o).forEach(key => {
        const path = p ? `${p}.${key}` : key;
        const val = o[key];
        if (val && typeof val === 'object') walk(val, path);
        else fields.push({ path, val });
      });
    }
    walk(obj, prefix || '');
    return fields;
  }

  // Helper: update the datalist with current preview fields
  function updateFieldSuggestions(modal) {
    const dl = modal.querySelector('#field-suggestions');
    if (!dl) return;
    dl.innerHTML = '';
    previewFields.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.path;
      opt.label = String(f.val).slice(0, 60);
      dl.appendChild(opt);
    });
  }

  function renderPreviewContent(container, data, modal) {
    container.innerHTML = '';

    // Collect leaf field paths and store globally for autocomplete
    const fields = collectFieldPaths(data, '');
    previewFields = fields;
    updateFieldSuggestions(modal);

    // Chips row
    if (fields.length > 0) {
      const chips = document.createElement('div');
      chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;';
      chips.innerHTML = '<div style="font-size:11px;color:#94a3b8;width:100%;margin-bottom:2px;">Click to use field:</div>';

      fields.slice(0, 30).forEach(f => {
        const chip = document.createElement('button');
        chip.style.cssText = `
          padding:3px 10px;background:#f0fffe;border:1px solid #2BB5B6;border-radius:20px;
          font-size:11px;color:#009490;cursor:pointer;font-weight:500;
        `;
        chip.textContent = f.path;
        chip.title = String(f.val).slice(0, 100);
        chip.onclick = () => applyFieldToItem(f.path, modal);
        chips.appendChild(chip);
      });
      container.appendChild(chips);
    }

    // Syntax-highlighted JSON
    const jsonWrap = document.createElement('div');
    jsonWrap.style.cssText = 'background:#0f172a;border-radius:8px;padding:10px;overflow:auto;max-height:300px;';
    const pre = document.createElement('pre');
    pre.style.cssText = 'margin:0;white-space:pre;word-break:normal;font-size:11px;font-family:monospace;line-height:1.6;';
    try {
      let jsonStr = JSON.stringify(data, null, 2);
      const truncated = jsonStr.length > 6000;
      if (truncated) jsonStr = jsonStr.slice(0, 6000);
      pre.innerHTML = RewstDOM._syntaxHighlightJSON(jsonStr) + (truncated ? '\n<span style="color:#64748b;">... (truncated)</span>' : '');
    } catch (e) {
      pre.textContent = String(data);
    }
    jsonWrap.appendChild(pre);
    container.appendChild(jsonWrap);
  }

  function applyFieldToItem(fieldPath, modal) {
    // Auto-detect data path from field path
    // e.g. "result.items.name" → dataPath = "result.items", leaf = "name"
    // e.g. "ran_for_org" → dataPath = "", leaf = "ran_for_org"
    // For arrays, the path already drills into [0], so the parent path is the array container
    // We only auto-set dataPath if it's deeper than 1 level
    const parts = fieldPath.split('.');
    const leafField = parts[parts.length - 1];

    // Smart auto-fill based on component type
    const type = modalItem.type;

    if (type === 'metric') {
      modalItem.valueField = fieldPath;
      const vfIn = modal.querySelector('#modal-valuefield');
      if (vfIn) vfIn.value = fieldPath;
    } else if (type === 'table') {
      // For tables, use just the leaf field name (data path handles the nesting)
      const existing = modalItem.columns ? modalItem.columns.split(',').map(s => s.trim()).filter(Boolean) : [];
      if (!existing.includes(fieldPath)) existing.push(fieldPath);
      modalItem.columns = existing.join(', ');
      const colIn = modal.querySelector('#modal-columns');
      if (colIn) colIn.value = modalItem.columns;
      // Re-render to update chip states
      renderTypeFields(modal);
    } else if (type === 'bar-chart' || type === 'line-chart' || type === 'pie-chart') {
      // First click → X field, second → Y field
      if (!modalItem.xField) {
        modalItem.xField = fieldPath;
        const xIn = modal.querySelector('#modal-xfield');
        if (xIn) xIn.value = fieldPath;
      } else {
        modalItem.yField = fieldPath;
        const yIn = modal.querySelector('#modal-yfield');
        if (yIn) yIn.value = fieldPath;
      }
    }
  }

  function saveModalItem() {
    if (!modalState) return;
    const { rowIdx, itemIdx } = modalState;
    const page = appConfig.navItems[selectedPageIdx];

    // Read current modal input values
    const titleIn = document.getElementById('modal-title');
    const datapathIn = document.getElementById('modal-datapath');
    if (titleIn) modalItem.title = titleIn.value;
    if (datapathIn) modalItem.dataPath = datapathIn.value;
    // workflowId is already set by the autocomplete onSelect callback

    page.rows[rowIdx].items[itemIdx] = { ...modalItem };
    closeModal();

    // Re-render canvas rows
    const rowsWrap = document.getElementById('rows-container');
    if (rowsWrap) renderRows(rowsWrap, page, appConfig.theme);
  }

  // ============================================
  // STEP 2: BUILDING
  // ============================================

  async function renderBuilding() {
    container.innerHTML = `
      <div style="max-width:600px;margin:60px auto;padding:40px;background:white;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
        <h2 style="font-size:20px;font-weight:700;color:#1e293b;margin:0 0 8px;">Building Your App</h2>
        <p style="color:#64748b;font-size:14px;margin:0 0 24px;">${appConfig.name}</p>
        <div id="build-log" style="background:#0f172a;border-radius:8px;padding:16px;font-family:monospace;font-size:12px;color:#94a3b8;min-height:120px;max-height:300px;overflow-y:auto;margin-bottom:20px;"></div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div id="build-spinner" style="width:20px;height:20px;border:3px solid #e2e8f0;border-top-color:#009490;border-radius:50%;animation:spin 0.8s linear infinite;"></div>
          <span id="build-status" style="font-size:14px;color:#475569;">Starting...</span>
        </div>
      </div>
      <style>@keyframes spin { to { transform: rotate(360deg); } }</style>
    `;

    const logEl = container.querySelector('#build-log');
    const statusEl = container.querySelector('#build-status');
    const spinnerEl = container.querySelector('#build-spinner');

    function log(msg, color) {
      buildLog.push(msg);
      const line = document.createElement('div');
      line.style.cssText = `color:${color || '#94a3b8'};margin-bottom:2px;`;
      line.textContent = `> ${msg}`;
      logEl.appendChild(line);
      logEl.scrollTop = logEl.scrollHeight;
    }

    function setStatus(msg) {
      statusEl.textContent = msg;
    }

    try {
      log('Generating app HTML...', '#60a5fa');
      setStatus('Generating HTML...');

      const appHtml = generateAppHtml();
      log(`Generated ${(appHtml.length / 1024).toFixed(1)}KB of HTML`, '#34d399');

      log('Checking for existing apps...', '#60a5fa');
      setStatus('Checking domain...');

      // Domain must end with .rew.st — auto-append if user just typed a slug
      let domain = appConfig.domain.toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (!domain.endsWith('.rew.st')) domain = domain + '.rew.st';

      // Check if domain already exists and make it unique if needed
      try {
        const existingApps = await rewst.getApps();
        const baseDomain = domain.replace(/\.rew\.st$/, '');
        let finalDomain = domain;
        let suffix = 2;
        while (existingApps.some(a => a.domain === finalDomain)) {
          finalDomain = `${baseDomain}-${suffix}.rew.st`;
          suffix++;
        }
        if (finalDomain !== domain) {
          log(`Domain "${domain}" already exists, using "${finalDomain}" instead`, '#f59e0b');
          domain = finalDomain;
        }
      } catch (e) {
        log('Could not check existing apps, proceeding anyway...', '#f59e0b');
      }

      log('Creating app in Rewst...', '#60a5fa');
      setStatus('Creating app...');

      const app = await rewst.createApp(appConfig.name, domain);

      if (!app || !app.id) throw new Error('Failed to create app — no ID returned');
      log(`App created: ${app.id}`, '#34d399');

      log('Setting page HTML...', '#60a5fa');
      setStatus('Setting page HTML...');

      const pages = await rewst.getPages(app.id);
      const pageId = pages && pages[0] && pages[0].id;
      if (!pageId) throw new Error('No pages found on new app');

      await rewst.setPageHtml(pageId, app.id, appHtml);
      log('Page HTML set', '#34d399');

      if (appConfig.publish) {
        log('Publishing app...', '#60a5fa');
        setStatus('Publishing...');
        await rewst.publishApp(app.id);
        log('App published!', '#34d399');
      }

      result = { appId: app.id, appHtml };
      log('Done!', '#34d399');
      setStatus('Complete!');
      spinnerEl.style.borderTopColor = '#34d399';

      setTimeout(() => {
        step = 'done';
        render();
      }, 800);

    } catch (err) {
      log(`Error: ${err.message || err}`, '#f87171');
      setStatus('Build failed');
      spinnerEl.style.display = 'none';

      const retryBtn = document.createElement('button');
      retryBtn.textContent = 'Back to Editor';
      retryBtn.style.cssText = 'margin-top:16px;padding:10px 20px;background:#009490;color:white;border:none;border-radius:8px;font-size:14px;cursor:pointer;';
      retryBtn.onclick = () => { step = 'config'; render(); };
      container.querySelector('div').appendChild(retryBtn);
    }
  }

  // ============================================
  // HTML GENERATOR
  // ============================================

  // ============================================
  // LIB SERIALIZATION (for generated app injection)
  // ============================================

  function serializeLibs() {
    // RewstApp: class toString() works; REWST_DEFAULTS is module-scoped so hardcode it
    const rewstAppSrc = 'const REWST_DEFAULTS = ' + JSON.stringify({
      BASE_URL: 'https://app.rewst.io',
      GRAPHQL_PATH: '/graphql',
      SKIP_CONTEXT_WORKFLOWS: ['AI Internal Ticket Analysis']
    }) + ';\n' + RewstApp.toString() + '\nif(typeof window!=="undefined")window.RewstApp=RewstApp;\n';

    // RewstDOM: serialize each method/property into an object literal
    const parts = ['const RewstDOM = {'];
    const keys = Object.keys(RewstDOM);
    keys.forEach((key, i) => {
      const val = RewstDOM[key];
      if (typeof val === 'function') {
        parts.push('  ' + val.toString() + (i < keys.length - 1 ? ',' : ''));
      } else {
        parts.push('  ' + key + ': ' + JSON.stringify(val) + (i < keys.length - 1 ? ',' : ''));
      }
    });
    parts.push('};\nif(typeof window!=="undefined")window.RewstDOM=RewstDOM;');
    const rewstDOMSrc = parts.join('\n');

    return rewstAppSrc + '\n' + rewstDOMSrc;
  }

  // ============================================
  // HTML GENERATOR
  // ============================================

  function generateAppHtml() {
    const theme = appConfig.theme;
    const navItems = appConfig.navItems;
    const libsSrc = serializeLibs();

    // Build page render functions using DOM-based approach (no template literals in output)
    const pageScripts = navItems.map(page => {
      const pageName = page.name.replace(/'/g, "\\'");
      const items = page.rows.flatMap(r => r.items);

      // Build row creation code
      let renderBody = '';
      renderBody += '    var h2=document.createElement("h2");h2.style.cssText="font-size:22px;font-weight:700;margin-bottom:20px";h2.textContent=\'' + pageName + '\';c.appendChild(h2);\n';

      page.rows.forEach((row, ri) => {
        renderBody += '    var row' + ri + '=document.createElement("div");row' + ri + '.style.cssText="display:flex;gap:16px;margin-bottom:16px";\n';

        row.items.forEach((item, ii) => {
          const slotVar = 's' + ri + '_' + ii;
          renderBody += '    var ' + slotVar + '=document.createElement("div");' + slotVar + '.style.cssText="flex:1;min-width:0";\n';

          if (!item) {
            renderBody += '    ' + slotVar + '.style.cssText+="padding:20px;background:white;border-radius:10px;border:2px dashed #e2e8f0;display:flex;align-items:center;justify-content:center;color:#94a3b8";' + slotVar + '.textContent="Empty slot";\n';
          } else if (item.type === 'metric') {
            // Placeholder metric card, will be replaced after data loads
            renderBody += '    ' + slotVar + '.appendChild(RewstDOM.createMetricCard({title:\'' + (item.title || 'Metric').replace(/'/g, "\\'") + '\',icon:\'' + (item.icon || 'speed') + '\',color:\'' + (item.color || 'teal') + '\',value:"Loading...",solidBackground:true}));\n';
          } else if (item.type === 'table') {
            renderBody += '    ' + slotVar + '.innerHTML=\'<div class="card"><p style="color:#94a3b8;text-align:center">Loading table...</p></div>\';\n';
          } else if (item.type === 'bar-chart' || item.type === 'line-chart' || item.type === 'pie-chart') {
            renderBody += '    ' + slotVar + '.innerHTML=\'<div class="card"><p style="color:#94a3b8;text-align:center">Loading chart...</p></div>\';\n';
          } else if (item.type === 'form') {
            renderBody += '    ' + slotVar + '.innerHTML=\'<div style="padding:20px;text-align:center;color:#94a3b8">Loading form...</div>\';\n';
          } else {
            renderBody += '    ' + slotVar + '.innerHTML=\'<div class="card"><p style="color:#94a3b8">' + (item.title || 'Component') + '</p></div>\';\n';
          }

          renderBody += '    row' + ri + '.appendChild(' + slotVar + ');\n';
        });

        renderBody += '    c.appendChild(row' + ri + ');\n';
      });

      // Data loading: fetch workflow data and update components
      const dataItems = items.filter(Boolean);
      // Group items by workflowId to avoid duplicate fetches
      const wfGroups = {};
      dataItems.forEach((item, idx) => {
        if (item.workflowId) {
          if (!wfGroups[item.workflowId]) wfGroups[item.workflowId] = [];
          wfGroups[item.workflowId].push({ item, idx });
        }
      });

      // Fetch each unique workflow once
      Object.entries(wfGroups).forEach(([wfId, entries]) => {
        const wfVar = 'wf_' + sanitizeVar(entries[0].item.title || wfId.slice(0, 8));
        renderBody += '    var ' + wfVar + '=null;\n';
        renderBody += '    try{var r_' + wfVar + '=await rewst.getLastWorkflowExecution("' + wfId + '");' + wfVar + '=r_' + wfVar + '&&r_' + wfVar + '.output?r_' + wfVar + '.output:r_' + wfVar + ';}catch(e){try{var s_' + wfVar + '=await rewst.getWorkflowSchema("' + wfId + '");if(s_' + wfVar + ')' + wfVar + '=s_' + wfVar + ';}catch(e2){}}\n';

        entries.forEach(({ item, idx }) => {
          // Find the slot var for this item
          let slotVar = null;
          let counter = 0;
          for (let ri = 0; ri < page.rows.length; ri++) {
            for (let ii = 0; ii < page.rows[ri].items.length; ii++) {
              if (page.rows[ri].items[ii] === item) { slotVar = 's' + ri + '_' + ii; }
              counter++;
            }
          }
          if (!slotVar) return;

          if (item.type === 'metric') {
            const vf = item.valueField || 'value';
            renderBody += '    if(' + wfVar + '){var mv=' + wfVar + '["' + vf + '"];if(typeof mv==="number")mv=mv.toLocaleString();' + slotVar + '.innerHTML="";' + slotVar + '.appendChild(RewstDOM.createMetricCard({title:\'' + (item.title || 'Metric').replace(/'/g, "\\'") + '\',icon:\'' + (item.icon || 'speed') + '\',color:\'' + (item.color || 'teal') + '\',value:mv||"—",solidBackground:true}));}\n';
          } else if (item.type === 'table') {
            const cols = (item.columns || 'value').split(',').map(c => c.trim()).filter(Boolean);
            renderBody += '    if(' + wfVar + '){try{var tblData=[];var tblObj=' + wfVar + ';var tblKeys=Object.keys(tblObj);for(var ti=0;ti<tblKeys.length;ti++){if(Array.isArray(tblObj[tblKeys[ti]])){tblData=tblObj[tblKeys[ti]];break;}}if(tblData.length>0){var tbl=RewstDOM.createTable(tblData,{columns:' + JSON.stringify(cols) + ',title:\'' + (item.title || 'Table').replace(/'/g, "\\'") + '\',sortable:true,searchable:tblData.length>5,pagination:tblData.length>10?10:false,refreshable:false});' + slotVar + '.innerHTML="";' + slotVar + '.appendChild(tbl);}}catch(e){console.warn("table",e)}}\n';
          } else if (item.type === 'bar-chart' || item.type === 'line-chart' || item.type === 'pie-chart') {
            const chartType = item.type === 'bar-chart' ? 'bar' : item.type === 'line-chart' ? 'line' : 'pie';
            const xF = item.xField || 'label';
            const yF = item.yField || 'value';
            renderBody += '    if(' + wfVar + '){try{var cData=[];var cObj=' + wfVar + ';var cKeys=Object.keys(cObj);for(var ci=0;ci<cKeys.length;ci++){if(Array.isArray(cObj[cKeys[ci]])){cData=cObj[cKeys[ci]].map(function(x){return{label:x["' + xF + '"]||"Unknown",value:x["' + yF + '"]||0}});break;}}if(cData.length>0){var ch=RewstDOM.createChart(cData,{type:"' + chartType + '",title:\'' + (item.title || 'Chart').replace(/'/g, "\\'") + '\',x:"label",y:"value",refreshable:false});' + slotVar + '.innerHTML="";' + slotVar + '.appendChild(ch);}}catch(e){console.warn("chart",e)}}\n';
          }
        });
      });

      // Forms (separate from workflow data)
      dataItems.forEach(item => {
        if (item.type === 'form' && item.formId) {
          let slotVar = null;
          for (let ri = 0; ri < page.rows.length; ri++) {
            for (let ii = 0; ii < page.rows[ri].items.length; ii++) {
              if (page.rows[ri].items[ii] === item) { slotVar = 's' + ri + '_' + ii; }
            }
          }
          if (!slotVar) return;
          renderBody += '    try{var f=await RewstDOM.createForm("' + item.formId + '",{rewstApp:rewst});' + slotVar + '.innerHTML="";' + slotVar + '.appendChild(f);}catch(e){console.warn("form",e);' + slotVar + '.innerHTML=\'<div class="card"><p style="color:#ef4444">Form error: \'+e.message+\'</p></div>\';}\n';
        }
      });

      return '  pages["' + page.path + '"]={render:async function(c){\n' + renderBody + '  }};\n';
    }).join('\n');

    // Build HTML using string concatenation — libs go in their own <script> tag
    let html = '';
    html += '<!DOCTYPE html>\n<html lang="en">\n<head>\n';
    html += '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n';
    html += '<title>' + appConfig.title + '</title>\n';
    html += '<script src="https://cdn.tailwindcss.com"><\/script>\n';
    html += '<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">\n';
    html += '<link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">\n';
    html += '<script src="https://cdn.jsdelivr.net/npm/chart.js"><\/script>\n';
    html += '<style>\n';
    html += '*{font-family:"Poppins",sans-serif;box-sizing:border-box}body{margin:0;background:#f1f5f9}\n';
    html += '.shell{display:flex;height:100vh;overflow:hidden}\n';
    html += '.sb{width:220px;min-width:220px;background:' + theme.sidebar + ';display:flex;flex-direction:column}\n';
    html += '.sb-h{padding:20px 16px;border-bottom:1px solid rgba(255,255,255,0.08)}\n';
    html += '.sb-t{font-size:16px;font-weight:700;color:white}\n';
    html += '.sb-n{padding:12px 8px;flex:1;overflow-y:auto}\n';
    html += '.ni{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;cursor:pointer;margin-bottom:2px;color:' + theme.sidebarText + ';font-size:13px;font-weight:500;transition:background 0.15s}\n';
    html += '.ni:hover{background:rgba(255,255,255,0.06)}\n';
    html += '.ni.active{background:' + theme.primary + ';color:white}\n';
    html += '.ni .material-icons{font-size:17px}\n';
    html += '.mc{flex:1;overflow-y:auto;padding:28px 32px}\n';
    html += '.card{background:white;border-radius:10px;padding:20px;box-shadow:0 1px 3px rgba(0,0,0,0.07)}\n';
    // Metric card gradient CSS
    html += '.card-metric{padding:1.5rem;border-radius:0.5rem;box-shadow:0 1px 3px rgba(0,0,0,0.1);transition:all 0.2s ease;min-height:140px;display:flex;flex-direction:column}\n';
    COLOR_OPTIONS.forEach(c => {
      const colorMap = {
        teal: 'linear-gradient(135deg,#009490 0%,#2BB5B6 100%)',
        fandango: 'linear-gradient(135deg,#C64A9A 0%,#D666AB 100%)',
        orange: 'linear-gradient(135deg,#F9A100 0%,#FFB520 100%)',
        success: 'linear-gradient(135deg,#2BB5B6 0%,#3DD5D6 100%)',
        error: 'linear-gradient(135deg,#F75B58 0%,#FF8B89 100%)',
        warning: 'linear-gradient(135deg,#F9A100 0%,#FFBD40 100%)',
        snooze: 'linear-gradient(135deg,#504384 0%,#6F63AB 100%)',
        bask: 'linear-gradient(135deg,#F75B58 0%,#FF8B89 100%)',
      };
      if (colorMap[c.value]) {
        html += '.card-metric-' + c.value + '{background:' + colorMap[c.value] + '}\n';
      }
    });
    html += '</style>\n</head>\n<body>\n';

    // App shell
    html += '<div class="shell"><div class="sb"><div class="sb-h"><div class="sb-t">' + appConfig.title + '</div></div><nav class="sb-n">\n';
    navItems.forEach(item => {
      html += '<div class="ni" data-p="' + item.path + '" onclick="go(this.dataset.p)"><span class="material-icons">' + item.icon + '</span>' + item.name + '</div>\n';
    });
    html += '</nav></div><div class="mc" id="mc"></div></div>\n';

    // Libs in their own script tag (avoids template literal collision)
    html += '<script>\n' + libsSrc + '\n<\/script>\n';

    // App logic in separate script tag
    html += '<script>\n';
    html += '(async function(){\n';
    html += '  var rewst=new RewstApp({debug:false});await rewst.init();\n';
    html += '  var pages={},cur=null;\n\n';
    html += pageScripts;
    html += '  window.go=function(p){if(cur===p)return;cur=p;document.querySelectorAll(".ni").forEach(function(el){el.classList.toggle("active",el.dataset.p===p)});var m=document.getElementById("mc");m.innerHTML="";if(pages[p])pages[p].render(m);};\n';

    const homePath = navItems.find(p => p.isHome)?.path || navItems[0]?.path || '';
    html += '  window.go("' + homePath + '");\n';
    html += '})();\n';
    html += '<\/script>\n</body>\n</html>';

    return html;
  }

  function sanitizeId(str) {
    return (str || 'comp').toLowerCase().replace(/[^a-z0-9]/g, '-');
  }

  // JS-safe variable name (underscores instead of hyphens)
  function sanitizeVar(str) {
    return (str || 'comp').toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/^_+|_+$/g, '');
  }

  // ============================================
  // STEP 3: DONE
  // ============================================

  function renderDone() {
    container.innerHTML = `
      <div style="max-width:560px;margin:80px auto;padding:40px;background:white;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,0.1);text-align:center;">
        <div style="width:64px;height:64px;background:#f0fffe;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;">
          <span class="material-icons" style="font-size:32px;color:#009490;">check_circle</span>
        </div>
        <h2 style="font-size:22px;font-weight:700;color:#1e293b;margin:0 0 8px;">App Built!</h2>
        <p style="color:#64748b;font-size:14px;margin:0 0 28px;">${appConfig.name} has been ${appConfig.publish ? 'published' : 'created'} successfully.</p>
        <div style="background:#f8fafc;border-radius:8px;padding:16px;margin-bottom:24px;text-align:left;">
          <div style="font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:4px;">App ID</div>
          <div style="font-size:13px;color:#1e293b;font-family:monospace;">${result?.appId || '—'}</div>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button onclick="navigateTo('main')" style="padding:10px 22px;background:#009490;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
            Back to Command Center
          </button>
          <button onclick="window.rerenderBuilder()" style="padding:10px 22px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;color:#475569;">
            Build Another
          </button>
        </div>
      </div>
    `;

    window.rerenderBuilder = () => {
      step = 'config';
      buildLog = [];
      result = null;
      render();
    };
  }

  // ============================================
  // INIT
  // ============================================

  // Expose internals for programmatic builds (e.g. updating existing apps)
  window._builder = { generateAppHtml, appConfig, sanitizeId, sanitizeVar };

  await render();
});
