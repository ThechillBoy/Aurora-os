/* ==================== STORAGE ==================== */
const Storage = {
    PREFIX: 'aurora.',
    get(key, defaultVal = null) {
        try {
            const val = localStorage.getItem(this.PREFIX + key);
            return val ? JSON.parse(val) : defaultVal;
        } catch { return defaultVal; }
    },
    set(key, value) {
        localStorage.setItem(this.PREFIX + key, JSON.stringify(value));
    },
    remove(key) {
        localStorage.removeItem(this.PREFIX + key);
    },
    init() {
        if (!this.get('initialized')) {
            this.set('settings', {
                theme: 'dark',
                accent: '#6c5ce7',
                wallpaper: 'aurora',
                iconSize: 'medium',
                animations: true
            });
            this.set('filesystem', this.defaultFilesystem());
            this.set('notes', []);
            this.set('recentApps', []);
            this.set('pinnedApps', ['explorer', 'notes', 'calculator', 'terminal']);
            this.set('initialized', true);
        }
    },
    defaultFilesystem() {
        return {
            folders: [
                { id: 'f1', name: 'Desktop', parent: null },
                { id: 'f2', name: 'Documents', parent: null },
                { id: 'f3', name: 'Downloads', parent: null },
                { id: 'f4', name: 'Pictures', parent: null },
                { id: 'f5', name: 'Music', parent: null },
                { id: 'f6', name: 'Videos', parent: null },
                { id: 'f7', name: 'Projects', parent: 'f1' }
            ],
            files: [
                { id: 'file1', name: 'welcome.md', parent: 'f1', content: 'Welcome to AuroraOS!\nThis is a simulated file system.' },
                { id: 'file2', name: 'readme.txt', parent: 'f2', content: 'This is the Documents folder.' },
                { id: 'file3', name: 'notes.txt', parent: 'f2', content: 'Some notes here...' },
                { id: 'file4', name: 'ideas.txt', parent: 'f7', content: 'Project ideas:\n- Build something cool' },
                { id: 'file5', name: 'todo.txt', parent: 'f2', content: 'TODO:\n- Learn JavaScript\n- Build an OS' }
            ]
        };
    }
};

/* ==================== NOTIFICATIONS ==================== */
const Notifications = {
    show(message, icon = '🔔', duration = 3000) {
        const container = document.getElementById('notifications-container');
        const template = document.getElementById('notification-template');
        const notif = template.content.cloneNode(true);
        const notifDiv = notif.querySelector('.notification');
        notifDiv.querySelector('.notif-icon').textContent = icon;
        notifDiv.querySelector('.notif-message').textContent = message;
        notifDiv.querySelector('.notif-close').addEventListener('click', () => this.close(notifDiv));
        container.appendChild(notifDiv);
        setTimeout(() => this.close(notifDiv), duration);
    },
    close(notifDiv) {
        if (!notifDiv.parentNode) return;
        notifDiv.classList.add('closing');
        notifDiv.addEventListener('animationend', () => notifDiv.remove(), { once: true });
    }
};

/* ==================== WINDOW MANAGER ==================== */
const WindowManager = {
    windows: [],
    zCounter: 100,
    container: document.getElementById('windows-container'),
    createWindow(appId, options = {}) {
        const app = AuroraOS.AppRegistry.find(a => a.id === appId);
        if (!app) return null;
        const template = document.getElementById('window-template');
        const winEl = template.content.cloneNode(true).querySelector('.window');
        const id = 'win-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5);
        winEl.dataset.windowId = id;
        winEl.dataset.appId = appId;
        winEl.querySelector('.window-title').textContent = options.title || app.name;
        
        const width = options.width || app.defaultWidth || 500;
        const height = options.height || app.defaultHeight || 350;
        const left = options.left || Math.max(10, (window.innerWidth - width) / 2 + (Math.random() * 60 - 30));
        const top = options.top || Math.max(10, (window.innerHeight - height) / 2 + (Math.random() * 60 - 30));
        winEl.style.width = width + 'px';
        winEl.style.height = height + 'px';
        winEl.style.left = left + 'px';
        winEl.style.top = top + 'px';
        
        this.container.appendChild(winEl);
        
        const winState = {
            id, appId, element: winEl,
            contentElement: winEl.querySelector('.window-content'),
            title: options.title || app.name,
            state: 'normal', width, height, left, top,
            zIndex: ++this.zCounter, cleanup: null
        };
        this.windows.push(winState);
        this.focusWindow(id);
        
        winEl.querySelector('.win-close').addEventListener('click', (e) => {
            e.stopPropagation();
            this.closeWindow(id);
        });
        winEl.querySelector('.win-min').addEventListener('click', (e) => {
            e.stopPropagation();
            this.minimizeWindow(id);
        });
        winEl.querySelector('.win-max').addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleMaximize(id);
        });
        
        this.makeDraggable(winState);
        
        winEl.addEventListener('mousedown', () => this.focusWindow(id));
        winEl.querySelector('.window-titlebar').addEventListener('dblclick', () => this.toggleMaximize(id));
        
        const ctx = {
            windowId: id,
            contentElement: winState.contentElement,
            closeWindow: () => this.closeWindow(id),
            notify: (msg, icon) => Notifications.show(msg, icon),
            storage: Storage
        };
        winState.cleanup = app.launch(ctx);
        
        AuroraOS.Taskbar.updateRunning();
        return winState;
    },
    closeWindow(id) {
        const idx = this.windows.findIndex(w => w.id === id);
        if (idx === -1) return;
        const win = this.windows[idx];
        if (win.cleanup) {
            try { win.cleanup(); } catch(e) {}
        }
        win.element.style.transition = 'opacity 0.2s, transform 0.2s';
        win.element.style.opacity = '0';
        win.element.style.transform = 'scale(0.95)';
        setTimeout(() => {
            win.element.remove();
        }, 200);
        this.windows.splice(idx, 1);
        AuroraOS.Taskbar.updateRunning();
    },
    minimizeWindow(id) {
        const win = this.windows.find(w => w.id === id);
        if (!win) return;
        win.state = 'minimized';
        win.element.classList.add('minimized');
        AuroraOS.Taskbar.updateRunning();
    },
    toggleMaximize(id) {
        const win = this.windows.find(w => w.id === id);
        if (!win) return;
        if (win.state === 'maximized') {
            win.state = 'normal';
            win.element.classList.remove('maximized');
            win.element.style.width = win.width + 'px';
            win.element.style.height = win.height + 'px';
            win.element.style.left = win.left + 'px';
            win.element.style.top = win.top + 'px';
        } else {
            win.state = 'maximized';
            win.element.classList.add('maximized');
        }
        this.focusWindow(id);
    },
    focusWindow(id) {
        const win = this.windows.find(w => w.id === id);
        if (!win) return;
        if (win.state === 'minimized') {
            win.state = 'normal';
            win.element.classList.remove('minimized');
            win.element.style.width = win.width + 'px';
            win.element.style.height = win.height + 'px';
            win.element.style.left = win.left + 'px';
            win.element.style.top = win.top + 'px';
        }
        this.windows.forEach(w => w.element.classList.remove('focused'));
        win.element.classList.add('focused');
        win.zIndex = ++this.zCounter;
        win.element.style.zIndex = win.zIndex;
        AuroraOS.Taskbar.updateRunning();
    },
    getActiveWindow() {
        return this.windows.find(w => w.element.classList.contains('focused')) || null;
    },
    makeDraggable(winState) {
        const titlebar = winState.element.querySelector('.window-titlebar');
        let drag = false, startX, startY, origLeft, origTop;
        titlebar.addEventListener('mousedown', (e) => {
            if (e.target.closest('.window-controls')) return;
            if (winState.state === 'maximized') return;
            drag = true;
            startX = e.clientX; startY = e.clientY;
            origLeft = winState.element.offsetLeft;
            origTop = winState.element.offsetTop;
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            e.preventDefault();
        });
        const onMouseMove = (e) => {
            if (!drag) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            winState.element.style.left = (origLeft + dx) + 'px';
            winState.element.style.top = (origTop + dy) + 'px';
            winState.left = origLeft + dx;
            winState.top = origTop + dy;
        };
        const onMouseUp = () => {
            drag = false;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };
        titlebar.addEventListener('touchstart', (e) => {
            if (e.target.closest('.window-controls')) return;
            if (winState.state === 'maximized') return;
            const touch = e.touches[0];
            drag = true;
            startX = touch.clientX; startY = touch.clientY;
            origLeft = winState.element.offsetLeft;
            origTop = winState.element.offsetTop;
            document.addEventListener('touchmove', onTouchMove, { passive: false });
            document.addEventListener('touchend', onTouchEnd);
            e.preventDefault();
        });
        const onTouchMove = (e) => {
            if (!drag) return;
            const touch = e.touches[0];
            const dx = touch.clientX - startX;
            const dy = touch.clientY - startY;
            winState.element.style.left = (origLeft + dx) + 'px';
            winState.element.style.top = (origTop + dy) + 'px';
            winState.left = origLeft + dx;
            winState.top = origTop + dy;
            e.preventDefault();
        };
        const onTouchEnd = () => {
            drag = false;
            document.removeEventListener('touchmove', onTouchMove);
            document.removeEventListener('touchend', onTouchEnd);
        };
    }
};

/* ==================== DESKTOP ==================== */
const Desktop = {
    init() {
        this.createIcons();
        this.setupContextMenu();
        this.setupParticles();
        this.applySettings();
        document.addEventListener('click', (e) => {
            const menu = document.getElementById('context-menu');
            if (!menu.contains(e.target)) menu.hidden = true;
        });
    },
    createIcons() {
        const container = document.getElementById('desktop-icons');
        container.innerHTML = '';
        const apps = AuroraOS.AppRegistry.filter(a => a.showOnDesktop !== false);
        apps.forEach(app => {
            const icon = document.createElement('div');
            icon.className = 'desktop-icon';
            icon.dataset.appId = app.id;
            icon.innerHTML = `<div class="icon-img">${app.icon}</div><div class="icon-label">${app.name}</div>`;
            icon.addEventListener('click', (e) => {
                e.stopPropagation();
                this.selectIcon(icon);
            });
            icon.addEventListener('dblclick', () => AuroraOS.launchApp(app.id));
            container.appendChild(icon);
        });
    },
    selectIcon(icon) {
        document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
        icon.classList.add('selected');
    },
    setupContextMenu() {
        const menu = document.getElementById('context-menu');
        const desktop = document.getElementById('desktop');
        desktop.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            menu.hidden = false;
            menu.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
            menu.style.top = Math.min(e.clientY, window.innerHeight - 200) + 'px';
        });
        menu.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            if (!action) return;
            switch(action) {
                case 'new-folder':
                    AuroraOS.FileExplorer.createFolderOnDesktop();
                    break;
                case 'new-file':
                    AuroraOS.FileExplorer.createFileOnDesktop();
                    break;
                case 'refresh':
                    this.createIcons();
                    this.setupParticles();
                    Notifications.show('Desktop refreshed', '🔄');
                    break;
                case 'personalize':
                case 'settings':
                    AuroraOS.launchApp('settings');
                    break;
            }
            menu.hidden = true;
        });
    },
    setupParticles() {
        const container = document.querySelector('.particles');
        container.innerHTML = '';
        for (let i = 0; i < 60; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = Math.random() * 100 + '%';
            particle.style.top = Math.random() * 100 + '%';
            particle.style.width = (Math.random() * 3 + 1) + 'px';
            particle.style.height = particle.style.width;
            particle.style.animationDelay = Math.random() * 3 + 's';
            particle.style.animationDuration = (Math.random() * 3 + 2) + 's';
            container.appendChild(particle);
        }
    },
    applySettings() {
        const settings = Storage.get('settings');
        document.body.dataset.theme = settings.theme;
        document.body.dataset.wallpaper = settings.wallpaper;
        document.documentElement.style.setProperty('--accent', settings.accent);
        document.documentElement.style.setProperty('--accent-hover', this.lightenColor(settings.accent, 25));
        document.documentElement.style.setProperty('--accent-glow', this.hexToRgba(settings.accent, 0.4));
        const icons = document.querySelectorAll('.desktop-icon .icon-img');
        const sizeMap = { small: '24px', medium: '34px', large: '44px' };
        icons.forEach(icon => {
            icon.style.fontSize = sizeMap[settings.iconSize] || '34px';
        });
        document.body.classList.toggle('no-animations', !settings.animations);
    },
    lightenColor(hex, percent) {
        const num = parseInt(hex.replace('#',''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, (num >> 16) + amt);
        const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const B = Math.min(255, (num & 0x0000FF) + amt);
        return `#${(1 << 24 | R << 16 | G << 8 | B).toString(16).slice(1)}`;
    },
    hexToRgba(hex, alpha) {
        const num = parseInt(hex.replace('#',''), 16);
        const R = num >> 16, G = (num >> 8) & 0xFF, B = num & 0xFF;
        return `rgba(${R},${G},${B},${alpha})`;
    }
};

/* ==================== TASKBAR ==================== */
const Taskbar = {
    init() {
        this.updateClock();
        setInterval(() => this.updateClock(), 1000);
        this.renderPinned();
        document.getElementById('start-button').addEventListener('click', () => StartMenu.toggle());
        document.getElementById('taskbar-tray').addEventListener('click', () => StartMenu.toggle());
    },
    updateClock() {
        const now = new Date();
        const hours = now.getHours();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        const displayHours = hours % 12 || 12;
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const dateStr = `${days[now.getDay()]} ${months[now.getMonth()]} ${now.getDate()}`;
        document.getElementById('clock').innerHTML = `${displayHours}:${minutes} ${ampm}<br><span>${dateStr}</span>`;
    },
    renderPinned() {
        const container = document.getElementById('taskbar-pinned');
        container.innerHTML = '';
        const pinned = Storage.get('pinnedApps', []);
        pinned.forEach(appId => {
            const app = AuroraOS.AppRegistry.find(a => a.id === appId);
            if (!app) return;
            const btn = document.createElement('button');
            btn.className = 'taskbar-item';
            btn.innerHTML = app.icon;
            btn.title = app.name;
            btn.addEventListener('click', () => AuroraOS.launchApp(appId));
            container.appendChild(btn);
        });
    },
    updateRunning() {
        const container = document.getElementById('taskbar-running');
        container.innerHTML = '';
        WindowManager.windows.forEach(win => {
            const app = AuroraOS.AppRegistry.find(a => a.id === win.appId);
            if (!app) return;
            const btn = document.createElement('button');
            btn.className = 'taskbar-item' + (win.state === 'normal' ? ' active' : '');
            btn.innerHTML = app.icon;
            btn.title = app.name + (win.state === 'minimized' ? ' (minimized)' : '');
            btn.style.opacity = win.state === 'minimized' ? '0.6' : '1';
            btn.addEventListener('click', () => {
                if (win.state === 'minimized') {
                    WindowManager.focusWindow(win.id);
                } else if (WindowManager.getActiveWindow()?.id === win.id) {
                    WindowManager.minimizeWindow(win.id);
                } else {
                    WindowManager.focusWindow(win.id);
                }
            });
            container.appendChild(btn);
        });
    }
};

/* ==================== START MENU ==================== */
const StartMenu = {
    isOpen: false,
    init() {
        document.getElementById('start-menu').addEventListener('click', (e) => e.stopPropagation());
        document.getElementById('start-search-input').addEventListener('input', (e) => this.filterApps(e.target.value));
        document.getElementById('start-power').addEventListener('click', () => {
            Notifications.show('Restarting...', '⏻');
            setTimeout(() => location.reload(), 800);
        });
        document.addEventListener('click', () => { if (this.isOpen) this.close(); });
        this.renderApps('');
        this.renderRecent();
    },
    toggle() { this.isOpen ? this.close() : this.open(); },
    open() {
        this.isOpen = true;
        document.getElementById('start-menu').hidden = false;
        document.getElementById('start-search-input').value = '';
        this.renderApps('');
        this.renderRecent();
        document.getElementById('start-search-input').focus();
    },
    close() {
        this.isOpen = false;
        document.getElementById('start-menu').hidden = true;
    },
    renderApps(filter = '') {
        const container = document.getElementById('start-apps-list');
        container.innerHTML = '';
        const apps = AuroraOS.AppRegistry.filter(app => app.showInStart !== false);
        const filtered = apps.filter(app => app.name.toLowerCase().includes(filter.toLowerCase()));
        if (filtered.length === 0) {
            container.innerHTML = '<div style="padding:10px;text-align:center;color:var(--text-muted)">No apps found</div>';
            return;
        }
        filtered.forEach(app => {
            const item = document.createElement('div');
            item.className = 'start-app-item';
            item.dataset.appId = app.id;
            item.innerHTML = `<span class="app-icon">${app.icon}</span><span class="app-name">${app.name}</span>`;
            item.addEventListener('click', () => {
                AuroraOS.launchApp(app.id);
                this.close();
            });
            container.appendChild(item);
        });
    },
    renderRecent() {
        const container = document.getElementById('recent-apps');
        container.innerHTML = '';
        const recent = Storage.get('recentApps', []);
        if (recent.length === 0) {
            container.innerHTML = '<span style="color:var(--text-muted);font-size:12px">No recent apps</span>';
            return;
        }
        recent.slice(0, 5).forEach(appId => {
            const app = AuroraOS.AppRegistry.find(a => a.id === appId);
            if (!app) return;
            const item = document.createElement('span');
            item.className = 'recent-item';
            item.innerHTML = `${app.icon} ${app.name}`;
            item.addEventListener('click', () => {
                AuroraOS.launchApp(appId);
                this.close();
            });
            container.appendChild(item);
        });
    },
    filterApps(query) { this.renderApps(query); }
};

/* ==================== APP REGISTRY ==================== */
const AuroraOS = {
    AppRegistry: [],
    launchApp(appId) {
        const app = this.AppRegistry.find(a => a.id === appId);
        if (!app) return;
        const recent = Storage.get('recentApps', []);
        if (!recent.includes(appId)) {
            recent.unshift(appId);
            if (recent.length > 8) recent.pop();
            Storage.set('recentApps', recent);
            StartMenu.renderRecent();
        }
        WindowManager.createWindow(appId);
        Notifications.show(`${app.name} launched`, app.icon);
    }
};

/* ==================== FILE EXPLORER APP ==================== */
AuroraOS.FileExplorer = {
    createFolderOnDesktop() {
        const fs = Storage.get('filesystem');
        const name = prompt('Folder name:');
        if (name) {
            const newFolder = { id: 'f' + Date.now(), name, parent: null };
            fs.folders.push(newFolder);
            Storage.set('filesystem', fs);
            Notifications.show('Folder created', '📁');
        }
    },
    createFileOnDesktop() {
        const fs = Storage.get('filesystem');
        const name = prompt('File name:');
        if (name) {
            const newFile = { id: 'file' + Date.now(), name, parent: null, content: '' };
            fs.files.push(newFile);
            Storage.set('filesystem', fs);
            Notifications.show('File created', '📄');
        }
    }
};

AuroraOS.AppRegistry.push({
    id: 'explorer',
    name: 'File Explorer',
    icon: '📁',
    defaultWidth: 700,
    defaultHeight: 460,
    showOnDesktop: true,
    launch(ctx) {
        let fs = JSON.parse(JSON.stringify(Storage.get('filesystem')));
        let currentFolderId = null;
        let selectedItemId = null;
        let viewMode = 'grid';
        let historyStack = [];
        let historyIndex = -1;
        
        function saveFs() { Storage.set('filesystem', fs); }
        function getFolderPath(folderId) {
            const path = [];
            let current = folderId;
            let depth = 0;
            while (current && depth < 50) {
                const folder = fs.folders.find(f => f.id === current);
                if (!folder) break;
                path.unshift(folder);
                current = folder.parent;
                depth++;
            }
            return path;
        }
        
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="explorer-sidebar">
                <div class="explorer-nav">
                    <div class="app-toolbar">
                        <button id="explorer-new-folder">📁 Folder</button>
                        <button id="explorer-new-file">📄 File</button>
                    </div>
                    <div class="app-list" id="explorer-sidebar-list"></div>
                </div>
                <div class="explorer-main">
                    <div class="explorer-breadcrumb" id="explorer-breadcrumb"></div>
                    <div class="app-toolbar">
                        <button id="explorer-back">⬅ Back</button>
                        <button id="explorer-forward">➡ Fwd</button>
                        <button id="explorer-view-grid">🔲</button>
                        <button id="explorer-view-list">📃</button>
                        <button id="explorer-delete">🗑</button>
                        <button id="explorer-rename">✏️</button>
                    </div>
                    <div class="explorer-files grid-view" id="explorer-files"></div>
                </div>
            </div>
        `;
        
        function renderSidebar() {
            const list = content.querySelector('#explorer-sidebar-list');
            list.innerHTML = '';
            const topLevel = fs.folders.filter(f => f.parent === null);
            topLevel.forEach(folder => {
                const item = document.createElement('div');
                item.className = 'app-list-item' + (folder.id === currentFolderId ? ' selected' : '');
                item.innerHTML = `<span class="item-icon">📁</span><span class="item-name">${folder.name}</span>`;
                item.addEventListener('click', () => navigateTo(folder.id));
                list.appendChild(item);
            });
            const desktopItem = document.createElement('div');
            desktopItem.className = 'app-list-item' + (currentFolderId === null ? ' selected' : '');
            desktopItem.innerHTML = `<span class="item-icon">🖥️</span><span class="item-name">Desktop</span>`;
            desktopItem.addEventListener('click', () => navigateTo(null));
            list.appendChild(desktopItem);
        }
        
        function renderBreadcrumb() {
            const bc = content.querySelector('#explorer-breadcrumb');
            bc.innerHTML = '';
            const homeSpan = document.createElement('span');
            homeSpan.textContent = '🏠 Home';
            homeSpan.addEventListener('click', () => navigateTo(null));
            bc.appendChild(homeSpan);
            if (currentFolderId) {
                const path = getFolderPath(currentFolderId);
                path.forEach(folder => {
                    const sep = document.createElement('span');
                    sep.textContent = '›';
                    bc.appendChild(sep);
                    const span = document.createElement('span');
                    span.textContent = folder.name;
                    span.addEventListener('click', () => navigateTo(folder.id));
                    bc.appendChild(span);
                });
            }
        }
        
        function renderMain() {
            renderBreadcrumb();
            const filesContainer = content.querySelector('#explorer-files');
            filesContainer.className = 'explorer-files ' + (viewMode === 'grid' ? 'grid-view' : 'list-view');
            filesContainer.innerHTML = '';
            const folders = fs.folders.filter(f => f.parent === currentFolderId);
            const files = fs.files.filter(f => f.parent === currentFolderId);
            const items = [
                ...folders.map(f => ({ ...f, type: 'folder' })),
                ...files.map(f => ({ ...f, type: 'file' }))
            ];
            if (items.length === 0) {
                filesContainer.innerHTML = '<div style="color:var(--text-muted);padding:20px;text-align:center">Empty folder</div>';
                return;
            }
            items.forEach(item => {
                const div = document.createElement('div');
                div.className = item.type === 'folder' ? 'folder-item' : 'file-item';
                div.dataset.id = item.id;
                div.dataset.type = item.type;
                div.innerHTML = `<span>${item.type === 'folder' ? '📁' : '📄'}</span> ${item.name}`;
                if (item.id === selectedItemId) div.classList.add('selected');
                div.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectedItemId = item.id;
                    document.querySelectorAll('.folder-item, .file-item').forEach(el => el.classList.remove('selected'));
                    div.classList.add('selected');
                });
                div.addEventListener('dblclick', () => {
                    if (item.type === 'folder') {
                        navigateTo(item.id);
                    } else {
                        AuroraOS.launchApp('notes');
                        setTimeout(() => {
                            const notesWin = WindowManager.windows.find(w => w.appId === 'notes');
                            if (notesWin) {
                                const titleInput = notesWin.contentElement.querySelector('#notes-title');
                                const contentArea = notesWin.contentElement.querySelector('#notes-content');
                                if (titleInput) titleInput.value = item.name;
                                if (contentArea) contentArea.value = item.content || '';
                            }
                        }, 300);
                    }
                });
                filesContainer.appendChild(div);
            });
        }
        
        function navigateTo(folderId) {
            if (historyIndex < historyStack.length - 1) {
                historyStack = historyStack.slice(0, historyIndex + 1);
            }
            historyStack.push(folderId);
            historyIndex = historyStack.length - 1;
            currentFolderId = folderId;
            selectedItemId = null;
            renderSidebar();
            renderMain();
        }
        
        content.querySelector('#explorer-new-folder').addEventListener('click', () => {
            const name = prompt('Folder name:');
            if (name) {
                const newFolder = { id: 'f' + Date.now(), name, parent: currentFolderId };
                fs.folders.push(newFolder);
                saveFs();
                renderSidebar();
                renderMain();
                ctx.notify('Folder created', '📁');
            }
        });
        content.querySelector('#explorer-new-file').addEventListener('click', () => {
            const name = prompt('File name:');
            if (name) {
                const newFile = { id: 'file' + Date.now(), name, parent: currentFolderId, content: '' };
                fs.files.push(newFile);
                saveFs();
                renderSidebar();
                renderMain();
                ctx.notify('File created', '📄');
            }
        });
        content.querySelector('#explorer-back').addEventListener('click', () => {
            if (historyIndex > 0) {
                historyIndex--;
                currentFolderId = historyStack[historyIndex];
                selectedItemId = null;
                renderSidebar();
                renderMain();
            }
        });
        content.querySelector('#explorer-forward').addEventListener('click', () => {
            if (historyIndex < historyStack.length - 1) {
                historyIndex++;
                currentFolderId = historyStack[historyIndex];
                selectedItemId = null;
                renderSidebar();
                renderMain();
            }
        });
        content.querySelector('#explorer-view-grid').addEventListener('click', () => { viewMode = 'grid'; renderMain(); });
        content.querySelector('#explorer-view-list').addEventListener('click', () => { viewMode = 'list'; renderMain(); });
        content.querySelector('#explorer-delete').addEventListener('click', () => {
            if (!selectedItemId) return;
            const isFolder = fs.folders.some(f => f.id === selectedItemId);
            if (isFolder) {
                const deleteFolder = (id) => {
                    fs.folders.filter(f => f.parent === id).forEach(child => deleteFolder(child.id));
                    fs.folders = fs.folders.filter(f => f.id !== id);
                    fs.files = fs.files.filter(f => f.parent !== id);
                };
                deleteFolder(selectedItemId);
            } else {
                fs.files = fs.files.filter(f => f.id !== selectedItemId);
            }
            saveFs();
            selectedItemId = null;
            renderSidebar();
            renderMain();
            ctx.notify('Item deleted', '🗑');
        });
        content.querySelector('#explorer-rename').addEventListener('click', () => {
            if (!selectedItemId) return;
            const isFolder = fs.folders.some(f => f.id === selectedItemId);
            const item = isFolder
                ? fs.folders.find(f => f.id === selectedItemId)
                : fs.files.find(f => f.id === selectedItemId);
            if (!item) return;
            const newName = prompt('Rename to:', item.name);
            if (newName) {
                item.name = newName;
                saveFs();
                renderSidebar();
                renderMain();
                ctx.notify('Renamed', '✏️');
            }
        });
        
        navigateTo(null);
        return () => {};
    }
});

/* ==================== NOTES APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'notes',
    name: 'Notes',
    icon: '📝',
    defaultWidth: 580,
    defaultHeight: 430,
    showOnDesktop: true,
    launch(ctx) {
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="notes-container">
                <div class="notes-list">
                    <div class="app-toolbar">
                        <button id="notes-new">➕ New</button>
                        <button id="notes-delete">🗑</button>
                        <input type="text" id="notes-search" placeholder="Search..." style="width:100%;margin-top:4px">
                    </div>
                    <div class="app-list" id="notes-list"></div>
                </div>
                <div class="notes-editor">
                    <input type="text" id="notes-title" placeholder="Note title">
                    <textarea id="notes-content" placeholder="Write your note here..."></textarea>
                    <div class="saved-indicator" id="notes-saved">✓ Saved</div>
                </div>
            </div>
        `;
        let notes = Storage.get('notes', []);
        let currentNoteId = null;
        let saveTimeout;
        
        function renderNotesList(filter = '') {
            const list = content.querySelector('#notes-list');
            list.innerHTML = '';
            const filtered = notes.filter(n => n.title.toLowerCase().includes(filter.toLowerCase()) || n.content.toLowerCase().includes(filter.toLowerCase()));
            if (filtered.length === 0) {
                list.innerHTML = '<div style="color:var(--text-muted);padding:10px;font-size:12px">No notes</div>';
                return;
            }
            filtered.forEach(note => {
                const item = document.createElement('div');
                item.className = 'app-list-item' + (note.id === currentNoteId ? ' selected' : '');
                item.innerHTML = `<span class="item-icon">📄</span><span class="item-name">${note.title || 'Untitled'}</span>`;
                item.addEventListener('click', () => {
                    currentNoteId = note.id;
                    renderNotesList();
                    loadNote(note.id);
                });
                list.appendChild(item);
            });
        }
        
        function loadNote(id) {
            const note = notes.find(n => n.id === id);
            if (!note) return;
            content.querySelector('#notes-title').value = note.title || '';
            content.querySelector('#notes-content').value = note.content || '';
        }
        
        function saveCurrentNote() {
            if (!currentNoteId) return;
            const note = notes.find(n => n.id === currentNoteId);
            if (!note) return;
            note.title = content.querySelector('#notes-title').value;
            note.content = content.querySelector('#notes-content').value;
            note.updatedAt = Date.now();
            Storage.set('notes', notes);
            const savedIndicator = content.querySelector('#notes-saved');
            savedIndicator.classList.add('show');
            clearTimeout(saveTimeout);
            setTimeout(() => savedIndicator.classList.remove('show'), 2000);
        }
        
        content.querySelector('#notes-new').addEventListener('click', () => {
            const newNote = { id: 'note' + Date.now(), title: 'New Note', content: '', createdAt: Date.now(), updatedAt: Date.now() };
            notes.unshift(newNote);
            currentNoteId = newNote.id;
            Storage.set('notes', notes);
            renderNotesList();
            loadNote(newNote.id);
            content.querySelector('#notes-title').focus();
        });
        content.querySelector('#notes-delete').addEventListener('click', () => {
            if (!currentNoteId) return;
            if (!confirm('Delete this note?')) return;
            notes = notes.filter(n => n.id !== currentNoteId);
            currentNoteId = notes.length > 0 ? notes[0].id : null;
            Storage.set('notes', notes);
            renderNotesList();
            if (currentNoteId) loadNote(currentNoteId);
            else { content.querySelector('#notes-title').value = ''; content.querySelector('#notes-content').value = ''; }
            ctx.notify('Note deleted', '🗑');
        });
        content.querySelector('#notes-search').addEventListener('input', (e) => renderNotesList(e.target.value));
        content.querySelector('#notes-title').addEventListener('input', () => {
            clearTimeout(saveTimeout);
            saveTimeout = setTimeout(saveCurrentNote, 500);
        });
        content.querySelector('#notes-content').addEventListener('input', () => {
            clearTimeout(saveTimeout);
            saveTimeout = setTimeout(saveCurrentNote, 500);
        });
        
        renderNotesList();
        if (notes.length > 0) {
            currentNoteId = notes[0].id;
            loadNote(currentNoteId);
        }
        
        return () => { clearTimeout(saveTimeout); };
    }
});

/* ==================== CALCULATOR APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'calculator',
    name: 'Calculator',
    icon: '🔢',
    defaultWidth: 300,
    defaultHeight: 400,
    showOnDesktop: true,
    launch(ctx) {
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="calculator-display" id="calc-display">0</div>
            <div class="calculator-buttons">
                <button class="calc-btn" data-action="clear">C</button>
                <button class="calc-btn" data-action="delete">⌫</button>
                <button class="calc-btn" data-action="percent">%</button>
                <button class="calc-btn operator" data-action="/">÷</button>
                <button class="calc-btn" data-num="7">7</button>
                <button class="calc-btn" data-num="8">8</button>
                <button class="calc-btn" data-num="9">9</button>
                <button class="calc-btn operator" data-action="*">×</button>
                <button class="calc-btn" data-num="4">4</button>
                <button class="calc-btn" data-num="5">5</button>
                <button class="calc-btn" data-num="6">6</button>
                <button class="calc-btn operator" data-action="-">−</button>
                <button class="calc-btn" data-num="1">1</button>
                <button class="calc-btn" data-num="2">2</button>
                <button class="calc-btn" data-num="3">3</button>
                <button class="calc-btn operator" data-action="+">+</button>
                <button class="calc-btn" data-num="0">0</button>
                <button class="calc-btn" data-action="decimal">.</button>
                <button class="calc-btn equals" data-action="equals">=</button>
            </div>
        `;
        let currentInput = '0';
        let previousInput = '';
        let operator = null;
        let shouldResetInput = false;
        let history = [];
        const display = content.querySelector('#calc-display');
        
        function updateDisplay() { display.textContent = currentInput; }
        function inputNumber(num) {
            if (shouldResetInput) { currentInput = num; shouldResetInput = false; }
            else { currentInput = currentInput === '0' ? num : currentInput + num; }
            updateDisplay();
        }
        function inputDecimal() {
            if (shouldResetInput) { currentInput = '0.'; shouldResetInput = false; updateDisplay(); return; }
            if (!currentInput.includes('.')) currentInput += '.';
            updateDisplay();
        }
        function handleOperator(op) {
            if (operator && !shouldResetInput) {
                const result = calculate();
                currentInput = String(result);
                previousInput = currentInput;
            } else {
                previousInput = currentInput;
            }
            operator = op;
            shouldResetInput = true;
        }
        function calculate() {
            const prev = parseFloat(previousInput);
            const curr = parseFloat(currentInput);
            if (isNaN(prev) || isNaN(curr)) return curr;
            let result;
            switch (operator) {
                case '+': result = prev + curr; break;
                case '-': result = prev - curr; break;
                case '*': result = prev * curr; break;
                case '/': result = curr === 0 ? 'Error' : prev / curr; break;
                default: result = curr;
            }
            history.push(`${prev} ${operator} ${curr} = ${result}`);
            return result;
        }
        function handleEquals() {
            if (operator) {
                const result = calculate();
                currentInput = String(result);
                operator = null;
                previousInput = '';
                shouldResetInput = true;
                updateDisplay();
            }
        }
        function handleClear() { currentInput = '0'; previousInput = ''; operator = null; shouldResetInput = false; updateDisplay(); }
        function handleDelete() { currentInput = currentInput.length > 1 ? currentInput.slice(0, -1) : '0'; updateDisplay(); }
        function handlePercent() { currentInput = String(parseFloat(currentInput) / 100); updateDisplay(); }
        
        content.querySelectorAll('.calc-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.num) inputNumber(btn.dataset.num);
                else if (btn.dataset.action === 'decimal') inputDecimal();
                else if (btn.dataset.action === 'clear') handleClear();
                else if (btn.dataset.action === 'delete') handleDelete();
                else if (btn.dataset.action === 'percent') handlePercent();
                else if (btn.dataset.action === 'equals') handleEquals();
                else if (btn.dataset.action) handleOperator(btn.dataset.action);
            });
        });
        
        const keyHandler = (e) => {
            if (e.key >= '0' && e.key <= '9') inputNumber(e.key);
            else if (e.key === '.') inputDecimal();
            else if (e.key === '+') handleOperator('+');
            else if (e.key === '-') handleOperator('-');
            else if (e.key === '*') handleOperator('*');
            else if (e.key === '/') handleOperator('/');
            else if (e.key === 'Enter' || e.key === '=') handleEquals();
            else if (e.key === 'Escape') handleClear();
            else if (e.key === 'Backspace') handleDelete();
            else if (e.key === '%') handlePercent();
        };
        document.addEventListener('keydown', keyHandler);
        return () => document.removeEventListener('keydown', keyHandler);
    }
});

/* ==================== TERMINAL APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'terminal',
    name: 'Terminal',
    icon: '💻',
    defaultWidth: 640,
    defaultHeight: 420,
    showOnDesktop: true,
    launch(ctx) {
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="terminal-output" id="terminal-output"></div>
            <div class="terminal-input-line">
                <span>user@aurora:~$</span>
                <input type="text" id="terminal-input" autofocus spellcheck="false">
            </div>
        `;
        const output = content.querySelector('#terminal-output');
        const input = content.querySelector('#terminal-input');
        const history = [];
        let historyIndex = -1;
        
        output.innerHTML = 'AuroraOS Terminal [Version 2.0]\nType "help" for commands.\n\n';
        
        function print(text, delay = 0) {
            if (delay > 0) {
                setTimeout(() => {
                    output.innerHTML += text + '\n';
                    output.scrollTop = output.scrollHeight;
                }, delay);
            } else {
                output.innerHTML += text + '\n';
                output.scrollTop = output.scrollHeight;
            }
        }
        
        function printAnimated(text, speed = 20, callback = null) {
            let i = 0;
            output.innerHTML += '';
            const interval = setInterval(() => {
                output.innerHTML += text[i];
                i++;
                output.scrollTop = output.scrollHeight;
                if (i >= text.length) {
                    clearInterval(interval);
                    output.innerHTML += '\n';
                    if (callback) callback();
                }
            }, speed);
        }
        
        function processCommand(cmd) {
            const parts = cmd.trim().split(/\s+/);
            const command = parts[0].toLowerCase();
            const args = parts.slice(1);
            switch(command) {
                case 'help':
                    print('Available commands:\n  help  clear  ls  pwd  whoami  date  time  neofetch  systeminfo  status  scan  connect  trace  decrypt  hack  matrix  about  exit');
                    break;
                case 'clear':
                    output.innerHTML = '';
                    break;
                case 'ls':
                    print('Desktop  Documents  Downloads  Pictures  Music  Videos  Projects');
                    break;
                case 'pwd':
                    print('/home/user');
                    break;
                case 'whoami':
                    print('user');
                    break;
                case 'date':
                    print(new Date().toLocaleDateString());
                    break;
                case 'time':
                    print(new Date().toLocaleTimeString());
                    break;
                case 'neofetch':
                    print('        .--.\n       |o_o |\n       |:_/ |\n      //   \\ \\\n     (|     | )\n    /\'\\_   _/`\\\n    \\___)=(___/\n\nAuroraOS 2.0 [SIMULATION]');
                    break;
                case 'systeminfo':
                    print('AuroraOS 2.0\nBrowser: ' + navigator.userAgent.split(') ').pop() + '\nScreen: ' + window.screen.width + 'x' + window.screen.height + '\nPlatform: ' + navigator.platform);
                    break;
                case 'status':
                    printAnimated('[+] Checking system status...', 15);
                    setTimeout(() => print('  CPU: 23% [SIMULATED]\n  Memory: 412 MB / 2048 MB\n  Storage: 1.2 GB / 10 GB\n  Network: Virtual (Offline)'), 400);
                    break;
                case 'scan':
                    printAnimated('[+] Scanning simulated network...', 15);
                    setTimeout(() => {
                        print('  Target 192.168.0.1    [SIMULATED]\n  Target 192.168.0.24   [SIMULATED]\n  Target 192.168.0.42   [SIMULATED]\n  Target 10.0.0.7       [SIMULATED]\n[+] Scan complete. 4 simulated devices found.');
                    }, 500);
                    break;
                case 'connect':
                    printAnimated('[+] Establishing simulated connection...', 15);
                    setTimeout(() => print('[+] Connection established (SIMULATION ONLY)'), 400);
                    break;
                case 'trace':
                    printAnimated('[+] Tracing route (SIMULATED)...', 15);
                    setTimeout(() => print('  hop 1: 10.0.0.1 [0ms]\n  hop 2: 172.16.0.1 [2ms]\n  hop 3: 192.168.1.1 [5ms]\n[+] Trace complete'), 400);
                    break;
                case 'decrypt':
                    printAnimated('[+] Attempting virtual decryption...', 15);
                    setTimeout(() => print('[+] Decryption successful (SIMULATION ONLY)'), 400);
                    break;
                case 'hack':
                    printAnimated('[+] Initializing Aurora Security Shell...', 20);
                    setTimeout(() => printAnimated('[+] Establishing simulated connection...', 20), 300);
                    setTimeout(() => printAnimated('[+] Bypassing virtual firewall...', 20), 600);
                    setTimeout(() => printAnimated('[+] Decrypting virtual access layer...', 20), 900);
                    setTimeout(() => print('[+] Access granted.\n[SIMULATION ONLY - No real systems accessed]'), 1200);
                    break;
                case 'matrix':
                    const chars = '01';
                    let lines = '';
                    for (let i = 0; i < 20; i++) {
                        let line = '';
                        for (let j = 0; j < 40; j++) line += chars[Math.floor(Math.random() * 2)];
                        lines += line + '\n';
                    }
                    print(lines);
                    break;
                case 'about':
                    print('AuroraOS Terminal - Simulated environment for entertainment only.');
                    break;
                case 'exit':
                    print('Goodbye.');
                    setTimeout(() => ctx.closeWindow(), 500);
                    break;
                case '':
                    break;
                default:
                    print(`Command not found: ${command}`);
            }
        }
        
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const cmd = input.value;
                if (cmd.trim()) {
                    history.push(cmd);
                    historyIndex = history.length;
                    print(`user@aurora:~$ ${cmd}`);
                    processCommand(cmd);
                }
                input.value = '';
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (historyIndex > 0) {
                    historyIndex--;
                    input.value = history[historyIndex];
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (historyIndex < history.length - 1) {
                    historyIndex++;
                    input.value = history[historyIndex];
                } else {
                    historyIndex = history.length;
                    input.value = '';
                }
            }
        });
        
        input.focus();
        return () => {};
    }
});

/* ==================== SETTINGS APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'settings',
    name: 'Settings',
    icon: '⚙️',
    defaultWidth: 480,
    defaultHeight: 420,
    showOnDesktop: true,
    launch(ctx) {
        const settings = Storage.get('settings');
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="settings-section">
                <h3>Appearance</h3>
                <div class="settings-row">
                    <span>Theme</span>
                    <select id="set-theme">
                        <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Dark</option>
                        <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Light</option>
                    </select>
                </div>
                <div class="settings-row">
                    <span>Wallpaper</span>
                    <select id="set-wallpaper">
                        <option value="aurora" ${settings.wallpaper === 'aurora' ? 'selected' : ''}>Aurora</option>
                        <option value="deepspace" ${settings.wallpaper === 'deepspace' ? 'selected' : ''}>Deep Space</option>
                        <option value="abstract" ${settings.wallpaper === 'abstract' ? 'selected' : ''}>Abstract</option>
                    </select>
                </div>
                <div class="settings-row">
                    <span>Accent Color</span>
                    <select id="set-accent">
                        <option value="#6c5ce7" ${settings.accent === '#6c5ce7' ? 'selected' : ''}>Purple</option>
                        <option value="#00bcd4" ${settings.accent === '#00bcd4' ? 'selected' : ''}>Cyan</option>
                        <option value="#2196f3" ${settings.accent === '#2196f3' ? 'selected' : ''}>Blue</option>
                        <option value="#e91e63" ${settings.accent === '#e91e63' ? 'selected' : ''}>Pink</option>
                    </select>
                </div>
                <div class="settings-row">
                    <span>Desktop Icon Size</span>
                    <select id="set-icon-size">
                        <option value="small" ${settings.iconSize === 'small' ? 'selected' : ''}>Small</option>
                        <option value="medium" ${settings.iconSize === 'medium' ? 'selected' : ''}>Medium</option>
                        <option value="large" ${settings.iconSize === 'large' ? 'selected' : ''}>Large</option>
                    </select>
                </div>
                <div class="settings-row">
                    <span>Animations</span>
                    <input type="checkbox" id="set-animations" ${settings.animations ? 'checked' : ''}>
                </div>
            </div>
            <div class="settings-section">
                <h3>System</h3>
                <div class="settings-row"><span>Version</span><span>2.0.0</span></div>
                <div class="settings-row"><span>Build</span><span>2024.02</span></div>
                <div class="settings-row"><span>Browser</span><span>${navigator.userAgent.split(') ').pop()}</span></div>
            </div>
        `;
        
        function applySettings() {
            const newSettings = {
                theme: content.querySelector('#set-theme').value,
                wallpaper: content.querySelector('#set-wallpaper').value,
                accent: content.querySelector('#set-accent').value,
                iconSize: content.querySelector('#set-icon-size').value,
                animations: content.querySelector('#set-animations').checked
            };
            Storage.set('settings', newSettings);
            Desktop.applySettings();
            ctx.notify('Settings updated', '⚙️');
        }
        
        content.querySelectorAll('select, input').forEach(el => {
            el.addEventListener('change', applySettings);
        });
        
        return () => {};
    }
});

/* ==================== TASK MANAGER APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'taskmanager',
    name: 'Task Manager',
    icon: '📊',
    defaultWidth: 460,
    defaultHeight: 360,
    showOnDesktop: true,
    launch(ctx) {
        const content = ctx.contentElement;
        content.innerHTML = `
            <table class="task-manager-table">
                <thead><tr><th>Process</th><th>CPU</th><th>Memory</th><th>Status</th><th></th></tr></thead>
                <tbody id="task-list"></tbody>
            </table>
        `;
        const tbody = content.querySelector('#task-list');
        
        function getProcesses() {
            const running = WindowManager.windows.map(w => ({
                id: w.id,
                name: AuroraOS.AppRegistry.find(a => a.id === w.appId)?.name || 'Unknown',
                cpu: Math.floor(Math.random() * 25 + 5),
                mem: Math.floor(Math.random() * 180 + 50),
                status: w.state === 'minimized' ? 'Minimized' : 'Running'
            }));
            return [
                { id: 'desktop', name: 'Desktop', cpu: 2, mem: 80, status: 'Running' },
                ...running,
                { id: 'system', name: 'System', cpu: 4, mem: 120, status: 'Running' }
            ];
        }
        
        function render() {
            tbody.innerHTML = '';
            getProcesses().forEach(proc => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${proc.name}</td>
                    <td>${proc.cpu}%</td>
                    <td>${proc.mem} MB</td>
                    <td>${proc.status}</td>
                    <td>${proc.id.startsWith('win-') ? '<button class="kill-btn">End</button>' : ''}</td>
                `;
                const killBtn = tr.querySelector('.kill-btn');
                if (killBtn) {
                    killBtn.addEventListener('click', () => {
                        WindowManager.closeWindow(proc.id);
                        render();
                    });
                }
                tbody.appendChild(tr);
            });
        }
        
        render();
        const interval = setInterval(render, 2000);
        return () => clearInterval(interval);
    }
});

/* ==================== ABOUT APP ==================== */
AuroraOS.AppRegistry.push({
    id: 'about',
    name: 'About',
    icon: 'ℹ️',
    defaultWidth: 400,
    defaultHeight: 300,
    showOnDesktop: true,
    launch(ctx) {
        const content = ctx.contentElement;
        content.innerHTML = `
            <div class="about-info">
                <div class="about-row"><span>OS Name</span><span>AuroraOS</span></div>
                <div class="about-row"><span>Version</span><span>2.0.0</span></div>
                <div class="about-row"><span>Build</span><span>2024.02</span></div>
                <div class="about-row"><span>Browser</span><span>${navigator.userAgent.split(') ').pop()}</span></div>
                <div class="about-row"><span>Screen</span><span>${window.screen.width}×${window.screen.height}</span></div>
                <div class="about-row"><span>Platform</span><span>${navigator.platform}</span></div>
                <div class="about-row"><span>Time</span><span>${new Date().toLocaleString()}</span></div>
                <div class="about-row"><span>Developer</span><span>AuroraOS Project</span></div>
            </div>
        `;
        return () => {};
    }
});

/* ==================== SHORTCUTS ==================== */
const Shortcuts = {
    init() {
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'k') {
                e.preventDefault();
                StartMenu.open();
                document.getElementById('start-search-input').focus();
            }
            if (e.key === 'Escape') {
                const menu = document.getElementById('context-menu');
                if (!menu.hidden) menu.hidden = true;
                if (StartMenu.isOpen) StartMenu.close();
            }
        });
    }
};

/* ==================== INITIALIZATION ==================== */
document.addEventListener('DOMContentLoaded', () => {
    Storage.init();
    Desktop.init();
    Taskbar.init();
    StartMenu.init();
    Shortcuts.init();
    Notifications.show('Welcome to AuroraOS 2.0', '👋');
    
    setInterval(() => {
        const active = WindowManager.getActiveWindow();
        if (active && active.appId === 'taskmanager') {
            const tbody = active.contentElement.querySelector('#task-list');
            if (tbody) {
                const processes = WindowManager.windows.map(w => ({
                    id: w.id,
                    name: AuroraOS.AppRegistry.find(a => a.id === w.appId)?.name || 'Unknown',
                    cpu: Math.floor(Math.random() * 25 + 5),
                    mem: Math.floor(Math.random() * 180 + 50),
                    status: w.state === 'minimized' ? 'Minimized' : 'Running'
                }));
            }
        }
    }, 2000);
});