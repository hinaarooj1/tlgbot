// API Base URL
const API_BASE = '/api';

// State
let currentPage = 'dashboard';
let messages = [];
let schedules = [];
let groups = [];
let botStatus = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    initializeNavigation();
    initializeModals();
    initializeForms();
    loadDashboard();
    startStatusPolling();
});

// Navigation
function initializeNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            switchPage(page);
        });
    });
}

function switchPage(page) {
    // Update nav
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
            link.classList.add('active');
        }
    });

    // Update pages
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
    });
    document.getElementById(page).classList.add('active');

    currentPage = page;

    // Load page-specific data
    switch(page) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'messages':
            loadMessages();
            break;
        case 'schedules':
            loadSchedules();
            break;
        case 'groups':
            loadGroups();
            break;
        case 'settings':
            loadSettings();
            break;
        case 'logs':
            loadLogs();
            break;
    }
}

// Status Polling
function startStatusPolling() {
    updateStatus();
    setInterval(updateStatus, 5000); // Update every 5 seconds
}

async function updateStatus() {
    try {
        const response = await fetch(`${API_BASE}/status`);
        const data = await response.json();
        
        botStatus = data;
        updateStatusIndicator(data.running);
        
        if (currentPage === 'dashboard') {
            updateDashboard(data);
        }
    } catch (error) {
        console.error('Error fetching status:', error);
        updateStatusIndicator(false);
    }
}

function updateStatusIndicator(running) {
    const dot = document.getElementById('statusDot');
    const text = document.getElementById('statusText');
    
    dot.className = 'status-dot ' + (running ? 'online' : 'offline');
    text.textContent = running ? 'Online' : 'Offline';
}

// Dashboard
async function loadDashboard() {
    try {
        const response = await fetch(`${API_BASE}/status`);
        const data = await response.json();
        updateDashboard(data);
    } catch (error) {
        showToast('Error loading dashboard: ' + error.message, 'error');
    }
}

function updateDashboard(data) {
    if (data.bot) {
        document.getElementById('botUsername').textContent = '@' + data.bot.username;
        document.getElementById('botName').textContent = data.bot.name;
    }
    
    document.getElementById('botStatus').textContent = data.running ? 'Online' : 'Offline';
    document.getElementById('groupsCount').textContent = data.config?.groups || 0;
    document.getElementById('messagesCount').textContent = data.config?.messages || 0;
    document.getElementById('schedulesCount').textContent = data.scheduler?.enabledSchedules || 0;
    document.getElementById('cronJobs').textContent = data.scheduler?.cronJobs || 0;
    document.getElementById('intervalJobs').textContent = data.scheduler?.intervalJobs || 0;
}

// Messages
async function loadMessages() {
    try {
        const response = await fetch(`${API_BASE}/messages`);
        messages = await response.json();
        renderMessages();
    } catch (error) {
        showToast('Error loading messages: ' + error.message, 'error');
    }
}

function renderMessages() {
    const container = document.getElementById('messagesList');
    
    if (messages.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">💬</div>
                <div class="empty-state-text">No messages yet. Click "Add Message" to create one.</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = messages.map(msg => `
        <div class="list-item">
            <div class="list-item-content">
                <div class="list-item-title">${escapeHtml(msg.id)}</div>
                <div class="list-item-meta">${escapeHtml(msg.text.substring(0, 100))}${msg.text.length > 100 ? '...' : ''}</div>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-primary btn-sm" onclick="editMessage('${msg.id}')">✏️ Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteMessage('${msg.id}')">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
}

function editMessage(id) {
    const msg = messages.find(m => m.id === id);
    if (!msg) return;
    
    document.getElementById('messageModalTitle').textContent = 'Edit Message';
    document.getElementById('messageId').value = msg.id;
    document.getElementById('messageId').disabled = true;
    document.getElementById('messageText').value = msg.text;
    document.getElementById('messageForm').dataset.mode = 'edit';
    document.getElementById('messageForm').dataset.id = id;
    openModal('messageModal');
}

function deleteMessage(id) {
    if (!confirm('Are you sure you want to delete this message?')) return;
    
    fetch(`${API_BASE}/messages/${id}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Message deleted successfully', 'success');
            loadMessages();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    })
    .catch(error => {
        showToast('Error deleting message: ' + error.message, 'error');
    });
}

// Schedules
async function loadSchedules() {
    try {
        const response = await fetch(`${API_BASE}/schedules`);
        schedules = await response.json();
        await loadGroups(); // Load groups for schedule form
        await loadMessages(); // Load messages for schedule form
        renderSchedules();
    } catch (error) {
        showToast('Error loading schedules: ' + error.message, 'error');
    }
}

function renderSchedules() {
    const container = document.getElementById('schedulesList');
    
    if (schedules.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">⏰</div>
                <div class="empty-state-text">No schedules yet. Click "Add Schedule" to create one.</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = schedules.map(schedule => {
        const cronStr = schedule.cron || `Every ${schedule.interval_minutes} minutes`;
        const groupsList = Array.isArray(schedule.groups) ? schedule.groups.join(', ') : schedule.groups;
        const messagesList = Array.isArray(schedule.messages) ? schedule.messages.join(', ') : schedule.messages;
        
        return `
            <div class="schedule-item ${schedule.enabled ? 'enabled' : 'disabled'}">
                <div class="schedule-header">
                    <div class="schedule-title">${escapeHtml(schedule.id)}</div>
                    <span class="schedule-badge ${schedule.enabled ? 'badge-enabled' : 'badge-disabled'}">
                        ${schedule.enabled ? '✓ Enabled' : '✗ Disabled'}
                    </span>
                </div>
                <div class="schedule-details">
                    <div class="schedule-detail">
                        <label>Schedule</label>
                        <value>${escapeHtml(cronStr)}</value>
                    </div>
                    <div class="schedule-detail">
                        <label>Groups</label>
                        <value>${escapeHtml(groupsList)}</value>
                    </div>
                    <div class="schedule-detail">
                        <label>Messages</label>
                        <value>${escapeHtml(messagesList)}</value>
                    </div>
                    <div class="schedule-detail">
                        <label>Order</label>
                        <value>${escapeHtml(schedule.order || 'fixed')}</value>
                    </div>
                </div>
                <div class="list-item-actions">
                    <button class="btn btn-primary btn-sm" onclick="editSchedule('${schedule.id}')">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteSchedule('${schedule.id}')">🗑️ Delete</button>
                    <button class="btn btn-success btn-sm" onclick="toggleSchedule('${schedule.id}')">
                        ${schedule.enabled ? '⏸️ Disable' : '▶️ Enable'}
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function editSchedule(id) {
    const schedule = schedules.find(s => s.id === id);
    if (!schedule) return;
    
    document.getElementById('scheduleModalTitle').textContent = 'Edit Schedule';
    document.getElementById('scheduleId').value = schedule.id;
    document.getElementById('scheduleId').disabled = true;
    document.getElementById('scheduleEnabled').checked = schedule.enabled !== false;
    
    if (schedule.cron) {
        document.getElementById('scheduleType').value = 'cron';
        document.getElementById('cronExpression').value = schedule.cron;
        document.getElementById('cronGroup').style.display = 'block';
        document.getElementById('intervalGroup').style.display = 'none';
    } else {
        document.getElementById('scheduleType').value = 'interval';
        document.getElementById('intervalMinutes').value = schedule.interval_minutes || 60;
        document.getElementById('cronGroup').style.display = 'none';
        document.getElementById('intervalGroup').style.display = 'block';
    }
    
    populateScheduleForm();
    
    // Set selected groups and messages
    setTimeout(() => {
        if (Array.isArray(schedule.groups)) {
            schedule.groups.forEach(group => {
                const option = Array.from(document.getElementById('scheduleGroups').options)
                    .find(opt => opt.value === group);
                if (option) option.selected = true;
            });
        }
        if (Array.isArray(schedule.messages)) {
            schedule.messages.forEach(msg => {
                const option = Array.from(document.getElementById('scheduleMessages').options)
                    .find(opt => opt.value === msg);
                if (option) option.selected = true;
            });
        }
        document.getElementById('messageOrder').value = schedule.order || 'fixed';
    }, 100);
    
    document.getElementById('scheduleForm').dataset.mode = 'edit';
    document.getElementById('scheduleForm').dataset.id = id;
    openModal('scheduleModal');
}

function deleteSchedule(id) {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    
    fetch(`${API_BASE}/schedules/${id}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Schedule deleted successfully', 'success');
            loadSchedules();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    })
    .catch(error => {
        showToast('Error deleting schedule: ' + error.message, 'error');
    });
}

function toggleSchedule(id) {
    const schedule = schedules.find(s => s.id === id);
    if (!schedule) return;
    
    schedule.enabled = !schedule.enabled;
    
    fetch(`${API_BASE}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast(`Schedule ${schedule.enabled ? 'enabled' : 'disabled'}`, 'success');
            loadSchedules();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    })
    .catch(error => {
        showToast('Error updating schedule: ' + error.message, 'error');
    });
}

// Groups
async function loadGroups() {
    try {
        const response = await fetch(`${API_BASE}/groups`);
        groups = await response.json();
        renderGroups();
    } catch (error) {
        showToast('Error loading groups: ' + error.message, 'error');
    }
}

function renderGroups() {
    const container = document.getElementById('groupsList');
    
    if (groups.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">👥</div>
                <div class="empty-state-text">No groups yet. Click "Add Group" to create one.</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = groups.map(group => `
        <div class="list-item">
            <div class="list-item-content">
                <div class="list-item-title">${escapeHtml(group.name)}</div>
                <div class="list-item-meta">Chat ID: ${escapeHtml(group.chat_id)}</div>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-primary btn-sm" onclick="editGroup('${escapeHtml(group.name)}')">✏️ Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteGroup('${escapeHtml(group.name)}')">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
}

function editGroup(name) {
    const group = groups.find(g => g.name === name);
    if (!group) return;
    
    document.getElementById('groupModalTitle').textContent = 'Edit Group';
    document.getElementById('groupName').value = group.name;
    document.getElementById('groupName').disabled = true;
    document.getElementById('groupChatId').value = group.chat_id;
    document.getElementById('groupForm').dataset.mode = 'edit';
    document.getElementById('groupForm').dataset.name = name;
    openModal('groupModal');
}

function deleteGroup(name) {
    if (!confirm('Are you sure you want to delete this group?')) return;
    
    fetch(`${API_BASE}/groups/${encodeURIComponent(name)}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Group deleted successfully', 'success');
            loadGroups();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    })
    .catch(error => {
        showToast('Error deleting group: ' + error.message, 'error');
    });
}

// Settings
async function loadSettings() {
    try {
        const response = await fetch(`${API_BASE}/config`);
        const config = await response.json();
        
        document.getElementById('botToken').value = config.telegram?.bot_token || '';
        document.getElementById('adminIds').value = (config.telegram?.admin_user_ids || []).join('\n');
        document.getElementById('proxyUrl').value = config.telegram?.proxy_url || '';
        
        document.getElementById('logLevel').value = config.logging?.level || 'info';
        document.getElementById('logFile').value = config.logging?.file || 'logs/telegram-bot.log';
        
        document.getElementById('maxAttempts').value = config.retry?.max_attempts || 3;
        document.getElementById('delaySeconds').value = config.retry?.delay_seconds || 5;
    } catch (error) {
        showToast('Error loading settings: ' + error.message, 'error');
    }
}

// Logs
async function loadLogs() {
    try {
        const response = await fetch(`${API_BASE}/logs`);
        const data = await response.json();
        renderLogs(data.logs || []);
    } catch (error) {
        showToast('Error loading logs: ' + error.message, 'error');
    }
}

function renderLogs(logs) {
    const container = document.getElementById('logsContainer');
    
    if (logs.length === 0) {
        container.innerHTML = '<div class="log-line">No logs available</div>';
        return;
    }
    
    container.innerHTML = logs.map(log => {
        let className = 'log-line';
        if (log.includes('[ERROR]')) className += ' error';
        else if (log.includes('[WARN]')) className += ' warn';
        else if (log.includes('[INFO]')) className += ' info';
        
        return `<div class="${className}">${escapeHtml(log)}</div>`;
    }).join('');
    
    container.scrollTop = container.scrollHeight;
}

// Modals
function initializeModals() {
    // Close modals on X click
    document.querySelectorAll('.close').forEach(close => {
        close.addEventListener('click', () => {
            close.parentElement.closest('.modal').classList.remove('active');
        });
    });
    
    // Close modals on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });
    
    // Close on Cancel button
    document.querySelectorAll('[data-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.modal').classList.remove('active');
        });
    });
    
    // Add message button
    document.getElementById('addMessageBtn').addEventListener('click', () => {
        document.getElementById('messageModalTitle').textContent = 'Add Message';
        document.getElementById('messageId').value = '';
        document.getElementById('messageId').disabled = false;
        document.getElementById('messageText').value = '';
        document.getElementById('messageForm').dataset.mode = 'add';
        openModal('messageModal');
    });
    
    // Add schedule button
    document.getElementById('addScheduleBtn').addEventListener('click', async () => {
        await loadGroups();
        await loadMessages();
        document.getElementById('scheduleModalTitle').textContent = 'Add Schedule';
        document.getElementById('scheduleId').value = '';
        document.getElementById('scheduleId').disabled = false;
        document.getElementById('scheduleEnabled').checked = true;
        document.getElementById('scheduleType').value = 'cron';
        document.getElementById('cronExpression').value = '0 9 * * *';
        document.getElementById('intervalMinutes').value = 60;
        document.getElementById('cronGroup').style.display = 'block';
        document.getElementById('intervalGroup').style.display = 'none';
        populateScheduleForm();
        document.getElementById('messageOrder').value = 'fixed';
        document.getElementById('scheduleForm').dataset.mode = 'add';
        openModal('scheduleModal');
    });
    
    // Add group button
    document.getElementById('addGroupBtn').addEventListener('click', () => {
        document.getElementById('groupModalTitle').textContent = 'Add Group';
        document.getElementById('groupName').value = '';
        document.getElementById('groupName').disabled = false;
        document.getElementById('groupChatId').value = '';
        document.getElementById('groupForm').dataset.mode = 'add';
        openModal('groupModal');
    });
    
    // Schedule type change
    document.getElementById('scheduleType').addEventListener('change', (e) => {
        if (e.target.value === 'cron') {
            document.getElementById('cronGroup').style.display = 'block';
            document.getElementById('intervalGroup').style.display = 'none';
        } else {
            document.getElementById('cronGroup').style.display = 'none';
            document.getElementById('intervalGroup').style.display = 'block';
        }
    });
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function populateScheduleForm() {
    const groupsSelect = document.getElementById('scheduleGroups');
    const messagesSelect = document.getElementById('scheduleMessages');
    
    groupsSelect.innerHTML = groups.map(g => 
        `<option value="${escapeHtml(g.name)}">${escapeHtml(g.name)}</option>`
    ).join('');
    
    messagesSelect.innerHTML = messages.map(m => 
        `<option value="${escapeHtml(m.id)}">${escapeHtml(m.id)}</option>`
    ).join('');
}

// Forms
function initializeForms() {
    // Message form
    document.getElementById('messageForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const mode = form.dataset.mode;
        const id = mode === 'edit' ? form.dataset.id : document.getElementById('messageId').value;
        const text = document.getElementById('messageText').value;
        
        const response = await fetch(`${API_BASE}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, text })
        });
        
        const data = await response.json();
        if (data.success) {
            showToast('Message saved successfully', 'success');
            document.getElementById('messageModal').classList.remove('active');
            loadMessages();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    });
    
    // Schedule form
    document.getElementById('scheduleForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const mode = form.dataset.mode;
        const id = mode === 'edit' ? form.dataset.id : document.getElementById('scheduleId').value;
        
        const schedule = {
            id,
            enabled: document.getElementById('scheduleEnabled').checked,
            groups: Array.from(document.getElementById('scheduleGroups').selectedOptions).map(o => o.value),
            messages: Array.from(document.getElementById('scheduleMessages').selectedOptions).map(o => o.value),
            order: document.getElementById('messageOrder').value
        };
        
        if (document.getElementById('scheduleType').value === 'cron') {
            schedule.cron = document.getElementById('cronExpression').value;
        } else {
            schedule.interval_minutes = parseInt(document.getElementById('intervalMinutes').value);
        }
        
        const response = await fetch(`${API_BASE}/schedules`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(schedule)
        });
        
        const data = await response.json();
        if (data.success) {
            showToast('Schedule saved successfully', 'success');
            document.getElementById('scheduleModal').classList.remove('active');
            loadSchedules();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    });
    
    // Group form
    document.getElementById('groupForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const name = document.getElementById('groupName').value;
        const chat_id = document.getElementById('groupChatId').value;
        
        const response = await fetch(`${API_BASE}/groups`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, chat_id })
        });
        
        const data = await response.json();
        if (data.success) {
            showToast('Group saved successfully', 'success');
            document.getElementById('groupModal').classList.remove('active');
            loadGroups();
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    });
    
    // Settings forms
    document.getElementById('settingsForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveFullConfig();
    });
    
    document.getElementById('loggingForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveFullConfig();
    });
    
    document.getElementById('retryForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveFullConfig();
    });
    
    // Quick actions
    document.getElementById('refreshBtn').addEventListener('click', () => {
        loadDashboard();
    });
    
    document.getElementById('postNowBtn').addEventListener('click', () => {
        fetch(`${API_BASE}/post-now`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Post triggered successfully', 'success');
            } else {
                showToast('Error: ' + data.error, 'error');
            }
        });
    });
    
    document.getElementById('restartBtn').addEventListener('click', () => {
        if (!confirm('Are you sure you want to restart the bot?')) return;
        
        fetch(`${API_BASE}/restart`, {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Bot restarted successfully', 'success');
                setTimeout(() => loadDashboard(), 2000);
            } else {
                showToast('Error: ' + data.error, 'error');
            }
        });
    });
    
    document.getElementById('refreshLogsBtn').addEventListener('click', () => {
        loadLogs();
    });
}

async function saveFullConfig() {
    try {
        const response = await fetch(`${API_BASE}/config`);
        let config = await response.json();
        
        // Update settings
        const adminIds = document.getElementById('adminIds').value.split('\n')
            .map(id => id.trim()).filter(id => id);
        
        config.telegram = {
            ...config.telegram,
            bot_token: document.getElementById('botToken').value || config.telegram?.bot_token,
            admin_user_ids: adminIds,
            proxy_url: document.getElementById('proxyUrl').value || undefined
        };
        
        config.logging = {
            level: document.getElementById('logLevel').value,
            file: document.getElementById('logFile').value,
            console: true
        };
        
        config.retry = {
            max_attempts: parseInt(document.getElementById('maxAttempts').value),
            delay_seconds: parseInt(document.getElementById('delaySeconds').value)
        };
        
        const saveResponse = await fetch(`${API_BASE}/config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        
        const data = await saveResponse.json();
        if (data.success) {
            showToast('Settings saved successfully. Bot restarted.', 'success');
            setTimeout(() => updateStatus(), 2000);
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    } catch (error) {
        showToast('Error saving settings: ' + error.message, 'error');
    }
}

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Make functions global for onclick handlers
window.editMessage = editMessage;
window.deleteMessage = deleteMessage;
window.editSchedule = editSchedule;
window.deleteSchedule = deleteSchedule;
window.toggleSchedule = toggleSchedule;
window.editGroup = editGroup;
window.deleteGroup = deleteGroup;

