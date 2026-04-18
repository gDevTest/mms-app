/**
 * ASSOCIATION NDÉ - Management System v2.1
 * Full Integration: Firebase/SQL Backend + Complete Functional Logic
 */

// Global State Management
const state = {
    currentUser: null,
    currentPage: 'dashboard',
    currentSubPage: null,
    token: null,
    cache: {
        members: [],
        stats: {}
    }
};

// --- Page Configurations ---
/*
const pageConfigs = {
    'espace-membres': {
        title: 'Espace Membres',
        subMenus: [
            { id: 'myspace', label: 'Mon Profil', icon: 'fa-user-circle' },
            { id: 'mycontributions', label: 'Mes Contributions', icon: 'fa-history' }
        ]
    },
    'tresorerie': {
        title: 'Trésorerie',
        subMenus: [
            { id: 'inscriptions', label: 'Membres', icon: 'fa-users' },
            { id: 'contributions', label: 'contributions', icon: 'fa-money-bill-wave' },
            { id: 'cadeaux-mutuels', label: 'Cadeaux Mutuels', icon: 'fa-gift' },
            { id: 'depenses', label: 'Dépenses', icon: 'fa-receipt' }
        ]
    },
    'rpn-mgmt': {
        title: 'Solidarité RPN',
        subMenus: [
            { id: 'rpn-inscriptions', label: 'Adhérents RPN', icon: 'fa-id-card' },
            { id: 'rpn-deces', label: 'Paiement décès RPN', icon: 'fa-heart-broken' }
        ]
    },
    'secretariat': {
        title: 'Secrétariat',
        subMenus: [
            { id: 'secretariat', label: 'Procès-Verbaux', icon: 'fa-file-signature' },
            { id: 'presence-discipline', label: 'Présences', icon: 'fa-clipboard-check' }
        ]
    },
    'admin': {
        title: 'Administration',
        subMenus: [
            { id: 'users', label: 'Accès Système', icon: 'fa-user-shield' }
        ]
    }
};
*/

//Data Mapping
const PAGE_DEFINITIONS = {
    'members': {
        id: 'members', singular: 'Member', type: 'MEMBER',
        statsConfig: 'Registration: {reg} | Probation: {prob} | Active: {act} | Inactive: {inact}',
        headers: [
            { label: 'Reg. Date', key: 'submittedAt' },
            { label: 'Full Name', key: 'fullName' },
            { label: 'Gender', key: 'gender' },
            { label: 'City', key: 'city' },
            { label: 'Is RPN Mbr', key: 'isRpnMber' },
            { label: 'Status', key: 'status' },
            { label: 'Action', key: 'actions', type: 'ICONS', icons: ['view', 'edit', 'sync'] }
        ]
    },

    'contributions': {
        id: 'contributions', singular: 'Contribution', type: 'CONTRIBUTION',
        headers: [
            { label: 'Date', key: 'submittedAt' },
            { label: 'Fullname', key: 'fullName' }, // Requires JOIN with members
            { label: 'Adhesion Fees', key: 'adhesionFees' },
            { label: 'Function Fees', key: 'functionFees' },
            { label: 'Mutual Fees', key: 'mutualFunds' },
            { label: 'RPN Fees', key: 'rpnFees' },
            { label: 'RpnSponsor Fees', key: 'rpnSponsorFees' },
            { label: 'Epargne Obl.', key: 'mandatorySavings' },
            { label: 'Tontine Mois', key: 'monthlySavings' },
            { label: 'Penalties', key: 'penalties' },
            { label: 'Projects', key: 'projects' },
            { label: 'Subvention', key: 'subsidies' },
            { label: 'Transaction Ref', key: 'interacRef' },
            { label: 'Total', key: 'totalContribution' }
        ]
    },

    'rpn-gifts': {
        id: 'mutual-gifts', singular: 'Gift', type: 'GIFT', hasYearFilter: true,
        statsConfig: 'Sum of Gift Amount & Sum of Beneficiary Amt',
        headers: [
            { label: 'Declaration Date', key: 'declarationDate' },
            { label: 'Fullname', key: 'fullName' },
            { label: 'Gift Reason', key: 'giftReason' },
            { label: 'Gift Amount', key: 'giftAmount' },
            { label: 'Hold on Gift', key: 'holdOnGift' },
            { label: 'Contributors', key: 'contributorsCount' },
            { label: 'Contrib. per Mbr', key: 'amountPerContributor' },
            { label: 'Beneficiary Amt', key: 'finalGiftAmount' },
            { label: 'Comment', key: 'notes' },
            { label: 'Status', key: 'status', type: 'BADGE' }
        ]
    },

    'expenses': {
        id: 'expenses', singular: 'Expense', type: 'EXPENSE',
        headers: [
            { label: 'Expense Date', key: 'expenseDate' },
            { label: 'Expense Type', key: 'category' },
            { label: 'Expense ID', key: 'expenseId' },
            { label: 'Expense Amount', key: 'amount' },
            { label: 'Payment Method', key: 'paymentMethod' },
            { label: 'Purchaser', key: 'purchaserName' }, // Alias from JOIN users
            { label: 'Email', key: 'purchaserEmail' },   // Alias from JOIN users
            { label: 'Invoice Link', key: 'receiptUrl', type: 'LINK' },
            { label: 'Comment', key: 'description' }
        ]
    },

    'rpnMembers': {
        id: 'rpn-members', singular: 'RPN Member', type: 'RPN_MEMBER',
        statsConfig: 'Kingship: {king} | Registration: {reg} | Probation: {prob} | Active: {act} | Inactive: {inact}',
        headers: [
            { label: 'Registration Date', key: 'rpnRegisteredAt' },
            { label: 'Sponsor Name', key: 'sponsorName' },
            { label: 'Member Name', key: 'fullName' },
            { label: 'Activation Date', key: 'activationDate' },
            { label: 'Is Nde Mbr', key: 'isNdeOttGatMbr' },
            { label: 'Mbr Type', key: 'memberType' },
            { label: 'Status', key: 'status' },
            { label: 'Action', key: 'actions', type: 'ICONS', icons: ['view', 'edit', 'sync'] }
        ]
    },

    'rpn-deathPayments': {
        id: 'rpn-death-payments', singular: 'Death Payment', type: 'DEATH_PAYMENT', hasYearFilter: true,
        statsConfig: 'Total Req: {reqSum} | Total Fees: {feeSum} | Total Paid: {paidSum}',
        headers: [
            { label: 'Payment date', key: 'paymentDate' },
            { label: 'Deceased name', key: 'deceasedFullName' },
            { label: 'Declaration Date', key: 'declaredAt' },
            { label: 'Amount required', key: 'amountRequired' },
            { label: 'Payment deadline', key: 'paymentDeadline' },
            { label: 'Late payment Fees', key: 'latePaymentFees' },
            { label: 'Total amount Paid', key: 'totalAmountPaid' },
            { label: 'Contributors Count', key: 'contributorsCount' },
            { label: 'Amount Per Contributors', key: 'amountPerContributor' },
            { label: 'Status', key: 'status', type: 'PAID_BADGE' } // Custom renderer for "PAID" + icons
        ]
    },

    'secretary': {
        id: 'secretary', singular: 'Report', type: 'SECRETARY',
        headers: [
            { label: 'Date', key: 'eventDate' },
            { label: 'Session Type', key: 'eventType' },
            { label: 'Session address', key: 'eventLocation' },
            { label: 'Report By', key: 'submittedByName' }, // Alias from JOIN users
            { label: 'Action', key: 'actions', type: 'ICONS', icons: ['pdf-link', 'edit'] }
        ]
    },

    'attendance': {
        id: 'attendance', singular: 'Attendance Record', type: 'ATTENDANCE',
        headers: [
            { label: 'Date', key: 'eventDate' },
            { label: 'Event Type', key: 'eventType' },
            { label: 'Event Address', key: 'eventLocation' },
            { label: 'Presence Count', key: 'presenceCount' },
            { label: 'Lateness Count', key: 'latenessCount' },
            { label: 'Absence Count', key: 'absenceCount' },
            { label: 'Attendance Fine', key: 'totalFine' },
            { label: 'Action', key: 'actions', type: 'ICONS', icons: ['view'] }
        ]
    },

    'discipline': {
        id: 'discipline', singular: 'Discipline Record', type: 'DISCIPLINE',
        headers: [
            { label: 'Date', key: 'eventDate' },
            { label: 'Event Type', key: 'eventType' },
            { label: 'Event Address', key: 'eventLocation' },
            { label: 'Chattering Count', key: 'chatteringCount' },
            { label: 'Jump-Speak Count', key: 'interruptCount' },
            { label: 'Insult Count', key: 'insultCount' },
            { label: 'Diffamation Count', key: 'defamationCount' },
            { label: 'Fighting Count', key: 'fightingCount' },
            { label: 'Total Fine', key: 'totalFine' }
        ]
    }
};


// --- Core Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');

    if (savedToken && savedUser) {
        state.token = savedToken;
        state.currentUser = JSON.parse(savedUser);
        console.log("Session restored for:", state.currentUser.name);
        initAppUI();
    } else {
        // Only logout if we aren't already on the login page
        if (!document.getElementById('loginPage').classList.contains('hidden')) {
            logout();
        }
    }
});


function initAppUI() {
    const user = state.currentUser;
    if (!user) return logout();

    document.getElementById('loginPage').classList.add('hidden');
    const mainApp = document.getElementById('mainApp');
    mainApp.style.display = 'flex';
    mainApp.classList.remove('hidden');

    // 1. Update Name
    const userNameEl = document.getElementById('userName');
    if (userNameEl) {
        userNameEl.textContent = user.name || "Utilisateur";
    }

    // 2. Tab Visibility Logic
    const menuItems = document.querySelectorAll('.menu-item');
    
    menuItems.forEach(item => {
        const page = item.getAttribute('data-page');
        
        if (user.type === 'MEMBER') {
            // MEMBERS: Only see 'espace-membres'
            item.style.display = (page === 'espace-membres') ? 'flex' : 'none';
        } else {
            // STAFF/ADMIN: See everything EXCEPT 'espace-membres'
            if (page === 'espace-membres') {
                item.style.display = 'none';
            } else if (page === 'admin') {
                // Special check for Admin sub-role
                item.style.display = (user.role === 'ADMIN') ? 'flex' : 'none';
            } else {
                item.style.display = 'flex';
            }
        }
    });

    // 3. Landing Page Redirect
    if (user.type === 'MEMBER') {
        navigateTo('espace-membres');
    } else {
        navigateTo('dashboard');
    }
}


// --- Auth Handlers ---
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    console.log("Attempting login for:", email);

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();
        
        if (data.success) {
            console.log("Login successful, token received");
            state.token = data.token;
            state.currentUser = data.user;
            
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            initAppUI();
        } else {
            throw new Error(data.error || "Identifiants invalides");
        }
    } catch (error) {
        console.error("Login error:", error);
        alert('Échec de la connexion : ' + error.message);
    }
});


// --- NAVIGATION LOGIC ---

function setActiveMenu(pageId) {
    // 1. Remove the active class from every menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('menu-item-active');
    });

    // 2. Find the specific item for the current page and add the class
    const activeItem = document.querySelector(`.menu-item[data-page="${pageId}"]`);
    if (activeItem) {
        activeItem.classList.add('menu-item-active');
    }
}

//Navigation Mapping
async function navigateTo(pageId) {
    // 1. Visual Update
    setActiveMenu(pageId);
    state.currentPage = pageId;

    // 2. Security: Bounce members away from Staff-only pages
    if (state.currentUser.type === 'MEMBER' && pageId === 'dashboard') {
        // Assuming your member profile page ID is 'espace-membres'
        navigateTo('espace-membres'); 
        return;
    }

    // 3. Logic: Check if it's a Table Page or a Special Page
    const config = PAGE_DEFINITIONS[pageId];
    
    if (config) {
        // This handles Members, Contributions, Expenses, RPN, etc.
        await loadTablePage(pageId);
    } else {
        // Fallback for unique layouts that aren't just tables
        if (pageId === 'dashboard') loadDashboard();
        if (pageId === 'espace-membres') loadEspaceMembres();
        if (pageId === 'admin') loadAdminPanel();
    }

    // 4. Update Header Title
    updateTopNav();
}


function updateTopNav() {
    const config = pageConfigs[state.currentPage];
    const navBar = document.getElementById('topNavBar');
    const navLinks = document.getElementById('topNavLinks');

    if (!config || !config.subMenus.length) {
        navBar.classList.add('hidden');
        return;
    }

    navBar.classList.remove('hidden');
    navLinks.innerHTML = config.subMenus.map(menu => `
        <button onclick="loadSubPage('${menu.id}')" 
                class="px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap 
                ${state.currentSubPage === menu.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-600 hover:bg-gray-100'}">
            <i class="fas ${menu.icon} mr-2"></i>${menu.label}
        </button>
    `).join('');
}

// --- Dynamic View Loader ---
async function loadSubPage(subPageId) {
    state.currentSubPage = subPageId;
    updateTopNav();
    
    switch(subPageId) {
        case 'inscriptions': await loadInscriptions(); break;
        case 'contributions': await loadContributions(); break;
        case 'cadeaux-mutuels': await loadMutualGifts(); break;
        case 'depenses': await loadExpenses(); break;
        case 'users': await loadUsers(); break;
        case 'myspace': await loadMySpace(); break;
        case 'mycontributions': await loadMyContributions(); break;
        case 'rpn-inscriptions': await loadRpnInscriptions(); break;
        case 'rpn-deces': await loadRpnDeces(); break;
        case 'presence-discipline': await loadAttendance(); break;
        case 'secretariat': await loadSecretariat(); break;
        default: renderPage('<div class="text-center py-8">Chargement...</div>');
    }
}

// --- Specific Views ---

async function loadDashboard() {
    showLoading(); // Ensure this doesn't crash
    try {
        const stats = await fetchAPI('/api/dashboard/stats');
        console.log("📊 Stats received:", stats);

        // We use || 0 for everything to prevent 'undefined' crashes
        const html = `
            <div class="fade-in space-y-6">
                <div class="flex justify-between items-center">
                    <h1 class="text-2xl font-bold text-gray-800">Tableau de Bord</h1>
                    <span class="text-sm text-gray-500">${new Date().toLocaleDateString('fr-CA')}</span>
                </div>
                
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    ${createStatCard('Membres Actifs', stats.activeMembers || 0, 'fa-users', 'indigo')}
                    ${createStatCard('Total RPN', stats.totalRpn || 0, 'fa-shield-heart', 'purple')}
                    ${createStatCard('Fonds Mutuels', formatCurrency(stats.mutualFundsAvail || 0), 'fa-vault', 'green')}
                    ${createStatCard('Cadeaux Distribués', formatCurrency(stats.totalMutualGifts || 0), 'fa-gift', 'pink')}
                </div>

                <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h3 class="text-lg font-semibold mb-4">Activités Récentes</h3>
                    <p class="text-gray-500 italic text-sm">Aucune activité récente à afficher.</p>
                </div>
            </div>
        `;
        
        renderPage(html);
    } catch (err) {
        console.error("❌ Dashboard Render Crash:", err);
        renderError("Impossible de charger le tableau de bord. Vérifiez la console (F12).");
    }
}


// Generic function to load any table-based page
async function loadTablePage(pageId) {
    const config = PAGE_DEFINITIONS[pageId];
    if (!config) return;

    // 1. Render the Layout (Buttons, Search, Year Filter, Table Head)
    const html = `
        <div class="p-6 space-y-6">
            <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div class="flex gap-2">
                    <button onclick="openAddModal('${config.type}')" class="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700">
                        <i class="fas fa-plus mr-2"></i> Add ${config.singular}
                    </button>
                    <button onclick="exportCSV('${pageId}')" class="bg-white border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">
                        <i class="fas fa-download mr-2"></i> Export CSV
                    </button>
                </div>
                
                <div id="statsContainer" class="flex-1 flex justify-center text-sm font-bold text-gray-700">
                    </div>

                <div class="flex gap-2">
                    <input type="text" onkeyup="tableSearch(this.value)" placeholder="Search..." class="border rounded-lg px-4 py-2 w-64">
                    ${config.hasYearFilter ? `
                        <select onchange="filterYear(this.value)" class="border rounded-lg px-3 py-2">
                            <option value="2026">2026</option>
                            <option value="2025">2025</option>
                        </select>` : ''}
                </div>
            </div>

            <div class="bg-white rounded-xl shadow border overflow-hidden">
                <table class="w-full text-left text-sm" id="mainDataTable">
                    <thead class="bg-gray-50 border-b">
                        <tr>
                            ${config.headers.map(h => `
                                <th class="px-6 py-4 font-bold cursor-pointer hover:bg-gray-100" onclick="sortTable('${h.key}')">
                                    ${h.label} <i class="fas fa-sort text-gray-300 ml-1 text-xs"></i>
                                </th>
                            `).join('')}
                        </tr>
                    </thead>
                    <tbody id="tableBody"></tbody>
                </table>
                <div class="p-4 bg-gray-50 border-t flex justify-between items-center">
                    <span class="text-xs text-gray-500" id="rowCount">0 entries</span>
                    <select onchange="updatePagination(this.value)" class="border rounded px-2 py-1 text-xs">
                        <option value="25">25 per page</option>
                        <option value="50">50 per page</option>
                        <option value="100">100 per page</option>
                    </select>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('contentArea').innerHTML = html;
    
    // 2. Fetch Data
    await fetchDataAndPopulate(pageId, config);
}

async function loadInscriptions() {
    showLoading();
    try {
        const members = await fetchAPI('/api/members');
        const html = `
            <div class="fade-in">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-xl font-bold">Registre des Membres</h2>
                    <button onclick="showAddMemberModal()" class="bg-indigo-600 text-white px-4 py-2 rounded-lg"> Nouveau </button>
                </div>
                <div class="table-container shadow-sm border border-gray-100">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">RPN ID</th>
                                <th class="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Nom</th>
                                <th class="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Ville</th>
                                <th class="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Statut</th>
                                <th class="px-6 py-4 text-xs font-semibold text-gray-500 uppercase text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y">
                            ${members.map(m => `
                                <tr>
                                    <td class="px-6 py-4 text-sm font-mono text-indigo-600">${m.member_id || m.rpnId}</td>
                                    <td class="px-6 py-4 text-sm font-medium">${m.fullName}</td>
                                    <td class="px-6 py-4 text-sm">${m.city || '-'}</td>
                                    <td class="px-6 py-4"><span class="badge badge-${m.status.toLowerCase()}">${m.status}</span></td>
                                    <td class="px-6 py-4 text-right">
                                        <button onclick="editMember('${m.id}')" class="text-indigo-600 px-2"><i class="fas fa-edit"></i></button>
                                        <button onclick="toggleMemberStatus('${m.id}', '${m.status}')" class="text-red-600"><i class="fas fa-power-off"></i></button>
                                    </td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
        renderPage(html);
    } catch (err) { renderError("Erreur membres."); }
}

async function loadContributions() {
    showLoading();
    try {
        const contributions = await fetchAPI('/api/contributions');
        const html = `
            <div class="fade-in">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-xl font-bold">Versements & Cotisations</h2>
                    <button onclick="showAddContributionModal()" class="bg-green-600 text-white px-4 py-2 rounded-lg"> Ajouter </button>
                </div>
                <div class="table-container shadow-sm">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Membre</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mutuel</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">RPN</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y">
                            ${contributions.map(c => `
                                <tr>
                                    <td class="px-4 py-3 text-sm">${c.contribution_date}</td>
                                    <td class="px-4 py-3 text-sm font-medium">${c.member_name}</td>
                                    <td class="px-4 py-3 text-sm">${formatCurrency(c.mutual_funds)}</td>
                                    <td class="px-4 py-3 text-sm">${formatCurrency(c.rpn_fees)}</td>
                                    <td class="px-4 py-3 text-sm font-bold">${formatCurrency(c.function_fees + c.mutual_funds + c.rpn_fees)}</td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
        renderPage(html);
    } catch (err) { renderError("Erreur contributions."); }
}

// --- Ported Loaders from Initial Version ---

async function loadMutualGifts() {
    showLoading();
    try {
        const gifts = await fetchAPI('/api/mutual-gifts');
        renderPage(`
            <div class="fade-in">
                <h2 class="text-xl font-bold mb-6">Cadeaux Mutuels</h2>
                <div class="table-container shadow-sm">
                    <table class="w-full">
                        <thead class="bg-gray-50"><tr><th class="px-4 py-3 text-left">Date</th><th class="px-4 py-3 text-left">Membre</th><th class="px-4 py-3 text-left">Montant</th></tr></thead>
                        <tbody class="divide-y">
                            ${gifts.map(g => `<tr><td class="px-4 py-3 text-sm">${g.gift_date}</td><td class="px-4 py-3 text-sm">${g.member_name}</td><td class="px-4 py-3 text-sm font-bold">${formatCurrency(g.amount)}</td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`);
    } catch (e) { renderError("Erreur cadeaux."); }
}

async function loadUsers() {
    showLoading();
    try {
        const users = await fetchAPI('/api/users');
        renderPage(`
            <div class="fade-in">
                <h2 class="text-xl font-bold mb-6">Gestion des Accès</h2>
                <div class="table-container shadow-sm">
                    <table class="w-full">
                        <tbody class="divide-y">
                            ${users.map(u => `<tr><td class="px-6 py-4">${u.fullName}</td><td class="px-6 py-4"><span class="text-xs bg-gray-100 px-2 py-1 rounded">${u.role}</span></td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`);
    } catch (e) { renderError("Erreur utilisateurs."); }
}

// --- Placeholder Logic for Other Subpages ---
async function loadMySpace() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Mon Profil</h3><p>Détails du membre...</p></div>'); }
async function loadMyContributions() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Historique Personnel</h3></div>'); }
async function loadRpnInscriptions() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Gestion Adhérents RPN</h3></div>'); }
async function loadRpnDeces() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Traitement Sinistres</h3></div>'); }
async function loadAttendance() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Feuille de Présence</h3></div>'); }
async function loadSecretariat() { renderPage('<div class="p-6 bg-white rounded-lg shadow"><h3>Archives Secrétariat</h3></div>'); }

// --- Shared Utilities ---

async function fetchAPI(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`, // This MUST match the authenticate middleware
        ...options.headers
    };

    try {
        const response = await fetch(endpoint, { ...options, headers });
        
        if (response.status === 401) {
            console.warn("Unauthorized request (401). Redirecting to login...");
            logout(); 
            throw new Error("Session expirée");
        }

        const data = await response.json();
        return data;
    } catch (err) {
        console.error(`API Error (${endpoint}):`, err);
        throw err;
    }
}

function createStatCard(label, value, icon, color) {
    const colorClasses = {
        indigo: 'bg-indigo-100 text-indigo-600',
        purple: 'bg-purple-100 text-purple-600',
        green: 'bg-green-100 text-green-600',
        pink: 'bg-pink-100 text-pink-600'
    };
    return `
        <div class="bg-white rounded-xl shadow-md p-6 border-l-4 border-${color}-500">
            <div class="flex items-center justify-between">
                <div>
                    <p class="text-gray-500 text-xs uppercase tracking-wider">${label}</p>
                    <p class="text-2xl font-bold text-gray-800">${value}</p>
                </div>
                <div class="p-3 ${colorClasses[color]} rounded-full"><i class="fas ${icon} text-xl"></i></div>
            </div>
        </div>`;
}

function formatCurrency(num) {
    return new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(num);
}

function renderPage(html) { document.getElementById('pageContent').innerHTML = html; }

function showLoading() {
    renderPage('<div class="flex flex-col items-center justify-center h-64"><div class="spinner mb-4"></div><p class="text-gray-400 animate-pulse">Chargement...</p></div>');
}

function renderError(msg) {
    renderPage(`<div class="bg-red-50 border-l-4 border-red-500 p-4 text-red-700 font-medium">${msg}</div>`);
}

function logout() {
    localStorage.clear();
    state.token = null;
    state.currentUser = null;
    document.getElementById('loginPage').classList.remove('hidden');
    document.getElementById('mainApp').classList.add('hidden');
}

//Render Tables
function renderTablePage(config) {
    const statsHtml = config.statsConfig ? `
    <div id="tableStats" class="flex flex-wrap gap-2 mb-4">
        </div>
    ` : '';

    const html = `
        <div class="fade-in space-y-6">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div class="flex items-center space-x-2">
                    <button onclick="showAddModal('${config.type}')" class="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition">
                        <i class="fas fa-plus mr-2"></i> Add ${config.singular}
                    </button>
                    <button onclick="exportToCSV('${config.id}')" class="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition">
                        <i class="fas fa-download mr-2"></i> Export CSV
                    </button>
                </div>

                <div id="tableCounters" class="flex space-x-4 text-sm font-semibold text-gray-600 bg-gray-100 px-4 py-2 rounded-full">
                    ${config.counters || 'Chargement des stats...'}
                </div>

                <div class="flex items-center space-x-2">
                    <div class="relative">
                        <i class="fas fa-search absolute left-3 top-3 text-gray-400"></i>
                        <input type="text" onkeyup="filterTable(this.value)" placeholder="Search..." 
                               class="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none w-64">
                    </div>
                    ${config.hasYearFilter ? `
                        <select onchange="filterByYear(this.value)" class="border border-gray-300 rounded-lg px-3 py-2 outline-none">
                            <option value="2026">2026</option>
                            <option value="2025">2025</option>
                        </select>
                    ` : ''}
                </div>
            </div>

            <div class="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="mms-table w-full text-left text-sm">
                        <thead class="bg-gray-50 border-b border-gray-200">
                            <tr>
                                ${config.headers.map(h => `
                                    <th class="px-6 py-4 font-bold text-gray-700 sortable-header" onclick="sortTable('${h.key}')">
                                        ${h.label} <i class="fas fa-sort ml-1 text-gray-300"></i>
                                    </th>
                                `).join('')}
                                <th class="px-6 py-4 font-bold text-gray-700 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="tableBody" class="divide-y divide-gray-100">
                            </tbody>
                    </table>
                </div>
                
                <div class="bg-gray-50 px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                    <span class="text-gray-500">Showing 1 to 25 of 1,240 entries</span>
                    <select onchange="updatePagination(this.value)" class="border border-gray-300 rounded px-2 py-1 outline-none">
                        <option value="25">25</option>
                        <option value="50">50</option>
                        <option value="100">100</option>
                        <option value="200">200</option>
                    </select>
                </div>
            </div>
        </div>
    `;
    renderPage(html);
}

//Sorting & Formating
function formatCell(value, key) {
    if (value === null || value === undefined) return '-';

    // 1. Currency & Financials (Matches 'total', 'fees', 'amt', 'savings', etc.)
    const currencyKeys = ['amount', 'fees', 'total', 'fine', 'savings', 'contribution', 'amt'];
    const isCurrency = currencyKeys.some(k => key.toLowerCase().includes(k));

    if (isCurrency) {
        const num = parseFloat(value) || 0;
        const formatted = new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(num);
        // Requirement: Red color for negative amounts
        return num < 0 ? `<span class="text-red-600 font-bold">${formatted}</span>` : formatted;
    }

    // 2. Status Badges with specific styling
    if (key.toLowerCase() === 'status') {
        const val = String(value).toUpperCase();
        if (val === 'PAID') {
            return `<span class="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-bold"><i class="fas fa-check-circle mr-1"></i>PAID</span>`;
        }
        if (val === 'ACTIVE') {
            return `<span class="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs font-bold">ACTIVE</span>`;
        }
        if (val === 'PROBATION') {
            return `<span class="bg-amber-100 text-amber-700 px-2 py-1 rounded-full text-xs font-bold">PROBATION</span>`;
        }
        return `<span class="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-bold">${val}</span>`;
    }

    // 3. Action Icons (View, Edit, Sync)
    if (key === 'actions' || key === 'action') {
        return `
            <div class="flex space-x-3 justify-end">
                <button onclick="handleAction('view', this)" class="text-gray-400 hover:text-indigo-600 transition" title="Voir"><i class="fas fa-eye"></i></button>
                <button onclick="handleAction('edit', this)" class="text-gray-400 hover:text-amber-600 transition" title="Modifier"><i class="fas fa-edit"></i></button>
                <button onclick="handleAction('sync', this)" class="text-gray-400 hover:text-blue-600 transition" title="Changer Statut"><i class="fas fa-sync-alt"></i></button>
            </div>
        `;
    }

    // 4. Date Formatting (Handles 'date', 'at', 'deadline')
    if (key.toLowerCase().includes('date') || key.toLowerCase().includes('at') || key.toLowerCase().includes('deadline')) {
        try {
            return new Date(value).toLocaleDateString('fr-CA');
        } catch (e) {
            return value;
        }
    }

    return value;
}


//Format Tables
function formatTableCell(value, key) {
    // 1. Handle Currency and Negative numbers
    if (typeof value === 'number' && (key.toLowerCase().includes('amt') || key.toLowerCase().includes('fees') || key.toLowerCase().includes('total'))) {
        const formatted = formatCurrency(value);
        return value < 0 ? `<span class="text-negative">${formatted}</span>` : formatted;
    }

    // 2. Handle PAID status
    if (value === 'PAID') {
        return `<span class="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">
                    <i class="fas fa-check-circle mr-1"></i> PAID
                </span>`;
    }

    // 3. Handle Icons for Action columns
    if (key === 'action') {
        return `
            <div class="flex justify-end space-x-3 text-gray-400">
                <button title="View" class="hover:text-indigo-600"><i class="fas fa-eye"></i></button>
                <button title="Edit" class="hover:text-amber-600"><i class="fas fa-edit"></i></button>
                <button title="Toggle Status" class="hover:text-blue-600"><i class="fas fa-sync"></i></button>
            </div>
        `;
    }

    return value;
}



// Modal Toggle Helpers
function showForgotPassword() { document.getElementById('forgotPasswordModal').classList.replace('hidden', 'flex'); }
function closeForgotPassword() { document.getElementById('forgotPasswordModal').classList.replace('flex', 'hidden'); }

// Placeholder UI triggers
function showAddMemberModal() { alert('Ouverture du formulaire Membre...'); }
function showAddContributionModal() { alert('Ouverture du formulaire Cotisation...'); }
function toggleMemberStatus(id, current) { alert(`Changement de statut pour ID: ${id}`); }