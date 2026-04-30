// ============================================
// ITEMS MANAGER - UNIFIED WORKFLOWS + FORMS
// ============================================
// Unified list of workflows and forms with shared tag-based folder system.
// Sidebar folder nav, click-to-select rows (shift+click range), tag filter, type filter, grid/list view.
// Virtual folders via tag description="folder". Forms and workflows share the same tag pool.

(function() {

  const T = {
    pageBg:'#0f1219', navBg:'#161b26', navBorder:'#1e2536',
    sidebarBg:'#131a28', sidebarBorder:'#1e2536',
    cardBg:'#1a2035', cardBorder:'#242d42', cardHover:'#1e2744',
    inputBg:'#111827', inputBorder:'#1e2536',
    modalBg:'#1a2035', modalBorder:'#242d42', modalOverlay:'rgba(0,0,0,0.7)',
    menuBg:'#1a2035', menuBorder:'#242d42', menuHover:'#222c44',
    skeletonBg:'#242d42', divider:'#1e2536',
    textPrimary:'#e2e8f0', textSecondary:'#94a3b8', textMuted:'#64748b',
    accent:'#009490', accentLight:'#2BB5B6', accentGlow:'rgba(0,148,144,0.15)',
    accentShadow:'0 2px 12px rgba(0,148,144,0.3)',
    liveGreen:'#10b981', dangerRed:'#ef4444',
    dangerBg:'rgba(239,68,68,0.12)', dangerBorder:'rgba(239,68,68,0.25)',
    folderBg:'rgba(51,65,85,0.2)', folderBgHover:'rgba(51,65,85,0.35)',
    selectBg:'rgba(0,148,144,0.08)', selectBorder:'rgba(0,148,144,0.25)',
  };

  const FOLDER_MARKER = 'folder';
  const FOLDER_COLOR = '#334155';

  // Custom folder images — paste direct image URLs here (right-click image → "Copy image address").
  const FOLDER_ICON_URL      = 'https://i.imgur.com/4mCvvlw.png'; // closed folder
  const FOLDER_ICON_URL_OPEN = 'https://i.imgur.com/7IMMKa9.png'; // open folder

  // Toggle persisted in localStorage — true = use custom images (if URLs set), false = material icons
  const LS_CUSTOM_ICONS = 'rewst-items-custom-folder-icons';
  let useCustomFolderIcons = (function() {
    try { return localStorage.getItem(LS_CUSTOM_ICONS) !== 'false'; } catch (_) { return true; }
  })();
  function persistCustomIcons() {
    try { localStorage.setItem(LS_CUSTOM_ICONS, String(useCustomFolderIcons)); } catch (_) {}
  }

  // Render a folder icon element.
  // isOpen: true = open state. color only applies to material icons.
  function folderIconHTML(iconName, color, size, isOpen) {
    const px = size || 15;
    if (useCustomFolderIcons && FOLDER_ICON_URL) {
      const url = (isOpen && FOLDER_ICON_URL_OPEN) ? FOLDER_ICON_URL_OPEN : FOLDER_ICON_URL;
      return '<img src="' + url + '" style="width:' + px + 'px;height:' + px + 'px;object-fit:contain;flex-shrink:0;" alt="folder">';
    }
    // Material icons stay small regardless of what size was passed for custom icons
    return '<span class="material-icons" style="font-size:18px;color:' + (color || T.textMuted) + ';">' + iconName + '</span>';
  }

  // Unified items array: each entry is a workflow or form with .type = 'workflow' | 'form'
  let items = [];
  let tags = [];
  let folderTags = [];
  let tagMap = new Map();
  let selectedIds = new Set();
  let lastClickedIdx = -1;
  let searchTerm = '';
  let sortBy = 'name';
  let sortDir = 'asc';
  let activeTagFilters = new Set(); // Multiple tag filters
  let selectedFolder = 'all';
  let loading = true;
  let expandedFolders = new Set(); // Track which folders are expanded in tree view

  // View mode + type filter (persisted in localStorage)
  const LS_VIEW_MODE = 'rewst-items-view-mode';
  const LS_TYPE_FILTER = 'rewst-items-type-filter';
  let viewMode = (typeof localStorage !== 'undefined' && localStorage.getItem(LS_VIEW_MODE)) || 'list'; // 'list' | 'grid'
  // Multi-select type filter — empty Set means "show all types". Stored as JSON array.
  let activeTypeFilters = (function () {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(LS_TYPE_FILTER);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr.filter(v => v === 'workflow' || v === 'form') : []);
    } catch (_) { return new Set(); }
  })();
  function persistTypeFilters() {
    try { localStorage.setItem(LS_TYPE_FILTER, JSON.stringify(Array.from(activeTypeFilters))); } catch (_) {}
  }

  // Type configuration — icon, color, labels
  const TYPE_CONFIG = {
    workflow: { icon: 'account_tree', color: '#2BB5B6', label: 'Workflow', labelPlural: 'Workflows' },
    form:     { icon: 'assignment',   color: '#fbbf24', label: 'Form',     labelPlural: 'Forms' },
  };

  // Render target management - supports standalone page and embedded tab
  let renderTarget = null;
  let renderMode = 'standalone'; // 'standalone' | 'embedded'

  // Detail panel — right-hand preview of the focused item
  let selectedDetailId = null;
  // Cache last-rendered detail node keyed by item id so we don't re-fetch form HTML
  // on every root render. Invalidated when selectedDetailId changes.
  let detailPanelCache = { id: null, node: null };
  // Cache workflow I/O schemas by workflow id so we don't refetch on every detail render
  const schemaCache = new Map();
  // Persisted, user-adjustable detail panel width (drag handle on its left edge)
  const LS_DETAIL_WIDTH = 'rewst-items-detail-panel-width';
  const DETAIL_MIN = 300, DETAIL_MAX = 720;
  let detailPanelWidth = (function () {
    const v = parseInt((typeof localStorage !== 'undefined' && localStorage.getItem(LS_DETAIL_WIDTH)) || '', 10);
    return Number.isFinite(v) && v >= DETAIL_MIN && v <= DETAIL_MAX ? v : 380;
  })();

  // Inject dark-themed scrollbar styles once per document
  (function injectScrollbarStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('rewst-items-scrollbar-style')) return;
    const style = document.createElement('style');
    style.id = 'rewst-items-scrollbar-style';
    style.textContent =
      '.rewst-items-scroll{scrollbar-width:thin;scrollbar-color:' + T.cardBorder + ' transparent;}' +
      '.rewst-items-scroll::-webkit-scrollbar{width:10px;height:10px;background:transparent;}' +
      '.rewst-items-scroll::-webkit-scrollbar-track{background:transparent;}' +
      '.rewst-items-scroll::-webkit-scrollbar-thumb{background:' + T.cardBorder + ';border-radius:10px;border:2px solid transparent;background-clip:padding-box;}' +
      '.rewst-items-scroll::-webkit-scrollbar-thumb:hover{background:' + T.accent + ';border:2px solid transparent;background-clip:padding-box;}' +
      '.rewst-items-scroll::-webkit-scrollbar-corner{background:transparent;}';
    document.head.appendChild(style);
  })();

  function isFolderTag(tag) { return (tag.description || '').startsWith(FOLDER_MARKER); }

  // Get parent folder ID from description: "folder:/parentId" → parentId, "folder" → null
  function getFolderParentId(tag) {
    const desc = tag.description || '';
    if (desc.startsWith('folder:/')) return desc.slice(8) || null;
    return null;
  }

  // Build folder tree: returns array of root folders, each with .children array
  function buildFolderTree() {
    const byId = new Map();
    folderTags.forEach(f => byId.set(f.id, { ...f, children: [] }));
    const roots = [];
    byId.forEach(node => {
      const parentId = getFolderParentId(node);
      if (parentId && byId.has(parentId)) {
        byId.get(parentId).children.push(node);
      } else {
        roots.push(node);
      }
    });
    // Sort each level alphabetically
    const sortNodes = (arr) => { arr.sort((a, b) => (a.name || '').localeCompare(b.name || '')); arr.forEach(n => sortNodes(n.children)); };
    sortNodes(roots);
    return roots;
  }

  // Build an "open in Rewst" link for an item based on its type
  function buildItemLink(item) {
    const base = rewst._getBaseUrl();
    const orgId = item.orgId || rewst.orgId;
    const segment = item.type === 'form' ? 'forms' : 'workflows';
    return base + '/organizations/' + orgId + '/' + segment + '/' + item.id;
  }

  // Type-aware tag setter — forms and workflows use different mutations
  async function setItemTags(item, newIds, opts) {
    if (item.type === 'form') {
      return rewst.setFormTags(item.id, newIds);
    }
    return rewst.setWorkflowTags(item.id, newIds, opts || {});
  }

  // Get all descendant folder IDs (recursive)
  function getDescendantFolderIds(folderId) {
    const ids = new Set();
    const walk = (id) => {
      folderTags.forEach(f => {
        if (getFolderParentId(f) === id && !ids.has(f.id)) { ids.add(f.id); walk(f.id); }
      });
    };
    walk(folderId);
    return ids;
  }

  function getWorkflowFolders(wf) {
    return (wf.tags || []).filter(t => {
      if (t.description !== undefined) return isFolderTag(t);
      const ft = tagMap.get(t.id); return ft && isFolderTag(ft);
    });
  }

  function getWorkflowRegularTags(wf) {
    return (wf.tags || []).filter(t => {
      if (t.description !== undefined) return !isFolderTag(t);
      const ft = tagMap.get(t.id); return !ft || !isFolderTag(ft);
    });
  }

  function sortWfs(list) {
    return [...list].sort((a, b) => {
      let aV, bV;
      if (sortBy === 'name') { aV = (a.name || '').toLowerCase(); bV = (b.name || '').toLowerCase(); }
      else if (sortBy === 'updated') { aV = parseInt(a.updatedAt) || 0; bV = parseInt(b.updatedAt) || 0; }
      else if (sortBy === 'timeSaved') { aV = a.humanSecondsSaved || 0; bV = b.humanSecondsSaved || 0; }
      if (typeof aV === 'string') return sortDir === 'asc' ? aV.localeCompare(bV) : bV.localeCompare(aV);
      return sortDir === 'asc' ? aV - bV : bV - aV;
    });
  }

  function filterWfs(list) {
    let result = list;
    // Type filter (all | workflow | form)
    if (activeTypeFilters.size > 0) result = result.filter(wf => activeTypeFilters.has(wf.type));
    if (selectedFolder === 'uncategorized') result = result.filter(wf => getWorkflowFolders(wf).length === 0);
    else if (selectedFolder !== 'all') result = result.filter(wf => (wf.tags || []).some(t => t.id === selectedFolder));
    if (activeTagFilters.size > 0) result = result.filter(wf => (wf.tags || []).some(t => activeTagFilters.has(t.id)));
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      result = result.filter(wf => (wf.name || '').toLowerCase().includes(s) || (wf.description || '').toLowerCase().includes(s) || (wf.tags || []).some(t => (t.name || '').toLowerCase().includes(s)));
    }
    return result;
  }

  function formatTime(s) { if (!s || s <= 0) return '\u2014'; if (s < 60) return s + 's'; if (s < 3600) return Math.round(s / 60) + 'm'; if (s < 86400) return (s / 3600).toFixed(1) + 'h'; return (s / 86400).toFixed(1) + 'd'; }
  function timeAgo(ts) { if (!ts) return ''; const d = Date.now() - ts; const m = Math.floor(d / 60000), h = Math.floor(d / 3600000), dy = Math.floor(d / 86400000); if (m < 1) return 'now'; if (m < 60) return m + 'm'; if (h < 24) return h + 'h'; if (dy < 30) return dy + 'd'; return Math.floor(dy / 30) + 'mo'; }

  function getTriggerIcons(wf) {
    const trigs = (wf.triggers || []).filter(t => t.enabled !== false);
    const types = new Map();
    trigs.forEach(t => { const n = t.triggerType?.name || ''; if (!types.has(n)) types.set(n, 0); types.set(n, types.get(n) + 1); });
    return Array.from(types.entries()).map(([name]) => {
      const lo = name.toLowerCase();
      if (lo.includes('cron')) return { icon: 'schedule', color: '#a78bfa', name: name };
      if (lo.includes('webhook')) return { icon: 'webhook', color: '#38bdf8', name: name };
      if (lo.includes('form')) return { icon: 'assignment', color: '#fbbf24', name: name };
      if (lo.includes('app platform')) return { icon: 'devices', color: '#34d399', name: name };
      return { icon: 'play_arrow', color: '#94a3b8', name: name };
    });
  }

  function getUniqueRegularTags() {
    const tagCounts = new Map();
    items.forEach(wf => { getWorkflowRegularTags(wf).forEach(t => { if (!tagCounts.has(t.id)) tagCounts.set(t.id, { ...t, count: 0 }); tagCounts.get(t.id).count++; }); });
    return Array.from(tagCounts.values()).sort((a, b) => b.count - a.count);
  }

  // ============================================
  // RENDER
  // ============================================

  function render() {
    if (!renderTarget) return;
    // Preserve main-area scroll position across re-renders so clicking a row/card
    // doesn't jump the list back to the top.
    const prevMain = renderTarget.querySelector('[data-items-main]');
    const savedScrollTop = prevMain ? prevMain.scrollTop : 0;
    renderTarget.innerHTML = '';

    const wrap = document.createElement('div');

    if (renderMode === 'standalone') {
      wrap.style.cssText = 'height:100vh;background:' + T.pageBg + ';display:flex;flex-direction:column;overflow:hidden;';

      // Nav (standalone only)
      const nav = document.createElement('header');
      nav.style.cssText = 'background:' + T.navBg + ';border-bottom:1px solid ' + T.navBorder + ';padding:0 24px;display:flex;align-items:center;justify-content:space-between;height:52px;flex-shrink:0;';
      nav.innerHTML = '<div style="display:flex;align-items:center;gap:12px;"><button id="btn-back" style="display:flex;align-items:center;gap:4px;background:none;border:none;color:' + T.textMuted + ';font-size:12px;cursor:pointer;font-family:inherit;"><span class="material-icons" style="font-size:16px;">arrow_back</span>Command Center</button><div style="width:1px;height:20px;background:' + T.divider + ';"></div><span class="material-icons" style="color:' + T.accentLight + ';font-size:18px;">folder_special</span><span style="font-size:14px;font-weight:700;color:' + T.textPrimary + ';">Items</span>' + (!loading ? '<span style="font-size:11px;color:' + T.textMuted + ';">' + items.length + '</span>' : '') + '</div><button id="btn-new-folder" style="display:flex;align-items:center;gap:5px;padding:6px 12px;background:' + T.accent + ';color:white;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;"><span class="material-icons" style="font-size:14px;">create_new_folder</span>New Folder</button>';
      wrap.appendChild(nav);
    } else {
      // Embedded mode — fill the container (flex:1 + width:100% so it fills both dims)
      wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;width:100%;flex:1;min-width:0;background:' + T.pageBg + ';';
    }

    // Split
    const split = document.createElement('div');
    split.style.cssText = 'display:flex;flex:1;overflow:hidden;min-height:0;';

    // Sidebar
    const sidebar = document.createElement('div');
    sidebar.style.cssText = 'width:200px;min-width:200px;background:' + T.sidebarBg + ';border-right:1px solid ' + T.sidebarBorder + ';overflow-y:auto;padding:12px 0;display:flex;flex-direction:column;';
    sidebar.className = 'rewst-items-scroll';

    sidebar.innerHTML = '<div style="padding:0 14px 8px;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.07em;color:' + T.textMuted + ';">FOLDERS</div>';

    const uncatCount = loading ? 0 : items.filter(wf => getWorkflowFolders(wf).length === 0).length;
    sidebar.appendChild(makeSidebarItem('all', 'All Items', 'folder_open', loading ? '...' : items.length));
    const uncatItem = makeSidebarItem('uncategorized', 'Uncategorized', 'folder_off', loading ? '...' : uncatCount);
    // Drop on Uncategorized = remove all folder tags
    uncatItem.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; uncatItem.style.background = T.accentGlow; uncatItem.style.borderLeftColor = T.accentLight; });
    uncatItem.addEventListener('dragleave', () => { uncatItem.style.background = selectedFolder === 'uncategorized' ? T.accentGlow : 'transparent'; uncatItem.style.borderLeftColor = selectedFolder === 'uncategorized' ? T.accent : 'transparent'; });
    uncatItem.addEventListener('drop', async (e) => {
      e.preventDefault(); uncatItem.style.background = selectedFolder === 'uncategorized' ? T.accentGlow : 'transparent';
      // Dropping a folder onto Uncategorized moves it to root level
      const droppedFolderId = e.dataTransfer.getData('text/folder');
      if (droppedFolderId) {
        const draggedTag = folderTags.find(t => t.id === droppedFolderId);
        if (!draggedTag || draggedTag.description === FOLDER_MARKER) return; // already root
        try {
          await rewst.updateTag(droppedFolderId, { name: draggedTag.name, description: FOLDER_MARKER });
          [tags, folderTags].forEach(arr => { const t = arr.find(t => t.id === droppedFolderId); if (t) t.description = FOLDER_MARKER; });
          tagMap.set(droppedFolderId, { ...tagMap.get(droppedFolderId), description: FOLDER_MARKER });
          RewstDOM.showSuccess('Moved to root', 1500);
        } catch (err) { RewstDOM.showError(err.message); }
        render(); return;
      }
      const raw = e.dataTransfer.getData('text/plain'); if (!raw) return;
      let dragIds; try { dragIds = JSON.parse(raw); if (!Array.isArray(dragIds)) dragIds = [dragIds]; } catch (_) { dragIds = [raw]; }
      let moved = 0;
      for (const wfId of dragIds) {
        const wf = items.find(w => w.id === wfId); if (!wf) continue;
        const wfFolders = getWorkflowFolders(wf); if (wfFolders.length === 0) continue;
        const folderIds = new Set(wfFolders.map(f => f.id));
        const newIds = (wf.tags || []).filter(t => !folderIds.has(t.id)).map(t => t.id);
        wf.tags = (wf.tags || []).filter(t => !folderIds.has(t.id));
        try { await setItemTags(wf, newIds, { comment: 'Removed from all folders' }); moved++; } catch (_) {}
      }
      render();
      if (moved) RewstDOM.showSuccess('Removed ' + moved + ' item' + (moved > 1 ? 's' : '') + ' from folders', 1500);
    });
    sidebar.appendChild(uncatItem);

    const divider = document.createElement('div');
    divider.style.cssText = 'height:1px;background:' + T.divider + ';margin:8px 14px;';
    sidebar.appendChild(divider);

    if (loading) {
      for (let i = 0; i < 3; i++) {
        const skel = document.createElement('div');
        skel.style.cssText = 'padding:0 14px;margin-bottom:4px;';
        skel.innerHTML = '<div class="animate-pulse" style="height:28px;background:' + T.skeletonBg + ';border-radius:5px;"></div>';
        sidebar.appendChild(skel);
      }
    } else {
      // Recursive sidebar folder tree
      const folderTree = buildFolderTree();
      function renderSidebarFolder(folder, depth) {
        const count = items.filter(wf => (wf.tags || []).some(t => t.id === folder.id)).length;
        const item = makeSidebarItem(folder.id, folder.name, 'folder', count, depth);
        const menuBtn = document.createElement('button');
        menuBtn.style.cssText = 'position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;color:' + T.textMuted + ';cursor:pointer;padding:1px;opacity:0;transition:opacity 0.15s;';
        menuBtn.innerHTML = '<span class="material-icons" style="font-size:14px;">more_horiz</span>';
        menuBtn.onclick = (e) => { e.stopPropagation(); showFolderCtx(folder, e.clientX, e.clientY); };
        item.style.position = 'relative';
        item.appendChild(menuBtn);
        item.onmouseenter = function() { menuBtn.style.opacity = '1'; if (selectedFolder !== folder.id) this.style.background = T.cardHover; };
        item.onmouseleave = function() { menuBtn.style.opacity = '0'; if (selectedFolder !== folder.id) this.style.background = 'transparent'; };
        // Right-click context menu
        item.addEventListener('contextmenu', (e) => { e.preventDefault(); showFolderCtx(folder, e.clientX, e.clientY); });
        // Folders themselves are draggable — drop onto another folder to nest it
        item.draggable = true;
        item.addEventListener('dragstart', (e) => {
          if (e.target.closest('button')) { e.preventDefault(); return; }
          e.dataTransfer.setData('text/folder', folder.id);
          e.dataTransfer.effectAllowed = 'move';
          item.style.opacity = '0.6';
        });
        item.addEventListener('dragend', () => { item.style.opacity = '1'; });
        // Sidebar drag-drop target (for workflows and folders)
        item.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; item.style.background = T.accentGlow; item.style.borderLeftColor = T.accentLight; });
        item.addEventListener('dragleave', () => { item.style.background = selectedFolder === folder.id ? T.accentGlow : 'transparent'; item.style.borderLeftColor = selectedFolder === folder.id ? T.accent : 'transparent'; });
        item.addEventListener('drop', async (e) => {
          e.preventDefault(); item.style.background = selectedFolder === folder.id ? T.accentGlow : 'transparent';
          // Folder-onto-folder: nest the dragged folder inside this one
          const droppedFolderId = e.dataTransfer.getData('text/folder');
          if (droppedFolderId) {
            if (droppedFolderId === folder.id) return;
            const descendants = getDescendantFolderIds(droppedFolderId);
            if (descendants.has(folder.id)) { RewstDOM.showError("Can't nest a folder inside its own child"); return; }
            const newDesc = FOLDER_MARKER + ':/' + folder.id;
            const draggedFolderTag = folderTags.find(t => t.id === droppedFolderId);
            try {
              await rewst.updateTag(droppedFolderId, { name: draggedFolderTag ? draggedFolderTag.name : droppedFolderId, description: newDesc });
              [tags, folderTags].forEach(arr => { const t = arr.find(t => t.id === droppedFolderId); if (t) t.description = newDesc; });
              tagMap.set(droppedFolderId, { ...tagMap.get(droppedFolderId), description: newDesc });
              RewstDOM.showSuccess('Moved into ' + folder.name, 1500);
            } catch (err) { RewstDOM.showError(err.message); }
            render(); return;
          }
          // Workflow drop (existing)
          const raw = e.dataTransfer.getData('text/plain'); if (!raw) return;
          let dragIds; try { dragIds = JSON.parse(raw); if (!Array.isArray(dragIds)) dragIds = [dragIds]; } catch (_) { dragIds = [raw]; }
          const folderTagIds = new Set(folderTags.map(t => t.id));
          let moved = 0;
          for (const wfId of dragIds) {
            const wf = items.find(w => w.id === wfId); if (!wf) continue;
            if ((wf.tags || []).some(t => t.id === folder.id)) continue;
            const nonFolderTags = (wf.tags || []).filter(t => !folderTagIds.has(t.id));
            const newIds = nonFolderTags.map(t => t.id).concat(folder.id);
            wf.tags = [...nonFolderTags, { id: folder.id, name: folder.name, color: folder.color, description: folder.description }];
            try { await setItemTags(wf, newIds, { comment: 'Moved to folder: ' + folder.name }); moved++; } catch (_) {}
          }
          render();
          if (moved) RewstDOM.showSuccess('Moved ' + moved + ' item' + (moved > 1 ? 's' : '') + ' to ' + folder.name, 1500);
        });
        sidebar.appendChild(item);
        // Render children indented
        if (folder.children.length > 0) {
          folder.children.forEach(child => renderSidebarFolder(child, depth + 1));
        }
      }
      folderTree.forEach(f => renderSidebarFolder(f, 0));
    }

    const newFolderBtn = document.createElement('button');
    newFolderBtn.style.cssText = 'margin:10px 10px 0;padding:6px;border:1px dashed ' + T.cardBorder + ';border-radius:5px;background:transparent;color:' + T.textMuted + ';font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:3px;font-family:inherit;';
    newFolderBtn.innerHTML = '<span class="material-icons" style="font-size:13px;">add</span>New Folder';
    newFolderBtn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    newFolderBtn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };
    newFolderBtn.onclick = () => showCreateFolderModal();
    sidebar.appendChild(newFolderBtn);

    split.appendChild(sidebar);

    // Main content
    const main = document.createElement('div');
    main.style.cssText = 'flex:1;overflow-y:auto;min-width:0;';
    main.setAttribute('data-items-main', '');
    main.className = 'rewst-items-scroll';

    // Sticky header area (toolbar + tag chips + batch bar)
    const stickyHeader = document.createElement('div');
    stickyHeader.style.cssText = 'position:sticky;top:0;z-index:10;background:' + T.pageBg + ';padding:16px 24px 0;';

    // Toolbar
    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;';
    toolbar.innerHTML = '<div style="position:relative;flex:1;max-width:300px;min-width:180px;"><span class="material-icons" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);color:' + T.textMuted + ';font-size:16px;">search</span><input id="wf-search" type="text" placeholder="Search..." value="' + searchTerm + '" style="width:100%;padding:7px 10px 7px 30px;border:1px solid ' + T.inputBorder + ';border-radius:6px;font-size:11px;outline:none;background:' + T.inputBg + ';color:' + T.textPrimary + ';font-family:inherit;transition:border-color 0.15s;"></div>';

    // Type filter: multi-select dropdown (empty = show all)
    const typeFilterWrap = document.createElement('div');
    typeFilterWrap.style.cssText = 'position:relative;';
    const typeBtn = document.createElement('button');
    const typeActiveCount = activeTypeFilters.size;
    typeBtn.style.cssText = 'display:flex;align-items:center;gap:5px;padding:6px 12px;border:1px solid ' + (typeActiveCount ? T.accent : T.inputBorder) + ';border-radius:6px;background:' + (typeActiveCount ? T.accentGlow : 'transparent') + ';color:' + (typeActiveCount ? T.accentLight : T.textSecondary) + ';font-size:11px;font-weight:500;cursor:pointer;font-family:inherit;';
    const typeLabel = typeActiveCount === 0 ? 'Filter by type' :
                      typeActiveCount === 1 ? (activeTypeFilters.has('workflow') ? 'Workflows' : 'Forms') :
                      typeActiveCount + ' types';
    typeBtn.innerHTML = '<span class="material-icons" style="font-size:14px;">category</span>' + typeLabel + '<span class="material-icons" style="font-size:14px;">expand_more</span>';
    typeBtn.onclick = (e) => {
      e.stopPropagation();
      closePickers();
      const rect = typeBtn.getBoundingClientRect();
      const dd = document.createElement('div');
      dd.className = 'tag-filter-dropdown'; // reuse closer so closePickers clears it
      dd.style.cssText = 'position:fixed;top:' + (rect.bottom + 4) + 'px;left:' + rect.left + 'px;z-index:9999;background:' + T.menuBg + ';border:1px solid ' + T.menuBorder + ';border-radius:8px;padding:4px;box-shadow:0 12px 40px rgba(0,0,0,0.5);min-width:200px;';
      [
        { key: 'workflow', label: 'Workflows', count: items.filter(i => i.type === 'workflow').length, color: TYPE_CONFIG.workflow.color, icon: TYPE_CONFIG.workflow.icon },
        { key: 'form',     label: 'Forms',     count: items.filter(i => i.type === 'form').length,     color: TYPE_CONFIG.form.color,     icon: TYPE_CONFIG.form.icon },
      ].forEach(opt => {
        const isActive = activeTypeFilters.has(opt.key);
        const row = document.createElement('button');
        row.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;padding:6px 10px;border:none;background:' + (isActive ? T.accentGlow : 'none') + ';color:' + (isActive ? T.accentLight : T.textSecondary) + ';cursor:pointer;border-radius:4px;font-size:11px;font-family:inherit;';
        row.innerHTML = '<span class="material-icons" style="font-size:14px;">' + (isActive ? 'check_box' : 'check_box_outline_blank') + '</span><span class="material-icons" style="font-size:13px;color:' + opt.color + ';">' + opt.icon + '</span>' + opt.label + '<span style="margin-left:auto;font-size:10px;color:' + T.textMuted + ';">' + opt.count + '</span>';
        row.onmouseenter = function() { if (!isActive) this.style.background = T.menuHover; };
        row.onmouseleave = function() { if (!isActive) this.style.background = isActive ? T.accentGlow : 'none'; };
        row.onclick = (ev) => {
          ev.stopPropagation();
          if (isActive) activeTypeFilters.delete(opt.key); else activeTypeFilters.add(opt.key);
          persistTypeFilters();
          dd.remove();
          render();
        };
        dd.appendChild(row);
      });
      document.body.appendChild(dd);
      setTimeout(() => { const close = (ev) => { if (!dd.contains(ev.target)) { dd.remove(); document.removeEventListener('click', close); } }; document.addEventListener('click', close); }, 0);
    };
    typeFilterWrap.appendChild(typeBtn);
    toolbar.appendChild(typeFilterWrap);

    // Tag filter dropdown button (always shows "Add tag filter")
    const uniqueTags = getUniqueRegularTags();
    if (uniqueTags.length > 0) {
      const tagFilterWrap = document.createElement('div');
      tagFilterWrap.style.cssText = 'position:relative;';
      const tagBtn = document.createElement('button');
      tagBtn.style.cssText = 'display:flex;align-items:center;gap:5px;padding:6px 12px;border:1px solid ' + T.inputBorder + ';border-radius:6px;background:transparent;color:' + T.textSecondary + ';font-size:11px;font-weight:500;cursor:pointer;font-family:inherit;';
      tagBtn.innerHTML = '<span class="material-icons" style="font-size:14px;">label</span>Filter by tag<span class="material-icons" style="font-size:14px;">expand_more</span>';
      tagBtn.onclick = (e) => {
        e.stopPropagation();
        closePickers();
        const rect = tagBtn.getBoundingClientRect();
        const dd = document.createElement('div');
        dd.className = 'tag-filter-dropdown';
        dd.style.cssText = 'position:fixed;top:' + (rect.bottom + 4) + 'px;left:' + rect.left + 'px;z-index:9999;background:' + T.menuBg + ';border:1px solid ' + T.menuBorder + ';border-radius:8px;padding:4px;box-shadow:0 12px 40px rgba(0,0,0,0.5);min-width:200px;max-height:280px;overflow-y:auto;';
        uniqueTags.slice(0, 30).forEach(t => {
          const isActive = activeTagFilters.has(t.id);
          const opt = document.createElement('button');
          const c = t.color || '#475569';
          opt.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;padding:6px 10px;border:none;background:' + (isActive ? T.accentGlow : 'none') + ';color:' + (isActive ? T.accentLight : T.textSecondary) + ';cursor:pointer;border-radius:4px;font-size:11px;font-family:inherit;';
          opt.innerHTML = '<span class="material-icons" style="font-size:14px;">' + (isActive ? 'check_box' : 'check_box_outline_blank') + '</span><span style="width:8px;height:8px;border-radius:50%;background:' + c + ';flex-shrink:0;"></span>' + t.name + '<span style="margin-left:auto;font-size:10px;color:' + T.textMuted + ';">' + t.count + '</span>';
          opt.onmouseenter = function() { if (!isActive) this.style.background = T.menuHover; };
          opt.onmouseleave = function() { if (!isActive) this.style.background = isActive ? T.accentGlow : 'none'; };
          opt.onclick = (ev) => { ev.stopPropagation(); if (isActive) activeTagFilters.delete(t.id); else activeTagFilters.add(t.id); dd.remove(); render(); };
          dd.appendChild(opt);
        });
        document.body.appendChild(dd);
        setTimeout(() => { const close = (ev) => { if (!dd.contains(ev.target)) { dd.remove(); document.removeEventListener('click', close); } }; document.addEventListener('click', close); }, 0);
      };
      tagFilterWrap.appendChild(tagBtn);
      toolbar.appendChild(tagFilterWrap);
    }

    // Sort
    const sortWrap = document.createElement('div');
    sortWrap.style.cssText = 'display:flex;align-items:center;gap:4px;margin-left:auto;';
    sortWrap.innerHTML = '<span style="font-size:10px;color:' + T.textMuted + ';">Sort:</span><select id="wf-sort" style="padding:5px 24px 5px 8px;border:1px solid ' + T.inputBorder + ';border-radius:5px;font-size:10px;background:' + T.inputBg + ';color:' + T.textSecondary + ';font-family:inherit;outline:none;cursor:pointer;appearance:none;background-image:url(\'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22 viewBox=%220 0 10 10%22%3E%3Cpath fill=%22%2394a3b8%22 d=%22M5 7L1 3h8z%22/%3E%3C/svg%3E\');background-repeat:no-repeat;background-position:right 6px center;"><option value="name"' + (sortBy === 'name' ? ' selected' : '') + '>Name</option><option value="updated"' + (sortBy === 'updated' ? ' selected' : '') + '>Updated</option><option value="timeSaved"' + (sortBy === 'timeSaved' ? ' selected' : '') + '>Time Saved</option></select><button id="wf-sort-dir" style="background:none;border:1px solid ' + T.inputBorder + ';border-radius:4px;padding:3px;cursor:pointer;color:' + T.textMuted + ';display:flex;align-items:center;"><span class="material-icons" style="font-size:14px;">' + (sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward') + '</span></button>';
    toolbar.appendChild(sortWrap);

    // View mode toggle (list / grid)
    const viewWrap = document.createElement('div');
    viewWrap.style.cssText = 'display:flex;background:' + T.inputBg + ';border:1px solid ' + T.inputBorder + ';border-radius:6px;padding:2px;gap:2px;';
    [
      { key: 'list', icon: 'view_list', label: 'List view' },
      { key: 'grid', icon: 'grid_view', label: 'Grid view' },
    ].forEach(v => {
      const isActive = viewMode === v.key;
      const btn = document.createElement('button');
      btn.title = v.label;
      btn.style.cssText = 'padding:4px 7px;border:none;border-radius:4px;cursor:pointer;transition:all 0.15s;background:' + (isActive ? T.accentGlow : 'transparent') + ';display:flex;align-items:center;';
      btn.innerHTML = '<span class="material-icons" style="font-size:15px;color:' + (isActive ? T.accentLight : T.textMuted) + ';">' + v.icon + '</span>';
      btn.onclick = () => {
        viewMode = v.key;
        try { localStorage.setItem(LS_VIEW_MODE, v.key); } catch (e) {}
        render();
      };
      viewWrap.appendChild(btn);
    });
    toolbar.appendChild(viewWrap);

    // Custom folder icon toggle switch (only shown when URLs are configured)
    if (FOLDER_ICON_URL) {
      const switchWrap = document.createElement('div');
      switchWrap.title = useCustomFolderIcons ? 'Custom folder icons on' : 'Custom folder icons off';
      switchWrap.style.cssText = 'display:flex;align-items:center;cursor:pointer;flex-shrink:0;';
      switchWrap.innerHTML =
        '<div style="position:relative;width:32px;height:18px;">' +
          '<div style="position:absolute;inset:0;border-radius:9px;background:' + (useCustomFolderIcons ? T.accent : T.inputBorder) + ';transition:background 0.2s;"></div>' +
          '<div style="position:absolute;top:2px;left:' + (useCustomFolderIcons ? '16px' : '2px') + ';width:14px;height:14px;border-radius:50%;background:white;transition:left 0.2s;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>' +
        '</div>';
      switchWrap.onclick = () => {
        useCustomFolderIcons = !useCustomFolderIcons;
        persistCustomIcons();
        render();
      };
      toolbar.appendChild(switchWrap);
    }

    stickyHeader.appendChild(toolbar);

    // Active tag filter chips (removable pills below toolbar)
    if (activeTagFilters.size > 0) {
      const chipRow = document.createElement('div');
      chipRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;';
      chipRow.innerHTML = '<span style="font-size:10px;color:' + T.textMuted + ';margin-right:2px;">Tags:</span>';
      activeTagFilters.forEach(tagId => {
        const tagObj = uniqueTags.find(t => t.id === tagId);
        if (!tagObj) return;
        const chip = document.createElement('span');
        const c = tagObj.color || '#475569';
        chip.style.cssText = 'display:inline-flex;align-items:center;gap:4px;padding:3px 8px 3px 10px;border-radius:12px;font-size:10px;font-weight:600;background:' + c + '22;color:' + c + ';cursor:default;';
        chip.innerHTML = '<span style="width:6px;height:6px;border-radius:50%;background:' + c + ';"></span>' + tagObj.name;
        const xBtn = document.createElement('button');
        xBtn.style.cssText = 'background:none;border:none;color:' + c + ';cursor:pointer;padding:0;margin-left:2px;font-size:12px;line-height:1;display:flex;align-items:center;opacity:0.7;';
        xBtn.innerHTML = '<span class="material-icons" style="font-size:13px;">close</span>';
        xBtn.onmouseenter = function() { this.style.opacity = '1'; };
        xBtn.onmouseleave = function() { this.style.opacity = '0.7'; };
        xBtn.onclick = () => { activeTagFilters.delete(tagId); render(); };
        chip.appendChild(xBtn);
        chipRow.appendChild(chip);
      });
      // Clear all button
      const clearAll = document.createElement('button');
      clearAll.style.cssText = 'background:none;border:none;color:' + T.textMuted + ';font-size:10px;cursor:pointer;font-family:inherit;padding:2px 4px;';
      clearAll.textContent = 'Clear all';
      clearAll.onmouseenter = function() { this.style.color = T.accentLight; };
      clearAll.onmouseleave = function() { this.style.color = T.textMuted; };
      clearAll.onclick = () => { activeTagFilters.clear(); render(); };
      chipRow.appendChild(clearAll);
      stickyHeader.appendChild(chipRow);
    }

    // Batch bar (sticky with toolbar)
    if (selectedIds.size > 0) {
      const batchBar = document.createElement('div');
      batchBar.id = 'batch-bar';
      batchBar.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 14px;background:' + T.accent + ';border-radius:7px;margin-bottom:8px;';
      batchBar.innerHTML = '<span style="font-size:11px;font-weight:600;color:white;">' + selectedIds.size + ' selected</span><button id="batch-move" style="display:flex;align-items:center;gap:4px;padding:4px 10px;background:rgba(255,255,255,0.2);color:white;border:none;border-radius:5px;font-size:10px;font-weight:600;cursor:pointer;font-family:inherit;"><span class="material-icons" style="font-size:13px;">drive_file_move</span>Move to Folder</button><button id="batch-clear" style="margin-left:auto;background:none;border:none;color:rgba(255,255,255,0.7);cursor:pointer;font-size:10px;font-family:inherit;">Clear</button>';
      stickyHeader.appendChild(batchBar);
    }

    // Bottom border on sticky header
    const stickyBorder = document.createElement('div');
    stickyBorder.style.cssText = 'height:1px;background:' + T.divider + ';margin-bottom:12px;';
    stickyHeader.appendChild(stickyBorder);

    main.appendChild(stickyHeader);

    // Scrollable content below sticky header
    const scrollContent = document.createElement('div');
    scrollContent.style.cssText = 'padding:0 24px 24px;';

    // Info line
    const filtered = filterWfs(items);
    const sorted = sortWfs(filtered);
    if (!loading) {
      const info = document.createElement('div');
      info.style.cssText = 'font-size:10px;color:' + T.textMuted + ';margin-bottom:8px;';
      const folderLabel = selectedFolder === 'all' ? '' : selectedFolder === 'uncategorized' ? ' in Uncategorized' : ' in ' + (folderTags.find(t => t.id === selectedFolder)?.name || 'Folder');
      const tagLabel = activeTagFilters.size > 0 ? ' with ' + activeTagFilters.size + ' tag filter' + (activeTagFilters.size > 1 ? 's' : '') : '';
      info.textContent = sorted.length + ' workflow' + (sorted.length !== 1 ? 's' : '') + folderLabel + tagLabel + (searchTerm ? ' matching "' + searchTerm + '"' : '');
      scrollContent.appendChild(info);
    }

    // Workflow list
    const listEl = document.createElement('div');
    const useGridLayout = viewMode === 'grid';
    listEl.style.cssText = useGridLayout
      ? 'display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px;'
      : 'display:flex;flex-direction:column;gap:2px;';

    if (loading) {
      for (let i = 0; i < 12; i++) {
        const skel = document.createElement('div');
        skel.style.cssText = 'padding:8px 10px;border-radius:5px;';
        skel.innerHTML = '<div class="animate-pulse" style="display:flex;align-items:center;gap:10px;"><div style="height:13px;width:' + (20 + Math.random() * 30) + '%;background:' + T.skeletonBg + ';border-radius:4px;"></div><div style="flex:1;"></div><div style="height:13px;width:35px;background:' + T.skeletonBg + ';border-radius:4px;"></div></div>';
        listEl.appendChild(skel);
      }
    } else if (sorted.length === 0) {
      listEl.innerHTML = '<div style="text-align:center;padding:40px;color:' + T.textMuted + ';"><span class="material-icons" style="font-size:36px;display:block;margin-bottom:6px;">search_off</span><div style="font-size:13px;font-weight:600;">No items found</div></div>';
    } else if (selectedFolder === 'all' && !useGridLayout) {
      // TREE VIEW: list mode only when selectedFolder === 'all'.
      // Folder structure stays visible; only the items inside each folder are filtered.
      // Folders with no matching items are hidden when any filter is active.
      let globalIdx = 0;
      const folderTreeNodes = buildFolderTree();

      // Combined filter: type + search text + tag filters
      const hasActiveFilter = activeTypeFilters.size > 0 || activeTagFilters.size > 0 || !!searchTerm;
      const passesAllFilters = (wf) => {
        if (activeTypeFilters.size > 0 && !activeTypeFilters.has(wf.type)) return false;
        if (activeTagFilters.size > 0 && !(wf.tags || []).some(t => activeTagFilters.has(t.id))) return false;
        if (searchTerm) {
          const s = searchTerm.toLowerCase();
          if (!(wf.name || '').toLowerCase().includes(s) &&
              !(wf.description || '').toLowerCase().includes(s) &&
              !(wf.tags || []).some(t => (t.name || '').toLowerCase().includes(s))) return false;
        }
        return true;
      };
      // Keep backward-compat alias used in older paths
      const passesTypeFilter = passesAllFilters;

      // Built during the render pass below so order is guaranteed to match visual order.
      // Pre-building via a separate traversal produced a different order (folder items before
      // children items), while the visual render renders children folders first then items,
      // causing shift+click indices to be offset.
      const treeOrderList = [];

      // Helper: make a folder row a drop target for workflows
      function makeFolderDropTarget(el, folder) {
        el.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; el.style.background = T.accentGlow; el.style.outline = '2px solid ' + T.accent; });
        el.addEventListener('dragleave', () => { el.style.background = ''; el.style.outline = 'none'; });
        el.addEventListener('drop', async (e) => {
          e.preventDefault(); el.style.background = ''; el.style.outline = 'none';
          const droppedFolderId = e.dataTransfer.getData('text/folder');
          if (droppedFolderId) {
            if (droppedFolderId === folder.id) return;
            const descendants = getDescendantFolderIds(droppedFolderId);
            if (descendants.has(folder.id)) { RewstDOM.showError("Can't nest a folder inside its own child"); return; }
            const newDesc = FOLDER_MARKER + ':/' + folder.id;
            const draggedFolderTag2 = folderTags.find(t => t.id === droppedFolderId);
            try {
              await rewst.updateTag(droppedFolderId, { name: draggedFolderTag2 ? draggedFolderTag2.name : droppedFolderId, description: newDesc });
              [tags, folderTags].forEach(arr => { const t = arr.find(t => t.id === droppedFolderId); if (t) t.description = newDesc; });
              if (tagMap.get(droppedFolderId)) tagMap.set(droppedFolderId, { ...tagMap.get(droppedFolderId), description: newDesc });
              RewstDOM.showSuccess('Moved into ' + folder.name, 1500);
            } catch (err) { RewstDOM.showError(err.message); }
            render(); return;
          }
          const raw = e.dataTransfer.getData('text/plain'); if (!raw) return;
          let dragIds; try { dragIds = JSON.parse(raw); if (!Array.isArray(dragIds)) dragIds = [dragIds]; } catch (_) { dragIds = [raw]; }
          const folderTagIds = new Set(folderTags.map(t => t.id));
          let moved = 0;
          for (const wfId of dragIds) {
            const wf = items.find(w => w.id === wfId); if (!wf) continue;
            if ((wf.tags || []).some(t => t.id === folder.id)) continue;
            const nonFolderTags = (wf.tags || []).filter(t => !folderTagIds.has(t.id));
            const newIds = nonFolderTags.map(t => t.id).concat(folder.id);
            wf.tags = [...nonFolderTags, { id: folder.id, name: folder.name, color: folder.color, description: folder.description }];
            try { await setItemTags(wf, newIds, { comment: 'Moved to folder: ' + folder.name }); moved++; } catch (_) {}
          }
          render();
          if (moved) RewstDOM.showSuccess('Moved ' + moved + ' item' + (moved > 1 ? 's' : '') + ' to ' + folder.name, 1500);
        });
      }

      // Returns true if this folder (or any descendant folder) has at least one item passing filters.
      function folderHasMatches(folder) {
        if (items.some(wf => passesAllFilters(wf) && (wf.tags || []).some(t => t.id === folder.id))) return true;
        return (folder.children || []).some(c => folderHasMatches(c));
      }

      // Recursive folder renderer
      function renderTreeFolder(folder, depth, parentEl) {
        // When a filter is active, skip entire branch if nothing matches anywhere inside it
        if (hasActiveFilter && !folderHasMatches(folder)) return;

        const folderWfs = sortWfs(items.filter(wf => passesAllFilters(wf) && (wf.tags || []).some(t => t.id === folder.id)));
        // Auto-expand when filtering if this folder has direct matches
        const isExpanded = expandedFolders.has(folder.id) || (hasActiveFilter && folderWfs.length > 0);
        const indent = depth * 20;
        const hasChildren = folder.children && folder.children.length > 0;

        const folderRow = document.createElement('div');
        folderRow.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 14px 8px ' + (14 + indent) + 'px;border-radius:6px;cursor:pointer;transition:all 0.15s;user-select:none;';
        folderRow.onmouseenter = function() { this.style.background = T.cardHover; };
        folderRow.onmouseleave = function() { this.style.background = ''; };

        makeFolderDropTarget(folderRow, folder);

        folderRow.draggable = true;
        folderRow.addEventListener('dragstart', (e) => {
          if (e.target.closest('button')) { e.preventDefault(); return; }
          e.dataTransfer.setData('text/folder', folder.id);
          e.dataTransfer.effectAllowed = 'move';
          folderRow.style.opacity = '0.6';
        });
        folderRow.addEventListener('dragend', () => { folderRow.style.opacity = '1'; });

        const arrow = document.createElement('span');
        arrow.className = 'material-icons';
        arrow.style.cssText = 'font-size:18px;color:' + T.textMuted + ';transition:transform 0.15s;transform:rotate(' + (isExpanded ? '90deg' : '0deg') + ');';
        arrow.textContent = 'chevron_right';

        const folderIconName = isExpanded ? 'folder_open' : 'folder';
        const folderIconColor = isExpanded ? T.accentLight : '#64748b';
        const folderIcon = document.createElement('span');
        folderIcon.style.cssText = 'display:flex;align-items:center;flex-shrink:0;';
        folderIcon.innerHTML = folderIconHTML(folderIconName, folderIconColor, 44, isExpanded);

        const folderName = document.createElement('span');
        folderName.style.cssText = 'font-size:14px;font-weight:600;color:' + T.textPrimary + ';flex:1;';
        folderName.textContent = folder.name;

        const folderCount = document.createElement('span');
        folderCount.style.cssText = 'font-size:13px;color:' + T.textMuted + ';background:' + T.cardBg + ';padding:1px 8px;border-radius:10px;';
        folderCount.textContent = folderWfs.length;

        folderRow.appendChild(arrow);
        folderRow.appendChild(folderIcon);
        folderRow.appendChild(folderName);
        folderRow.appendChild(folderCount);

        folderRow.onclick = () => {
          if (expandedFolders.has(folder.id)) expandedFolders.delete(folder.id);
          else expandedFolders.add(folder.id);
          render();
        };

        parentEl.appendChild(folderRow);

        if (isExpanded) {
          // Child folders first
          if (hasChildren) {
            folder.children.forEach(child => renderTreeFolder(child, depth + 1, parentEl));
          }
          // Then workflow rows indented
          const indentWrap = document.createElement('div');
          indentWrap.style.cssText = 'padding-left:' + (20 + indent) + 'px;';
          folderWfs.forEach(wf => {
            treeOrderList.push(wf);
            indentWrap.appendChild(makeRow(wf, treeOrderList.length - 1, treeOrderList));
            globalIdx++;
          });
          parentEl.appendChild(indentWrap);
        } else {
          globalIdx += folderWfs.length;
        }
      }

      folderTreeNodes.forEach(folder => renderTreeFolder(folder, 0, listEl));

      // Uncategorized workflows shown flat (no collapsible group)
      const uncatWfs = sortWfs(items.filter(wf => passesTypeFilter(wf) && getWorkflowFolders(wf).length === 0));
      uncatWfs.forEach(wf => {
        treeOrderList.push(wf);
        listEl.appendChild(makeRow(wf, treeOrderList.length - 1, treeOrderList));
        globalIdx++;
      });
    } else {
      // FLAT VIEW: When filtering by folder, tag, type, or search — show flat list or grid
      const makeItem = useGridLayout ? makeCard : makeRow;
      sorted.forEach((wf, idx) => listEl.appendChild(makeItem(wf, idx, sorted)));
    }

    scrollContent.appendChild(listEl);
    main.appendChild(scrollContent);
    split.appendChild(main);

    // Right-hand detail panel (always present — shows placeholder when nothing selected)
    split.appendChild(makeDetailPanel());

    wrap.appendChild(split);
    renderTarget.appendChild(wrap);
    // Restore scroll position on the new main area (no-op if no previous scroll)
    if (savedScrollTop) {
      const newMain = renderTarget.querySelector('[data-items-main]');
      if (newMain) newMain.scrollTop = savedScrollTop;
    }

    // Events — standalone nav bindings
    if (renderMode === 'standalone') {
      const navEl = wrap.querySelector('#btn-back');
      if (navEl) {
        navEl.onclick = () => navigateTo('main');
        navEl.onmouseenter = function() { this.style.color = T.textPrimary; };
        navEl.onmouseleave = function() { this.style.color = T.textMuted; };
      }
      const newFolderNav = wrap.querySelector('#btn-new-folder');
      if (newFolderNav) newFolderNav.onclick = () => showCreateFolderModal();
    }

    const searchInput = toolbar.querySelector('#wf-search');
    searchInput.onfocus = function() { this.style.borderColor = T.accent; };
    searchInput.onblur = function() { this.style.borderColor = T.inputBorder; };
    searchInput.oninput = function() { searchTerm = this.value; render(); };
    toolbar.querySelector('#wf-sort').onchange = function() { sortBy = this.value; render(); };
    toolbar.querySelector('#wf-sort-dir').onclick = () => { sortDir = sortDir === 'asc' ? 'desc' : 'asc'; render(); };

    if (selectedIds.size > 0) {
      const bMove = document.getElementById('batch-move');
      const bClear = document.getElementById('batch-clear');
      if (bMove) bMove.onclick = () => showBatchFolderPicker();
      if (bClear) bClear.onclick = () => { selectedIds.clear(); render(); };
    }
  }

  function makeSidebarItem(id, label, icon, count, depth) {
    const indent = (depth || 0) * 14;
    const item = document.createElement('div');
    const isActive = selectedFolder === id;
    const iconColor = isActive ? T.accentLight : T.textMuted;
    // Use custom folder image for folder-* icons, otherwise material icon
    const isOpenIcon = icon === 'folder_open';
    const iconHTML = icon.startsWith('folder') ? folderIconHTML(icon, iconColor, 36, isOpenIcon) : '<span class="material-icons" style="font-size:15px;color:' + iconColor + ';">' + icon + '</span>';
    item.style.cssText = 'display:flex;align-items:center;gap:7px;padding:6px 14px 6px ' + (14 + indent) + 'px;cursor:pointer;font-size:11px;font-weight:' + (isActive ? '600' : '500') + ';color:' + (isActive ? T.accentLight : T.textSecondary) + ';background:' + (isActive ? T.accentGlow : 'transparent') + ';border-left:3px solid ' + (isActive ? T.accent : 'transparent') + ';transition:all 0.1s;';
    item.innerHTML = iconHTML + '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + label + '</span><span style="font-size:9px;color:' + T.textMuted + ';background:' + (isActive ? 'rgba(0,148,144,0.2)' : T.cardBg) + ';padding:0px 6px;border-radius:8px;">' + count + '</span>';
    item.onclick = () => { selectedFolder = id; selectedIds.clear(); lastClickedIdx = -1; render(); };
    if (!isActive) {
      item.onmouseenter = function() { this.style.background = T.cardHover; };
      item.onmouseleave = function() { this.style.background = 'transparent'; };
    }
    return item;
  }

  // Grid card renderer — used in grid view mode
  function makeCard(wf, idx, sortedList) {
    const card = document.createElement('div');
    const isSelected = selectedIds.has(wf.id);
    const folders = getWorkflowFolders(wf);
    const regTags = getWorkflowRegularTags(wf);
    const typeCfg = TYPE_CONFIG[wf.type] || TYPE_CONFIG.workflow;
    const trigs = wf.type === 'workflow' ? getTriggerIcons(wf) : [];
    const fieldCount = wf.type === 'form' ? (wf.fields || []).filter(f => f.type !== 'TEXT').length : 0;

    card.style.cssText = 'background:' + T.cardBg + ';border:1px solid ' + (isSelected ? T.selectBorder : T.cardBorder) + ';border-radius:12px;padding:20px;cursor:pointer;transition:all 0.15s;position:relative;' + (isSelected ? 'box-shadow:0 0 0 2px ' + T.selectBorder + ';' : '');
    card.onmouseenter = function() { if (!isSelected) { this.style.background = T.cardHover; this.style.borderColor = '#2d3a56'; this.style.boxShadow = '0 4px 20px rgba(0,0,0,0.2)'; } };
    card.onmouseleave = function() { if (!isSelected) { this.style.background = T.cardBg; this.style.borderColor = T.cardBorder; this.style.boxShadow = 'none'; } };

    // Drag
    card.draggable = true;
    card.addEventListener('dragstart', (e) => {
      const dragIds = selectedIds.has(wf.id) ? Array.from(selectedIds) : [wf.id];
      e.dataTransfer.setData('text/plain', JSON.stringify(dragIds));
      e.dataTransfer.effectAllowed = 'move';
      card.style.opacity = '0.5';
    });
    card.addEventListener('dragend', () => { card.style.opacity = '1'; });

    // Top section: type badge + action buttons (on hover)
    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;';
    // Type pill
    const typePill = document.createElement('div');
    typePill.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:20px;background:' + typeCfg.color + '18;';
    typePill.innerHTML = '<span class="material-icons" style="font-size:13px;color:' + typeCfg.color + ';">' + typeCfg.icon + '</span><span style="font-size:11px;font-weight:600;color:' + typeCfg.color + ';">' + typeCfg.label + '</span>';
    topRow.appendChild(typePill);
    // Action buttons (always visible, subtle)
    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;gap:4px;opacity:0;transition:opacity 0.15s;';
    const moveBtn = document.createElement('button');
    moveBtn.style.cssText = 'background:' + T.inputBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;padding:4px 6px;cursor:pointer;display:flex;align-items:center;color:' + T.textMuted + ';transition:all 0.15s;';
    moveBtn.innerHTML = '<span class="material-icons" style="font-size:14px;">drive_file_move</span>';
    moveBtn.title = 'Move to folder';
    moveBtn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    moveBtn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };
    moveBtn.onclick = (e) => { e.stopPropagation(); showFolderPicker(wf, moveBtn); };
    acts.appendChild(moveBtn);
    const openBtn = document.createElement('button');
    openBtn.style.cssText = 'background:' + T.inputBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;padding:4px 6px;cursor:pointer;display:flex;align-items:center;color:' + T.textMuted + ';transition:all 0.15s;';
    openBtn.innerHTML = '<span class="material-icons" style="font-size:14px;">open_in_new</span>';
    openBtn.title = 'Open in Rewst';
    openBtn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    openBtn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };
    openBtn.onclick = (e) => { e.stopPropagation(); window.open(buildItemLink(wf), '_blank'); };
    acts.appendChild(openBtn);
    topRow.appendChild(acts);
    card.appendChild(topRow);
    card.addEventListener('mouseenter', () => { acts.style.opacity = '1'; });
    card.addEventListener('mouseleave', () => { acts.style.opacity = '0'; });

    // Name — big and prominent
    const nameEl = document.createElement('div');
    nameEl.style.cssText = 'font-size:15px;font-weight:700;color:' + T.textPrimary + ';margin-bottom:6px;line-height:1.3;word-break:break-word;';
    nameEl.textContent = wf.name || 'Untitled';
    card.appendChild(nameEl);

    // Description (if present)
    if (wf.description) {
      const desc = document.createElement('div');
      desc.style.cssText = 'font-size:12px;color:' + T.textSecondary + ';margin-bottom:10px;line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;';
      desc.textContent = wf.description;
      card.appendChild(desc);
    }

    // Folder + tag badges
    if (folders.length > 0 || regTags.length > 0) {
      const badges = document.createElement('div');
      badges.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-bottom:14px;';
      folders.slice(0, 2).forEach(ft => {
        const b = document.createElement('span');
        b.style.cssText = 'display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:10px;font-size:11px;font-weight:500;background:rgba(51,65,85,0.3);color:#94a3b8;';
        b.innerHTML = '<span class="material-icons" style="font-size:11px;">folder</span>' + ft.name;
        badges.appendChild(b);
      });
      regTags.slice(0, 3).forEach(t => {
        const b = document.createElement('span');
        const c = t.color || '#475569';
        b.style.cssText = 'padding:3px 8px;border-radius:10px;font-size:11px;font-weight:500;background:' + c + '18;color:' + c + ';';
        b.textContent = t.name;
        badges.appendChild(b);
      });
      const extras = (folders.length > 2 ? folders.length - 2 : 0) + (regTags.length > 3 ? regTags.length - 3 : 0);
      if (extras > 0) { const e = document.createElement('span'); e.style.cssText = 'font-size:11px;color:' + T.textMuted + ';align-self:center;'; e.textContent = '+' + extras; badges.appendChild(e); }
      card.appendChild(badges);
    }

    // Footer stats row
    const stats = document.createElement('div');
    stats.style.cssText = 'display:flex;align-items:center;gap:12px;padding-top:14px;border-top:1px solid ' + T.divider + ';';
    let statsHTML = '';
    if (wf.type === 'workflow') {
      if (trigs.length > 0) {
        statsHTML += '<div style="display:flex;align-items:center;gap:4px;">' + trigs.map(t => '<span class="material-icons" style="font-size:15px;color:' + t.color + ';" title="' + t.name + '">' + t.icon + '</span>').join('') + '</div>';
      }
      if (wf.humanSecondsSaved > 0) {
        statsHTML += '<div style="display:flex;align-items:center;gap:4px;color:' + T.liveGreen + ';font-size:12px;font-weight:600;"><span class="material-icons" style="font-size:14px;">savings</span>' + formatTime(wf.humanSecondsSaved) + '</div>';
      }
    } else {
      statsHTML += '<div style="display:flex;align-items:center;gap:4px;color:' + T.textMuted + ';font-size:12px;"><span class="material-icons" style="font-size:14px;">edit_note</span>' + fieldCount + ' field' + (fieldCount !== 1 ? 's' : '') + '</div>';
    }
    statsHTML += '<div style="margin-left:auto;display:flex;align-items:center;gap:4px;color:' + T.textMuted + ';font-size:11px;"><span class="material-icons" style="font-size:13px;">schedule</span>' + timeAgo(parseInt(wf.updatedAt)) + '</div>';
    stats.innerHTML = statsHTML;
    card.appendChild(stats);

    // Click to select (same semantics as rows)
    card.onclick = (e) => {
      if (e.target.closest('button')) return;
      if (e.shiftKey && lastClickedIdx >= 0) {
        const start = Math.min(lastClickedIdx, idx);
        const end = Math.max(lastClickedIdx, idx);
        for (let i = start; i <= end; i++) selectedIds.add(sortedList[i].id);
      } else if (e.metaKey || e.ctrlKey) {
        if (selectedIds.has(wf.id)) selectedIds.delete(wf.id); else selectedIds.add(wf.id);
      } else {
        selectedIds.clear();
        selectedIds.add(wf.id);
        selectedDetailId = wf.id;
      }
      lastClickedIdx = idx;
      render();
    };

    return card;
  }

  function makeRow(wf, idx, sortedList) {
    const row = document.createElement('div');
    const isSelected = selectedIds.has(wf.id);
    const folders = getWorkflowFolders(wf);
    const regTags = getWorkflowRegularTags(wf);
    const trigs = getTriggerIcons(wf);

    row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:6px;transition:background 0.1s;cursor:default;' +
      (isSelected ? 'background:' + T.selectBg + ';outline:1px solid ' + T.selectBorder + ';' : '');
    row.onmouseenter = function() { if (!isSelected) this.style.background = T.cardHover; };
    row.onmouseleave = function() { if (!isSelected) this.style.background = 'transparent'; };

    // Drag and drop: make workflow rows draggable
    row.draggable = true;
    row.addEventListener('dragstart', (e) => {
      const dragIds = selectedIds.has(wf.id) ? Array.from(selectedIds) : [wf.id];
      e.dataTransfer.setData('text/plain', JSON.stringify(dragIds));
      e.dataTransfer.effectAllowed = 'move';
      row.style.opacity = '0.5';
    });
    row.addEventListener('dragend', () => { row.style.opacity = '1'; });

    row.onclick = (e) => {
      if (e.target.closest('button')) return; // Don't select when clicking action buttons
      if (e.shiftKey && lastClickedIdx >= 0) {
        const start = Math.min(lastClickedIdx, idx);
        const end = Math.max(lastClickedIdx, idx);
        for (let i = start; i <= end; i++) selectedIds.add(sortedList[i].id);
      } else if (e.metaKey || e.ctrlKey) {
        if (selectedIds.has(wf.id)) selectedIds.delete(wf.id);
        else selectedIds.add(wf.id);
      } else {
        selectedIds.clear();
        selectedIds.add(wf.id);
        selectedDetailId = wf.id;
      }
      lastClickedIdx = idx;
      render();
    };

    // Type icon (workflow / form)
    const typeCfg = TYPE_CONFIG[wf.type] || TYPE_CONFIG.workflow;
    const typeIcon = document.createElement('span');
    typeIcon.className = 'material-icons';
    typeIcon.style.cssText = 'font-size:16px;color:' + typeCfg.color + ';flex-shrink:0;';
    typeIcon.textContent = typeCfg.icon;
    typeIcon.title = typeCfg.label;
    row.appendChild(typeIcon);

    // Name
    const name = document.createElement('div');
    name.style.cssText = 'font-size:14px;font-weight:500;color:' + T.textPrimary + ';min-width:200px;max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    name.textContent = wf.name || 'Untitled';
    row.appendChild(name);

    // Badges
    const badges = document.createElement('div');
    badges.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;align-items:center;flex:1;min-width:0;';
    folders.forEach(ft => {
      const b = document.createElement('span');
      b.style.cssText = 'display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:500;background:rgba(51,65,85,0.25);color:#94a3b8;';
      b.innerHTML = '<span class="material-icons" style="font-size:11px;">folder</span>' + ft.name;
      badges.appendChild(b);
    });
    regTags.slice(0, 2).forEach(t => {
      const b = document.createElement('span');
      const c = t.color || '#475569';
      b.style.cssText = 'padding:2px 8px;border-radius:10px;font-size:11px;font-weight:500;background:' + c + '18;color:' + c + ';';
      b.textContent = t.name;
      badges.appendChild(b);
    });
    if (regTags.length > 2) badges.innerHTML += '<span style="font-size:11px;color:' + T.textMuted + ';">+' + (regTags.length - 2) + '</span>';
    row.appendChild(badges);

    // Type-specific mid column: triggers for workflows, field count for forms
    const midDiv = document.createElement('div');
    midDiv.style.cssText = 'display:flex;gap:4px;min-width:40px;align-items:center;';
    if (wf.type === 'form') {
      const inputFieldCount = (wf.fields || []).filter(f => f.type !== 'TEXT').length;
      midDiv.innerHTML = '<span style="font-size:11px;color:' + T.textMuted + ';">' + inputFieldCount + ' field' + (inputFieldCount !== 1 ? 's' : '') + '</span>';
    } else {
      trigs.forEach(t => {
        const ic = document.createElement('span');
        ic.className = 'material-icons';
        ic.style.cssText = 'font-size:16px;color:' + t.color + ';';
        ic.textContent = t.icon;
        ic.title = t.name;
        midDiv.appendChild(ic);
      });
      if (trigs.length === 0) midDiv.innerHTML = '<span style="font-size:12px;color:' + T.textMuted + ';">-</span>';
    }
    row.appendChild(midDiv);

    // Time saved (workflows only) or spacer for forms
    const timeEl = document.createElement('div');
    timeEl.style.cssText = 'min-width:50px;text-align:right;font-size:12px;color:' + (wf.humanSecondsSaved > 0 ? T.liveGreen : T.textMuted) + ';';
    timeEl.textContent = wf.type === 'workflow' ? formatTime(wf.humanSecondsSaved) : '—';
    row.appendChild(timeEl);

    // Updated
    const updEl = document.createElement('div');
    updEl.style.cssText = 'min-width:50px;text-align:right;font-size:12px;color:' + T.textMuted + ';';
    updEl.textContent = timeAgo(parseInt(wf.updatedAt));
    row.appendChild(updEl);

    // Actions
    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;gap:4px;flex-shrink:0;';
    const moveBtn = document.createElement('button');
    moveBtn.style.cssText = 'background:none;border:1px solid ' + T.cardBorder + ';border-radius:5px;padding:4px 6px;cursor:pointer;display:flex;align-items:center;color:' + T.textMuted + ';transition:all 0.15s;';
    moveBtn.innerHTML = '<span class="material-icons" style="font-size:16px;">drive_file_move</span>';
    moveBtn.title = 'Move to folder';
    moveBtn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    moveBtn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };
    moveBtn.onclick = (e) => { e.stopPropagation(); showFolderPicker(wf, moveBtn); };
    acts.appendChild(moveBtn);

    const openBtn = document.createElement('button');
    openBtn.style.cssText = 'background:none;border:1px solid ' + T.cardBorder + ';border-radius:5px;padding:4px 6px;cursor:pointer;display:flex;align-items:center;color:' + T.textMuted + ';transition:all 0.15s;';
    openBtn.innerHTML = '<span class="material-icons" style="font-size:16px;">open_in_new</span>';
    openBtn.title = 'Open in Rewst';
    openBtn.onmouseenter = function() { this.style.borderColor = T.accent; this.style.color = T.accentLight; };
    openBtn.onmouseleave = function() { this.style.borderColor = T.cardBorder; this.style.color = T.textMuted; };
    openBtn.onclick = (e) => { e.stopPropagation(); window.open(buildItemLink(wf), '_blank'); };
    acts.appendChild(openBtn);
    row.appendChild(acts);

    return row;
  }

  // ============================================
  // DETAIL PANEL
  // ============================================

  function makeDetailPanel() {
    // Panel only appears when an item is selected — collapsed/hidden otherwise
    if (!selectedDetailId) {
      const collapsed = document.createElement('div');
      collapsed.style.cssText = 'width:0;min-width:0;max-width:0;overflow:hidden;flex-shrink:0;';
      return collapsed;
    }

    const panel = document.createElement('div');
    panel.style.cssText = 'width:' + detailPanelWidth + 'px;min-width:' + detailPanelWidth + 'px;max-width:' + detailPanelWidth + 'px;background:' + T.sidebarBg + ';border-left:1px solid ' + T.sidebarBorder + ';display:flex;flex-direction:column;overflow:hidden;position:relative;flex-shrink:0;';

    // Drag handle on the left edge — click-drag to resize the panel
    const dragHandle = document.createElement('div');
    dragHandle.style.cssText = 'position:absolute;top:0;left:0;width:6px;height:100%;cursor:col-resize;z-index:20;background:transparent;transition:background 0.15s;';
    dragHandle.onmouseenter = function() { this.style.background = T.accent; };
    dragHandle.onmouseleave = function() { if (!this.dataset.dragging) this.style.background = 'transparent'; };
    dragHandle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragHandle.dataset.dragging = '1';
      dragHandle.style.background = T.accent;
      // Use the split container's right edge as our anchor — new width = (split right) - mouseX
      const splitEl = panel.parentElement;
      const splitRect = splitEl.getBoundingClientRect();
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      const onMove = (ev) => {
        let w = splitRect.right - ev.clientX;
        if (w < DETAIL_MIN) w = DETAIL_MIN;
        if (w > DETAIL_MAX) w = DETAIL_MAX;
        detailPanelWidth = w;
        panel.style.width = w + 'px';
        panel.style.minWidth = w + 'px';
        panel.style.maxWidth = w + 'px';
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        delete dragHandle.dataset.dragging;
        dragHandle.style.background = 'transparent';
        try { localStorage.setItem(LS_DETAIL_WIDTH, String(Math.round(detailPanelWidth))); } catch (_) {}
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
    panel.appendChild(dragHandle);

    const wf = items.find(w => w.id === selectedDetailId);
    if (!wf) {
      selectedDetailId = null;
      panel.innerHTML = '<div style="padding:24px;color:' + T.textMuted + ';font-size:12px;">Item not found.</div>';
      return panel;
    }

    const typeCfg = TYPE_CONFIG[wf.type] || TYPE_CONFIG.workflow;
    const folders = getWorkflowFolders(wf);
    const regTags = getWorkflowRegularTags(wf);

    // Header
    const header = document.createElement('div');
    header.style.cssText = 'padding:14px 16px;border-bottom:1px solid ' + T.sidebarBorder + ';display:flex;align-items:flex-start;gap:10px;flex-shrink:0;';
    header.innerHTML =
      '<span class="material-icons" style="font-size:18px;color:' + typeCfg.color + ';flex-shrink:0;margin-top:1px;">' + typeCfg.icon + '</span>' +
      '<div style="flex:1;min-width:0;">' +
        '<div style="font-size:13px;font-weight:700;color:' + T.textPrimary + ';word-break:break-word;">' + (wf.name || 'Untitled') + '</div>' +
        '<div style="font-size:10px;color:' + typeCfg.color + ';font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-top:2px;">' + typeCfg.label + '</div>' +
      '</div>' +
      '<button data-close-detail style="background:none;border:none;color:' + T.textMuted + ';cursor:pointer;padding:0;display:flex;align-items:center;" title="Close"><span class="material-icons" style="font-size:18px;">close</span></button>';
    panel.appendChild(header);

    // Body (scrollable)
    const body = document.createElement('div');
    body.style.cssText = 'flex:1;overflow-y:auto;padding:14px 16px;';
    body.className = 'rewst-items-scroll';

    // Folder + tag chips
    if (folders.length || regTags.length) {
      const chips = document.createElement('div');
      chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:14px;';
      folders.forEach(f => {
        const c = document.createElement('span');
        c.style.cssText = 'display:inline-flex;align-items:center;gap:3px;padding:2px 8px;background:rgba(0,148,144,0.12);color:' + T.accentLight + ';border-radius:10px;font-size:10px;font-weight:600;';
        c.innerHTML = '<span class="material-icons" style="font-size:11px;">folder</span>' + (f.name || '');
        chips.appendChild(c);
      });
      regTags.forEach(t => {
        const c = document.createElement('span');
        c.style.cssText = 'display:inline-flex;align-items:center;padding:2px 8px;background:' + T.cardBg + ';color:' + T.textSecondary + ';border:1px solid ' + T.cardBorder + ';border-radius:10px;font-size:10px;font-weight:500;';
        c.textContent = t.name || '';
        chips.appendChild(c);
      });
      body.appendChild(chips);
    }

    if (wf.description) {
      const desc = document.createElement('div');
      desc.style.cssText = 'font-size:12px;color:' + T.textSecondary + ';margin-bottom:14px;line-height:1.4;';
      desc.textContent = wf.description;
      body.appendChild(desc);
    }

    if (wf.type === 'form') {
      // Live form preview using RewstDOM.createForm
      const formHost = document.createElement('div');
      formHost.style.cssText = 'padding:12px;background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:8px;';
      formHost.innerHTML = '<div style="text-align:center;padding:20px;color:' + T.textMuted + ';font-size:11px;"><div class="spinner" style="margin:0 auto 10px;"></div>Loading form preview...</div>';
      body.appendChild(formHost);

      // Load async — capture the id so late responses for an older selection don't overwrite a new one
      const loadId = wf.id;
      (async () => {
        try {
          const formEl = await RewstDOM.createForm(wf.id, { rewstApp: rewst });
          if (selectedDetailId !== loadId) return;
          formHost.innerHTML = '';
          formHost.appendChild(formEl);
        } catch (err) {
          if (selectedDetailId !== loadId) return;
          formHost.innerHTML =
            '<div style="text-align:center;padding:20px;color:' + T.dangerRed + ';font-size:11px;">' +
              '<span class="material-icons" style="font-size:22px;display:block;margin-bottom:6px;">error_outline</span>' +
              '<div style="font-weight:600;margin-bottom:4px;">Failed to load form</div>' +
              '<div style="color:' + T.textMuted + ';">' + (err && err.message ? err.message : 'Unknown error') + '</div>' +
            '</div>';
        }
      })();

      // Form meta
      const inputFieldCount = (wf.fields || []).filter(f => f.type !== 'TEXT').length;
      const triggerCount = (wf.triggers || []).length;
      const meta = document.createElement('div');
      meta.style.cssText = 'margin-top:14px;font-size:11px;color:' + T.textMuted + ';display:flex;flex-direction:column;gap:4px;';
      meta.innerHTML =
        '<div><span style="color:' + T.textSecondary + ';font-weight:600;">' + inputFieldCount + '</span> input field' + (inputFieldCount !== 1 ? 's' : '') + '</div>' +
        (triggerCount ? '<div><span style="color:' + T.textSecondary + ';font-weight:600;">' + triggerCount + '</span> trigger' + (triggerCount !== 1 ? 's' : '') + '</div>' : '') +
        (wf.updatedAt ? '<div>Updated ' + timeAgo(parseInt(wf.updatedAt)) + ' ago</div>' : '');
      body.appendChild(meta);
    } else {
      // Workflow details
      const stats = document.createElement('div');
      stats.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;';
      const statCell = (label, value, color) =>
        '<div style="padding:10px;background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:8px;">' +
          '<div style="font-size:10px;color:' + T.textMuted + ';text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">' + label + '</div>' +
          '<div style="font-size:14px;font-weight:700;color:' + (color || T.textPrimary) + ';">' + value + '</div>' +
        '</div>';
      const triggerCount = (wf.triggers || []).filter(t => t.enabled !== false).length;
      stats.innerHTML =
        statCell('Triggers', triggerCount, T.accentLight) +
        statCell('Time saved', formatTime(wf.humanSecondsSaved), '#34d399');
      body.appendChild(stats);

      // Trigger list
      const trigs = (wf.triggers || []).filter(t => t.enabled !== false);
      if (trigs.length) {
        const trigHeader = document.createElement('div');
        trigHeader.style.cssText = 'font-size:10px;font-weight:700;color:' + T.textMuted + ';text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;';
        trigHeader.textContent = 'Triggers';
        body.appendChild(trigHeader);

        const trigList = document.createElement('div');
        trigList.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:14px;';
        trigs.forEach(t => {
          const tt = (t.triggerType && t.triggerType.name) || 'Trigger';
          const lo = tt.toLowerCase();
          let icon = 'play_arrow', color = '#94a3b8';
          if (lo.includes('cron')) { icon = 'schedule'; color = '#a78bfa'; }
          else if (lo.includes('webhook')) { icon = 'webhook'; color = '#38bdf8'; }
          else if (lo.includes('form')) { icon = 'assignment'; color = '#fbbf24'; }
          else if (lo.includes('app platform')) { icon = 'devices'; color = '#34d399'; }
          const item = document.createElement('div');
          item.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 10px;background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;';
          item.innerHTML =
            '<span class="material-icons" style="font-size:15px;color:' + color + ';">' + icon + '</span>' +
            '<div style="flex:1;min-width:0;">' +
              '<div style="font-size:11px;font-weight:600;color:' + T.textPrimary + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + (t.name || '(unnamed)') + '</div>' +
              '<div style="font-size:9px;color:' + T.textMuted + ';">' + tt + '</div>' +
            '</div>';
          trigList.appendChild(item);
        });
        body.appendChild(trigList);
      }

      // Inputs / Outputs (from workflow I/O schema)
      const ioHost = document.createElement('div');
      ioHost.style.cssText = 'margin-bottom:14px;';
      ioHost.innerHTML = '<div style="font-size:11px;color:' + T.textMuted + ';padding:8px 0;">Loading inputs & outputs…</div>';
      body.appendChild(ioHost);

      const schemaLoadId = wf.id;
      const renderSchema = (schema) => {
        if (selectedDetailId !== schemaLoadId) return;
        ioHost.innerHTML = '';
        const input = schema && schema.input;
        const output = schema && schema.output;

        const makeBlock = (title, data) => {
          const block = document.createElement('div');
          block.style.cssText = 'margin-bottom:10px;';
          const hdr = document.createElement('div');
          hdr.style.cssText = 'font-size:10px;font-weight:700;color:' + T.textMuted + ';text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;';
          hdr.textContent = title;
          block.appendChild(hdr);

          if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
            const empty = document.createElement('div');
            empty.style.cssText = 'font-size:11px;color:' + T.textMuted + ';font-style:italic;padding:6px 10px;background:' + T.cardBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;';
            empty.textContent = 'None';
            block.appendChild(empty);
            return block;
          }

          const pre = document.createElement('pre');
          pre.style.cssText = 'margin:0;padding:8px 10px;background:#0f172a;border:1px solid ' + T.cardBorder + ';border-radius:6px;font-family:monospace;font-size:10px;line-height:1.5;white-space:pre-wrap;word-break:break-word;max-height:200px;overflow:auto;';
          try {
            const json = JSON.stringify(data, null, 2);
            if (RewstDOM && RewstDOM._syntaxHighlightJSON) pre.innerHTML = RewstDOM._syntaxHighlightJSON(json);
            else pre.textContent = json;
          } catch (_) {
            pre.textContent = String(data);
          }
          block.appendChild(pre);
          return block;
        };

        ioHost.appendChild(makeBlock('Inputs', input));
        ioHost.appendChild(makeBlock('Outputs', output));
      };

      if (schemaCache.has(wf.id)) {
        renderSchema(schemaCache.get(wf.id));
      } else {
        (async () => {
          try {
            const schema = await rewst.getWorkflowSchema(wf.id);
            schemaCache.set(wf.id, schema || null);
            renderSchema(schema);
          } catch (err) {
            if (selectedDetailId !== schemaLoadId) return;
            ioHost.innerHTML = '<div style="font-size:11px;color:' + T.textMuted + ';font-style:italic;padding:6px 0;">No schema available</div>';
          }
        })();
      }

      // Meta
      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:11px;color:' + T.textMuted + ';display:flex;flex-direction:column;gap:4px;padding-top:10px;border-top:1px solid ' + T.divider + ';';
      meta.innerHTML =
        (wf.updatedAt ? '<div>Updated ' + timeAgo(parseInt(wf.updatedAt)) + ' ago</div>' : '') +
        (wf.createdAt ? '<div>Created ' + timeAgo(parseInt(wf.createdAt)) + ' ago</div>' : '');
      body.appendChild(meta);
    }

    panel.appendChild(body);

    // Footer: Open in Rewst
    const footer = document.createElement('div');
    footer.style.cssText = 'padding:10px 14px;border-top:1px solid ' + T.sidebarBorder + ';flex-shrink:0;';
    const openBtn = document.createElement('a');
    openBtn.href = buildItemLink(wf);
    openBtn.target = '_blank';
    openBtn.rel = 'noopener';
    openBtn.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;background:' + T.accent + ';color:white;text-decoration:none;border-radius:6px;font-size:12px;font-weight:600;';
    openBtn.innerHTML = '<span class="material-icons" style="font-size:15px;">open_in_new</span>Open in Rewst';
    footer.appendChild(openBtn);
    panel.appendChild(footer);

    // Wire close button
    header.querySelector('[data-close-detail]').onclick = () => {
      selectedDetailId = null;
      render();
    };

    return panel;
  }

  // ============================================
  // PICKERS & MENUS
  // ============================================

  function closePickers() {
    document.querySelectorAll('.folder-picker-dropdown,.tag-filter-dropdown,.folder-ctx-menu').forEach(p => p.remove());
  }

  function showFolderPicker(wf, anchor) {
    closePickers();
    const rect = anchor.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className = 'folder-picker-dropdown';
    // Estimate picker height: ~35px per folder + 40px for "New Folder" + padding
    const estHeight = Math.min(250, folderTags.length * 35 + 50);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const flipUp = spaceBelow < estHeight && rect.top > estHeight;
    const topPos = flipUp ? (rect.top - estHeight - 4) : (rect.bottom + 4);
    picker.style.cssText = 'position:fixed;top:' + topPos + 'px;left:' + (rect.left - 120) + 'px;z-index:9999;background:' + T.menuBg + ';border:1px solid ' + T.menuBorder + ';border-radius:7px;padding:5px;box-shadow:0 12px 40px rgba(0,0,0,0.5);min-width:180px;max-height:250px;overflow-y:auto;';
    const currentFolderIds = new Set(getWorkflowFolders(wf).map(t => t.id));
    [...folderTags].sort((a, b) => (a.name || '').localeCompare(b.name || '')).forEach(ft => {
      const isIn = currentFolderIds.has(ft.id);
      const opt = document.createElement('button');
      opt.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border:none;background:' + (isIn ? T.accentGlow : 'none') + ';color:' + (isIn ? T.accentLight : T.textSecondary) + ';cursor:pointer;border-radius:4px;font-size:11px;font-weight:500;font-family:inherit;transition:background 0.1s;';
      opt.innerHTML = '<span class="material-icons" style="font-size:14px;">' + (isIn ? 'check_box' : 'check_box_outline_blank') + '</span><span class="material-icons" style="font-size:13px;color:' + T.textMuted + ';">folder</span>' + ft.name;
      opt.onmouseenter = function() { if (!isIn) this.style.background = T.menuHover; };
      opt.onmouseleave = function() { if (!isIn) this.style.background = 'none'; };
      opt.onclick = async (e) => { e.stopPropagation(); await toggleFolderAssignment(wf, ft); picker.remove(); };
      picker.appendChild(opt);
    });
    // New folder
    picker.appendChild(Object.assign(document.createElement('div'), { style: 'height:1px;background:' + T.divider + ';margin:3px 0;' }));
    const newOpt = document.createElement('button');
    newOpt.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border:none;background:none;color:' + T.accentLight + ';cursor:pointer;border-radius:4px;font-size:11px;font-family:inherit;';
    newOpt.innerHTML = '<span class="material-icons" style="font-size:14px;">create_new_folder</span>New Folder...';
    newOpt.onclick = (e) => { e.stopPropagation(); picker.remove(); showCreateFolderModal(); };
    picker.appendChild(newOpt);

    document.body.appendChild(picker);
    setTimeout(() => { const close = (e) => { if (!picker.contains(e.target)) { picker.remove(); document.removeEventListener('click', close); } }; document.addEventListener('click', close); }, 0);
  }

  function showBatchFolderPicker() {
    closePickers();
    const bar = document.getElementById('batch-bar');
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className = 'folder-picker-dropdown';
    picker.style.cssText = 'position:fixed;top:' + (rect.bottom + 4) + 'px;left:' + rect.left + 'px;z-index:9999;background:' + T.menuBg + ';border:1px solid ' + T.menuBorder + ';border-radius:7px;padding:5px;box-shadow:0 12px 40px rgba(0,0,0,0.5);min-width:200px;';
    [...folderTags].sort((a, b) => (a.name || '').localeCompare(b.name || '')).forEach(ft => {
      const opt = document.createElement('button');
      opt.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border:none;background:none;color:' + T.textSecondary + ';cursor:pointer;border-radius:4px;font-size:11px;font-family:inherit;transition:background 0.1s;';
      opt.innerHTML = '<span class="material-icons" style="font-size:13px;color:' + T.textMuted + ';">folder</span>' + ft.name;
      opt.onmouseenter = function() { this.style.background = T.menuHover; };
      opt.onmouseleave = function() { this.style.background = 'none'; };
      opt.onclick = async () => { picker.remove(); await batchMoveToFolder(ft); };
      picker.appendChild(opt);
    });
    picker.appendChild(Object.assign(document.createElement('div'), { style: 'height:1px;background:' + T.divider + ';margin:3px 0;' }));
    const newOpt = document.createElement('button');
    newOpt.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border:none;background:none;color:' + T.accentLight + ';cursor:pointer;border-radius:4px;font-size:11px;font-family:inherit;';
    newOpt.innerHTML = '<span class="material-icons" style="font-size:14px;">create_new_folder</span>New Folder...';
    newOpt.onclick = () => { picker.remove(); showCreateFolderModal(true); };
    picker.appendChild(newOpt);
    document.body.appendChild(picker);
    setTimeout(() => { const close = (e) => { if (!picker.contains(e.target)) { picker.remove(); document.removeEventListener('click', close); } }; document.addEventListener('click', close); }, 0);
  }

  function showFolderCtx(tag, x, y) {
    closePickers();
    const menu = document.createElement('div');
    menu.className = 'folder-ctx-menu';
    menu.style.cssText = 'position:fixed;top:' + y + 'px;left:' + x + 'px;z-index:9999;background:' + T.menuBg + ';border:1px solid ' + T.menuBorder + ';border-radius:7px;padding:4px;box-shadow:0 12px 40px rgba(0,0,0,0.5);min-width:130px;';
    [{ icon: 'create_new_folder', label: 'New Subfolder', action: () => showCreateFolderModal(false, tag.id) }, { icon: 'edit', label: 'Rename', action: () => showRenameFolderModal(tag) }, { divider: true }, { icon: 'delete', label: 'Delete', color: T.dangerRed, action: () => deleteFolder(tag) }].forEach(a => {
      if (a.divider) { menu.appendChild(Object.assign(document.createElement('div'), { style: 'height:1px;background:' + T.divider + ';margin:2px 0;' })); return; }
      const item = document.createElement('button');
      item.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border:none;background:none;font-size:10px;color:' + (a.color || T.textSecondary) + ';cursor:pointer;border-radius:4px;font-family:inherit;transition:background 0.1s;';
      item.innerHTML = '<span class="material-icons" style="font-size:14px;">' + a.icon + '</span>' + a.label;
      item.onmouseenter = function() { this.style.background = T.menuHover; };
      item.onmouseleave = function() { this.style.background = 'none'; };
      item.onclick = () => { menu.remove(); a.action(); };
      menu.appendChild(item);
    });
    document.body.appendChild(menu);
    setTimeout(() => { const close = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', close); } }; document.addEventListener('click', close); }, 0);
  }

  // ============================================
  // OPERATIONS
  // ============================================

  async function toggleFolderAssignment(wf, folderTag) {
    const ids = (wf.tags || []).map(t => t.id);
    const isIn = ids.includes(folderTag.id);
    const newIds = isIn ? ids.filter(id => id !== folderTag.id) : [...ids, folderTag.id];
    if (isIn) wf.tags = (wf.tags || []).filter(t => t.id !== folderTag.id);
    else wf.tags = [...(wf.tags || []), { id: folderTag.id, name: folderTag.name, color: folderTag.color, description: folderTag.description }];
    render();
    try { await setItemTags(wf, newIds, { comment: (isIn ? 'Removed from' : 'Added to') + ' folder: ' + folderTag.name }); RewstDOM.showSuccess(isIn ? 'Removed' : 'Added to ' + folderTag.name, 1500); }
    catch (e) { RewstDOM.showError(e.message); await loadData(); render(); }
  }

  async function batchMoveToFolder(folderTag) {
    let moved = 0;
    const folderTagIds = new Set(folderTags.map(t => t.id));
    for (const wfId of selectedIds) {
      const wf = items.find(w => w.id === wfId);
      if (!wf) continue;
      if ((wf.tags || []).some(t => t.id === folderTag.id)) continue; // Already in target
      // MOVE semantics: remove all existing folder tags, add only target
      const nonFolderTags = (wf.tags || []).filter(t => !folderTagIds.has(t.id));
      const newIds = nonFolderTags.map(t => t.id).concat(folderTag.id);
      wf.tags = [...nonFolderTags, { id: folderTag.id, name: folderTag.name, color: folderTag.color, description: folderTag.description }];
      try { await setItemTags(wf, newIds, { comment: 'Batch move: ' + folderTag.name }); moved++; } catch (e) { /* continue */ }
    }
    selectedIds.clear();
    RewstDOM.showSuccess('Moved ' + moved + ' to ' + folderTag.name, 2000);
    render();
  }

  async function deleteFolder(tag) {
    const count = items.filter(wf => (wf.tags || []).some(t => t.id === tag.id)).length;
    if (!confirm('Delete "' + tag.name + '"?' + (count ? ' ' + count + ' items will be untagged.' : ''))) return;
    try {
      if (count > 0) {
        for (const wf of items.filter(w => (w.tags || []).some(t => t.id === tag.id))) {
          const newIds = (wf.tags || []).filter(t => t.id !== tag.id).map(t => t.id);
          await setItemTags(wf, newIds, { comment: 'Folder deleted: ' + tag.name });
          wf.tags = (wf.tags || []).filter(t => t.id !== tag.id);
        }
      }
      await rewst.deleteTag(tag.id);
      tags = tags.filter(t => t.id !== tag.id); tagMap.delete(tag.id); folderTags = folderTags.filter(t => t.id !== tag.id);
      if (selectedFolder === tag.id) selectedFolder = 'all';
      RewstDOM.showSuccess('Deleted', 2000); render();
    } catch (e) { RewstDOM.showError(e.message); }
  }

  // ============================================
  // MODALS
  // ============================================

  function showCreateFolderModal(autoMoveSelected, parentFolderId) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:' + T.modalOverlay + ';z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);';
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    const modal = document.createElement('div');
    modal.style.cssText = 'background:' + T.modalBg + ';border:1px solid ' + T.modalBorder + ';border-radius:10px;width:360px;max-width:90vw;padding:20px;box-shadow:0 25px 60px rgba(0,0,0,0.5);';
    const parentName = parentFolderId ? (folderTags.find(t => t.id === parentFolderId)?.name || 'folder') : null;
    const modalTitle = parentFolderId ? 'New Subfolder in ' + parentName : 'New Folder';
    modal.innerHTML = '<div style="font-size:14px;font-weight:700;color:' + T.textPrimary + ';margin-bottom:12px;">' + modalTitle + '</div><input id="cf-name" placeholder="Folder name" style="width:100%;padding:8px 10px;border:1px solid ' + T.inputBorder + ';border-radius:6px;font-size:12px;outline:none;background:' + T.inputBg + ';color:' + T.textPrimary + ';font-family:inherit;box-sizing:border-box;margin-bottom:12px;"><div style="display:flex;gap:8px;justify-content:flex-end;"><button id="cf-cancel" style="padding:6px 14px;background:' + T.inputBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;font-size:11px;cursor:pointer;color:' + T.textSecondary + ';font-family:inherit;">Cancel</button><button id="cf-ok" style="padding:6px 14px;background:' + T.accent + ';color:white;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;">Create</button></div>';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    const inp = modal.querySelector('#cf-name');
    setTimeout(() => inp.focus(), 100);
    inp.onfocus = function() { this.style.borderColor = T.accent; };
    inp.onblur = function() { this.style.borderColor = T.inputBorder; };
    modal.querySelector('#cf-cancel').onclick = () => overlay.remove();
    modal.querySelector('#cf-ok').onclick = async () => {
      const name = inp.value.trim();
      if (!name) { inp.style.borderColor = T.dangerRed; return; }
      if (folderTags.some(t => (t.name || '').toLowerCase() === name.toLowerCase())) { RewstDOM.showWarning('Already exists'); return; }
      const btn = modal.querySelector('#cf-ok');
      btn.disabled = true; btn.textContent = 'Creating...';
      try {
        const folderDesc = parentFolderId ? FOLDER_MARKER + ':/' + parentFolderId : FOLDER_MARKER;
        const tag = await rewst.createTag(name, { color: FOLDER_COLOR, description: folderDesc });
        if (tag) { tags.push(tag); tagMap.set(tag.id, tag); folderTags.push(tag); }
        overlay.remove();
        if (selectedIds.size > 0 && tag) {
          await batchMoveToFolder(tag);
        } else {
          RewstDOM.showSuccess('Created', 2000); render();
        }
      } catch (e) { RewstDOM.showError(e.message); btn.disabled = false; btn.textContent = 'Create'; }
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') modal.querySelector('#cf-ok').click(); };
  }

  function showRenameFolderModal(tag) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:' + T.modalOverlay + ';z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);';
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    const modal = document.createElement('div');
    modal.style.cssText = 'background:' + T.modalBg + ';border:1px solid ' + T.modalBorder + ';border-radius:10px;width:360px;max-width:90vw;padding:20px;box-shadow:0 25px 60px rgba(0,0,0,0.5);';
    modal.innerHTML = '<div style="font-size:14px;font-weight:700;color:' + T.textPrimary + ';margin-bottom:12px;">Rename Folder</div><input id="rf-name" value="' + tag.name + '" style="width:100%;padding:8px 10px;border:1px solid ' + T.inputBorder + ';border-radius:6px;font-size:12px;outline:none;background:' + T.inputBg + ';color:' + T.textPrimary + ';font-family:inherit;box-sizing:border-box;margin-bottom:12px;"><div style="display:flex;gap:8px;justify-content:flex-end;"><button id="rf-cancel" style="padding:6px 14px;background:' + T.inputBg + ';border:1px solid ' + T.cardBorder + ';border-radius:6px;font-size:11px;cursor:pointer;color:' + T.textSecondary + ';font-family:inherit;">Cancel</button><button id="rf-ok" style="padding:6px 14px;background:' + T.accent + ';color:white;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;">Rename</button></div>';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    const inp = modal.querySelector('#rf-name');
    setTimeout(() => { inp.focus(); inp.select(); }, 100);
    modal.querySelector('#rf-cancel').onclick = () => overlay.remove();
    modal.querySelector('#rf-ok').onclick = async () => {
      const newName = inp.value.trim();
      if (!newName || newName === tag.name) { overlay.remove(); return; }
      const btn = modal.querySelector('#rf-ok');
      btn.disabled = true; btn.textContent = 'Renaming...';
      try {
        await rewst.updateTag(tag.id, { name: newName });
        tag.name = newName;
        // Update name in all data sources so render() picks it up
        const ftEntry = folderTags.find(t => t.id === tag.id);
        if (ftEntry) ftEntry.name = newName;
        const tmEntry = tagMap.get(tag.id);
        if (tmEntry) tmEntry.name = newName;
        const tagsEntry = tags.find(t => t.id === tag.id);
        if (tagsEntry) tagsEntry.name = newName;
        items.forEach(wf => { const t = (wf.tags || []).find(t => t.id === tag.id); if (t) t.name = newName; });
        RewstDOM.showSuccess('Renamed', 2000); overlay.remove(); render();
      } catch (e) { RewstDOM.showError(e.message); btn.disabled = false; btn.textContent = 'Rename'; }
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') modal.querySelector('#rf-ok').click(); };
  }

  // ============================================
  // DATA
  // ============================================

  async function loadData() {
    loading = true;
    try {
      const [wfResult, formResult, tagResult] = await Promise.all([
        rewst.getAllWorkflows(),
        rewst.getAllForms(),
        rewst.getTags({ limit: 500 })
      ]);
      const wfs = (wfResult || []).map(w => ({ ...w, type: 'workflow' }));
      const fms = (formResult || []).map(f => ({ ...f, type: 'form' }));
      items = [...wfs, ...fms];
      tags = tagResult || [];
      tagMap = new Map();
      tags.forEach(t => tagMap.set(t.id, t));
      folderTags = tags.filter(t => isFolderTag(t));
    } catch (err) {
      console.error('Failed to load:', err);
      if (err.isSessionExpired) { RewstDOM.showSessionExpired(err.loginUrl); return; }
      RewstDOM.showError('Failed to load: ' + err.message);
      items = []; tags = []; folderTags = [];
    }
    loading = false;
  }

  // Register standalone page
  registerPage('workflows', async function(container) {
    renderTarget = container;
    renderMode = 'standalone';
    render();
    await loadData();
    render();
  });

  // Expose for embedding in Command Center tabs
  window.__workflowManager = {
    renderInto(targetEl) {
      renderTarget = targetEl;
      renderMode = 'embedded';
      render();
    },
    loadData: loadData,
    getCount() { return items.length; },
    getWorkflowCount() { return items.filter(i => i.type === 'workflow').length; },
    getFormCount() { return items.filter(i => i.type === 'form').length; },
    isLoaded() { return !loading; },
  };

})();
