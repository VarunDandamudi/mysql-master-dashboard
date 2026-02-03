const API = {
    connect: (creds) => fetch('/api/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(creds) }).then(r => r.json()),
    init: () => fetch('/api/init', { method: 'POST' }).then(r => r.json()),
    query: (sql) => fetch('/api/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sql }) }).then(r => r.json()),
    tables: () => fetch('/api/tables').then(r => r.json()),
    runProcedure: (data) => fetch('/api/procedure-demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),
};

// UI State
const views = ['settings', 'dashboard', 'query', 'tables', 'labs'];
let currentView = 'settings';

function switchView(viewName) {
    views.forEach(v => {
        document.getElementById(`view-${v}`).classList.add('hidden');
        const navItem = document.querySelector(`.nav-item[data-view="${v}"]`);
        if (navItem) navItem.classList.remove('active');
    });

    document.getElementById(`view-${viewName}`).classList.remove('hidden');
    const newNavItem = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (newNavItem) newNavItem.classList.add('active');
    currentView = viewName;
}

// Render Table
function renderTable(containerId, data, meta) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    container.classList.remove('hidden');

    if (!data || data.length === 0) {
        container.innerHTML = '<div class="text-muted" style="padding:1rem;">No results found or empty set.</div>';
        return;
    }

    if (data.error) {
        container.innerHTML = `<div class="text-danger" style="padding:1rem;">Error: ${data.error}</div>`;
        return;
    }

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const tbody = document.createElement('tbody');

    // Headers
    const keys = Object.keys(data[0]);
    const trHead = document.createElement('tr');
    keys.forEach(k => {
        const th = document.createElement('th');
        th.textContent = k;
        trHead.appendChild(th);
    });
    thead.appendChild(trHead);

    // Rows
    data.forEach(row => {
        const tr = document.createElement('tr');
        keys.forEach(k => {
            const td = document.createElement('td');
            const val = row[k];
            td.textContent = (val === null) ? 'NULL' : (typeof val === 'object' ? JSON.stringify(val) : val);
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });

    table.appendChild(thead);
    table.appendChild(tbody);
    container.appendChild(table);
}

// --- Event Listeners ---

// Navigation
document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', () => {
        // Prevent navigating if not connected (unless going to settings)
        if (document.getElementById('conn-text').textContent === 'Disconnected' && el.dataset.view !== 'settings') {
            alert('Please connect to the database first.');
            switchView('settings');
            return;
        }
        switchView(el.dataset.view);
        if (el.dataset.view === 'tables') loadTableList();
    });
});

// Connect
document.getElementById('connect-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());

    try {
        const res = await API.connect(data);
        if (res.success) {
            document.getElementById('conn-indicator').className = 'status-indicator status-connected';
            document.getElementById('conn-text').textContent = 'Connected';
            alert('Connected! Please Initialize Database if this is the first run.');
            switchView('dashboard');
            loadTableList();
        } else {
            alert('Connection Failed: ' + (res.error || 'Unknown error'));
        }
    } catch (err) {
        alert('Err: ' + err.message);
    }
});

// Seed
document.getElementById('btn-seed').addEventListener('click', async () => {
    if (!confirm('This will DROP and RE-CREATE the database. Continue?')) return;
    const res = await API.init();
    if (res.error) alert('Error: ' + res.error);
    else alert(res.message);
});

// Query
document.getElementById('btn-run-query').addEventListener('click', async () => {
    const sql = document.getElementById('sql-editor').value;
    const res = await API.query(sql);
    if (res.error) renderTable('query-results', { error: res.error });
    else renderTable('query-results', res.results);
});

// Tables List
async function loadTableList() {
    const res = await API.tables();
    if (res.error) return;
    const sel = document.getElementById('table-select');
    sel.innerHTML = '<option>Select a table...</option>';
    res.forEach(row => {
        const name = Object.values(row)[0];
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        sel.appendChild(opt);
    });
}

document.getElementById('btn-load-table').addEventListener('click', async () => {
    const table = document.getElementById('table-select').value;
    if (!table || table.includes('Select')) return;
    const res = await API.query(`SELECT * FROM ${table} LIMIT 100`);
    renderTable('table-results-container', res.results || []);
});

// Labs: Transaction
document.getElementById('btn-run-tx').addEventListener('click', async () => {
    const data = {
        customerId: document.getElementById('tx-cust-id').value,
        productId: document.getElementById('tx-prod-id').value,
        qty: document.getElementById('tx-qty').value
    };

    const container = document.getElementById('tx-result');
    container.innerHTML = 'Running...';

    const res = await API.runProcedure(data);
    if (res.error) {
        container.innerHTML = `<span class="text-danger">${res.error}</span>`;
    } else {
        container.innerHTML = `<span class="text-success">${res.message}</span>`;
    }
});

// Labs: Audit View
document.getElementById('btn-view-audit').addEventListener('click', async () => {
    const res = await API.query("SELECT * FROM audit_logs ORDER BY timestamp DESC");
    renderTable('audit-results', res.results || []);
});

// Labs: View Summary
document.getElementById('btn-view-summary').addEventListener('click', async () => {
    const res = await API.query("SELECT * FROM order_summary");
    renderTable('view-results', res.results || []);
});
