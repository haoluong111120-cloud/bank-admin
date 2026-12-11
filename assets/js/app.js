/* ==========================================================================
   Trang Quản Trị Ngân Hàng — điều hướng, bảng dữ liệu, hộp thoại.
   Chạy trực tiếp trên trình duyệt, không cần bước build.
   ========================================================================== */
(function () {
    'use strict';

    const {
        ROWS_PER_PAGE = 7,
        formatNumber,
        CUSTOMERS,
        CUSTOMER_MAP,
        TRANSACTIONS,
        removeCustomer,
        nextCustomerId,
        addCustomer,
        nextTransactionId,
        addTransaction
    } = window.BankData || {};

    if (!window.BankData) {
        console.error('Không tải được dữ liệu ứng dụng (assets/js/data.js).');
        return;
    }

    const SIMULATED_DELAY = 900;   // Độ trễ giả lập khi truy vấn dữ liệu (ms)
    const SEARCH_DEBOUNCE = 300;   // Chờ người dùng ngừng gõ (ms)
    const ICON_ATTRS = { width: 20, height: 20, 'stroke-width': 2 };

    const TONE_CLASS = {
        green: 'text-green-600',
        red: 'text-red-600',
        amber: 'text-yellow-600',
        gray: 'text-gray-500',
        blue: 'text-blue-600'
    };

    const EMPHASIS_CLASS = {
        bold: 'font-bold',
        semibold: 'font-semibold',
        medium: 'font-medium'
    };

    /* ----------------------------------------------------------------------
       Trạng thái & phần tử DOM
       ---------------------------------------------------------------------- */

    const state = {
        page: 'tong_quan',
        customerResults: CUSTOMERS,
        customerPage: 1,
        transactionResults: TRANSACTIONS,
        transactionPage: 1
    };

    /** Dữ liệu mô phỏng cho trang Quảng cáo và Yêu cầu. */
    const AD_CAMPAIGNS = [
        { id: 'QC001', name: 'Ưu đãi thẻ tín dụng', channel: 'Facebook', budget: '120,000,000 VND', impressions: '520,000', clicks: '18,200', ctr: '3.5%', active: true },
        { id: 'QC002', name: 'Tiết kiệm lãi suất cao', channel: 'Google Ads', budget: '85,000,000 VND', impressions: '310,000', clicks: '9,300', ctr: '3.0%', active: true },
        { id: 'QC003', name: 'Vay mua nhà ưu đãi', channel: 'TikTok', budget: '60,000,000 VND', impressions: '240,000', clicks: '12,000', ctr: '5.0%', active: false }
    ];

    const REQUESTS = [
        { id: 'YC001', customer: 'Nguyễn Minh Phụng', type: 'Nâng hạn mức giao dịch', date: '11/12/2026', status: 'Chờ duyệt' },
        { id: 'YC002', customer: 'Đỗ Công Bằng', type: 'Mở thẻ tín dụng', date: '10/12/2026', status: 'Chờ duyệt' },
        { id: 'YC003', customer: 'Phạm Bích Ngọc', type: 'Cập nhật sinh trắc học', date: '09/12/2026', status: 'Đã duyệt' },
        { id: 'YC004', customer: 'Lê Thị Hiền', type: 'Đóng tài khoản', date: '08/12/2026', status: 'Từ chối' },
        { id: 'YC005', customer: 'Nguyễn Văn Chung', type: 'Thay đổi thông tin liên hệ', date: '07/12/2026', status: 'Chờ duyệt' }
    ];

    let revenueChart = null;
    let reportCharts = [];
    let lastFocusedElement = null;
    let confirmCancelHandler = null;
    let customerSearchTimer = 0;
    let customerSearchToken = 0;
    let transactionFilterTimer = 0;

    const dom = {
        sidebar: document.getElementById('sidebar'),
        sidebarOverlay: document.getElementById('sidebar-overlay'),
        sidebarClose: document.getElementById('sidebar-close'),
        menuToggle: document.getElementById('menu-toggle'),
        contentArea: document.getElementById('content-area'),
        pageTitle: document.getElementById('page-title'),
        lockScreen: document.getElementById('lockScreen'),
        toastRoot: document.getElementById('toast-root')
    };

    /* ----------------------------------------------------------------------
       Tiện ích
       ---------------------------------------------------------------------- */

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    /** Chuyển các thẻ <i data-lucide> thành SVG và gỡ thuộc tính để lần sau không xử lý lại. */
    function renderIcons() {
        if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
        try {
            window.lucide.createIcons({ attrs: ICON_ATTRS });
            document.querySelectorAll('svg[data-lucide]').forEach((svg) => {
                svg.removeAttribute('data-lucide');
            });
        } catch (error) {
            console.warn('Không thể hiển thị biểu tượng:', error);
        }
    }

    function debounce(fn, wait) {
        let timer = 0;
        return function debounced(...args) {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => fn.apply(this, args), wait);
        };
    }

    function showOverlay(id) {
        const element = document.getElementById(id);
        if (element) element.classList.remove('hidden');
    }

    function hideOverlay(id) {
        const element = document.getElementById(id);
        if (element) element.classList.add('hidden');
    }

    /* ----------------------------------------------------------------------
       Thông báo nổi (toast)
       ---------------------------------------------------------------------- */

    function toast(message, type = 'success') {
        const iconName = type === 'error' ? 'circle-alert' : (type === 'info' ? 'info' : 'circle-check');
        const element = document.createElement('div');
        element.className = 'toast' + (type === 'error' ? ' toast--error' : '') + (type === 'info' ? ' toast--info' : '');
        element.setAttribute('role', 'status');
        element.innerHTML = `
            <i data-lucide="${iconName}" class="w-4 h-4 ${type === 'error' ? 'text-red-600' : (type === 'info' ? 'text-blue-600' : 'text-green-600')}"></i>
            <span class="leading-snug">${escapeHtml(message)}</span>
        `;
        dom.toastRoot.appendChild(element);
        renderIcons();

        window.setTimeout(() => {
            element.classList.add('is-leaving');
            element.addEventListener('animationend', () => element.remove(), { once: true });
            window.setTimeout(() => element.remove(), 400);
        }, 3200);
    }

    /* ----------------------------------------------------------------------
       Đồng bộ dữ liệu
       ---------------------------------------------------------------------- */

    function pushSync(action) {
        if (!window.BankSync) return;
        action().catch((error) => toast(`Đồng bộ thất bại: ${error.message}`, 'error'));
    }

    function formatSyncTime(value) {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleString('vi-VN');
    }

    function updateSyncStatus() {
        const statusEl = document.getElementById('syncStatus');
        if (!statusEl || !window.BankSync) return;

        const updatedAt = formatSyncTime(window.BankSync.getState().updatedAt);
        statusEl.textContent = updatedAt
            ? `Đã kết nối Supabase · cập nhật ${updatedAt}`
            : 'Đã kết nối Supabase';
    }

    function openSyncModal() {
        updateSyncStatus();
        openModal('syncModal');
    }

    async function handlePullSync() {
        if (!window.BankSync) return;
        try {
            await window.BankSync.readFile();
            window.BankSync.apply(window.BankData);
            updateSyncStatus();
            closeModal('syncModal');
            renderPage(state.page);
            toast('Đã tải dữ liệu mới nhất.');
        } catch (error) {
            toast(`Không tải được dữ liệu: ${error.message}`, 'error');
        }
    }

    /* ----------------------------------------------------------------------
       Hộp thoại (modal)
       ---------------------------------------------------------------------- */

    function openModal(id) {
        const modal = document.getElementById(id);
        if (!modal || !modal.classList.contains('hidden')) return;

        if (document.querySelectorAll('.modal-overlay:not(.hidden)').length === 0) {
            lastFocusedElement = document.activeElement;
            document.body.classList.add('modal-open');
        }

        modal.classList.remove('hidden');
        modal.setAttribute('aria-hidden', 'false');

        const focusTarget = modal.querySelector('[data-close-modal]') || modal.querySelector('button');
        if (focusTarget) {
            window.setTimeout(() => focusTarget.focus(), 30);
        }
    }

    function closeModal(id) {
        const modal = document.getElementById(id);
        if (!modal || modal.classList.contains('hidden')) return;

        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');

        if (document.querySelectorAll('.modal-overlay:not(.hidden)').length === 0) {
            document.body.classList.remove('modal-open');
            if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
                lastFocusedElement.focus();
            }
        }
    }

    function closeTopModal() {
        const openModals = Array.from(document.querySelectorAll('.modal-overlay:not(.hidden)'));
        const top = openModals[openModals.length - 1];
        if (!top) return;

        if (top.id === 'confirmModal' && confirmCancelHandler) {
            confirmCancelHandler();
            return;
        }
        closeModal(top.id);
    }

    /** Đóng mọi hộp thoại (dùng khi chuyển trang). */
    function closeAllModals() {
        if (confirmCancelHandler) confirmCancelHandler();
        document.querySelectorAll('.modal-overlay:not(.hidden)').forEach((modal) => {
            closeModal(modal.id);
        });
    }

    /** Hộp thoại xác nhận dạng Promise<boolean>. */
    function askConfirm(options) {
        const modal = document.getElementById('confirmModal');
        const okButton = document.getElementById('confirmOk');
        const cancelButton = document.getElementById('confirmCancel');
        const iconWrap = document.getElementById('confirmIconWrap');

        if (!modal || !okButton || !cancelButton || !iconWrap) {
            return Promise.resolve(window.confirm(options.message || 'Xác nhận?'));
        }

        document.getElementById('confirmTitle').textContent = options.title || 'Xác nhận';
        document.getElementById('confirmMessage').textContent = options.message || '';
        okButton.textContent = options.confirmLabel || 'Xác nhận';

        const isDanger = options.tone !== 'primary';
        okButton.className = isDanger
            ? 'bg-red-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-red-700 transition'
            : 'bg-blue-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 transition';
        iconWrap.className = isDanger
            ? 'p-2 bg-red-50 text-red-600 rounded-full shrink-0'
            : 'p-2 bg-blue-50 text-blue-600 rounded-full shrink-0';
        iconWrap.innerHTML = `<i data-lucide="${options.icon || 'trash-2'}"></i>`;
        renderIcons();

        return new Promise((resolve) => {
            const finish = (result) => {
                confirmCancelHandler = null;
                okButton.onclick = null;
                cancelButton.onclick = null;
                closeModal('confirmModal');
                resolve(result);
            };

            confirmCancelHandler = () => finish(false);
            okButton.onclick = () => finish(true);
            cancelButton.onclick = () => finish(false);
            openModal('confirmModal');
        });
    }

    /* ----------------------------------------------------------------------
       Thành phần HTML dùng lại
       ---------------------------------------------------------------------- */

    function createStatCard(title, value, icon, color, footer, unit) {
        const palette = {
            blue: { iconBg: 'bg-blue-100', text: 'text-blue-500', border: 'border-blue-500' },
            green: { iconBg: 'bg-green-100', text: 'text-green-500', border: 'border-green-500' },
            orange: { iconBg: 'bg-orange-100', text: 'text-orange-500', border: 'border-orange-500' },
            teal: { iconBg: 'bg-teal-100', text: 'text-teal-500', border: 'border-teal-500' },
            red: { iconBg: 'bg-red-100', text: 'text-red-500', border: 'border-red-500' }
        };
        const tone = palette[color] || palette.blue;
        const unitHtml = unit ? ` <span class="text-base font-semibold text-gray-500">${escapeHtml(unit)}</span>` : '';

        return `
            <div class="bg-white p-6 card-shadow border-l-4 ${tone.border} rounded-lg">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-sm font-medium text-gray-500">${escapeHtml(title)}</h3>
                    <div class="p-2 ${tone.iconBg} ${tone.text} rounded-full">
                        <i data-lucide="${icon}"></i>
                    </div>
                </div>
                <p class="text-3xl font-bold text-gray-900">${escapeHtml(value)}${unitHtml}</p>
                <p class="text-xs mt-2 text-gray-500">${escapeHtml(footer)}</p>
            </div>
        `;
    }

    function createTransactionItem(name, type, amount, color) {
        const amountClass = color === 'red' ? 'text-red-600' : 'text-green-600';
        const icon = color === 'red' ? 'arrow-up-right' : 'arrow-down-left';

        return `
            <li class="flex justify-between items-center gap-3 py-2 border-b last:border-b-0">
                <div class="flex items-center min-w-0">
                    <div class="p-2 bg-gray-100 mr-3 text-gray-600 rounded-full shrink-0">
                        <i data-lucide="${icon}" class="w-4 h-4"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="font-medium text-gray-800 truncate" title="${escapeHtml(name)}">${escapeHtml(name)}</p>
                        <p class="text-xs text-gray-500">${escapeHtml(type)}</p>
                    </div>
                </div>
                <span class="${amountClass} font-semibold whitespace-nowrap">${escapeHtml(amount)}</span>
            </li>
        `;
    }

    function createTableHeader(title) {
        return `<th scope="col" class="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">${escapeHtml(title)}</th>`;
    }

    function emptyTableRow(columns, message) {
        return `<tr><td colspan="${columns}" class="px-3 py-10 text-center text-gray-500 text-lg">${escapeHtml(message)}</td></tr>`;
    }

    const BADGE_STYLES = {
        'Hoạt động': 'bg-green-100 text-green-800',
        'Đang chạy': 'bg-green-100 text-green-800',
        'Đã duyệt': 'bg-green-100 text-green-800',
        'Phiên hiện tại': 'bg-green-100 text-green-800',
        'Tạm khóa': 'bg-red-100 text-red-800',
        'Tạm dừng': 'bg-red-100 text-red-800',
        'Từ chối': 'bg-red-100 text-red-800',
        'Chờ duyệt': 'bg-yellow-100 text-yellow-800',
        'Đã kết thúc': 'bg-gray-100 text-gray-700'
    };

    function badge(text) {
        const style = BADGE_STYLES[text] || 'bg-gray-100 text-gray-700';
        return `<span class="px-2 inline-flex text-xs leading-5 font-semibold ${style} rounded-full">${escapeHtml(text)}</span>`;
    }

    function infoRow(label, value) {
        return `
            <div class="flex justify-between gap-3">
                <dt class="text-gray-500 shrink-0">${escapeHtml(label)}</dt>
                <dd class="font-medium text-gray-800 text-right break-all">${escapeHtml(value)}</dd>
            </div>
        `;
    }

    function securityRow(title, subtitle, status) {
        return `
            <li class="flex items-center justify-between gap-4 py-3">
                <div class="min-w-0">
                    <p class="font-medium text-gray-800">${escapeHtml(title)}</p>
                    <p class="text-xs text-gray-500">${escapeHtml(subtitle)}</p>
                </div>
                <span class="shrink-0 text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">${escapeHtml(status)}</span>
            </li>
        `;
    }

    function settingField(label, id, value, type = 'text') {
        return `
            <div>
                <label for="${id}" class="block text-sm font-medium text-gray-700 mb-1">${escapeHtml(label)}</label>
                <input id="${id}" type="${type}" value="${escapeHtml(value)}"
                       class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Biểu đồ
       ---------------------------------------------------------------------- */

    function initRevenueChart() {
        const canvas = document.getElementById('revenueChart');
        if (!canvas || typeof window.Chart === 'undefined') return;

        if (revenueChart) {
            revenueChart.destroy();
            revenueChart = null;
        }

        revenueChart = new window.Chart(canvas, {
            type: 'bar',
            data: {
                labels: ['Tín dụng cá nhân & SME', 'Tín dụng doanh nghiệp', 'Tiền gửi khách hàng'],
                datasets: [{
                    label: 'Nghìn tỷ đồng',
                    data: [419.0, 542.4, 692.1],
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.85)',
                        'rgba(99, 102, 241, 0.85)',
                        'rgba(16, 185, 129, 0.85)'
                    ],
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context) => `${context.parsed.y.toLocaleString('vi-VN')} nghìn tỷ đồng`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Nghìn tỷ đồng',
                            font: { family: 'Inter', weight: 'bold' }
                        }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }

    /* ----------------------------------------------------------------------
       Trang: Tổng quan
       ---------------------------------------------------------------------- */

    function dashboardPage() {
        return `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                ${createStatCard('Tổng Số Khách Hàng', '19,1', 'users', 'blue', '+1,8 triệu KH cá nhân mới · 65,3% từ kênh số', 'triệu')}
                ${createStatCard('Dư Nợ Tín Dụng', '961,4', 'hand-coins', 'green', 'Cá nhân & SME 419,0 · Doanh nghiệp 542,4', 'nghìn tỷ')}
                ${createStatCard('Tiền Gửi Khách Hàng', '692,1', 'piggy-bank', 'orange', '+8,4% so với cùng kỳ · CASA 35,5%', 'nghìn tỷ')}
                ${createStatCard('Tổng Tài Sản', '1,3', 'landmark', 'teal', '+16,7% so với cùng kỳ', 'triệu tỷ')}
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 bg-white p-6 card-shadow rounded-lg">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Cơ Cấu Tín Dụng &amp; Tiền Gửi (9 Tháng 2026)</h2>
                    <div class="h-64">
                        <canvas id="revenueChart" aria-label="Biểu đồ cơ cấu tín dụng và tiền gửi" role="img"></canvas>
                    </div>
                    <p class="text-sm text-gray-500 mt-4">
                        Đơn vị: nghìn tỷ đồng. Dư nợ tín dụng bao gồm trái phiếu doanh nghiệp; cho vay khách hàng
                        theo báo cáo tài chính là 813.734 tỷ đồng.
                    </p>
                </div>

                <div class="bg-white p-6 card-shadow rounded-lg">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Giao Dịch Gần Đây</h2>
                    <ul class="space-y-4 text-sm">
                        ${createTransactionItem('Nguyễn Thị Bình', 'Chuyển khoản', '-5,200,000 VND', 'red')}
                        ${createTransactionItem('Công Ty TNHH Mai Trang', 'Nhận tiền thanh toán', '+150,000,000 VND', 'green')}
                        ${createTransactionItem('Trần Văn Đức', 'Rút tiền ATM', '-500,000 VND', 'red')}
                        ${createTransactionItem('Nguyễn Hoàng Yến', 'Thanh toán hóa đơn', '-1,250,000 VND', 'red')}
                        ${createTransactionItem('Trần Bình Lưu', 'Gửi tiền', '+50,000,000 VND', 'green')}
                    </ul>
                    <a href="#/giao_dich" class="mt-4 block text-blue-600 hover:text-blue-700 font-medium text-sm">Xem tất cả giao dịch &rarr;</a>
                </div>
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Trang: Khách hàng
       ---------------------------------------------------------------------- */

    function customersPage() {
        return `
            <div class="bg-white p-6 card-shadow rounded-lg">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <h2 class="text-xl font-semibold text-gray-800">Danh Sách Khách Hàng</h2>
                    <div class="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                        <div class="relative w-full sm:w-96">
                            <input type="text" id="customerSearch" placeholder="Tìm kiếm theo ID hoặc Số Tài Khoản"
                                   class="py-2 pl-10 pr-4 w-full border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition"
                                   autocomplete="off" aria-label="Tìm kiếm khách hàng">
                            <i data-lucide="search" class="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                        </div>
                        <button type="button" data-action="add-customer"
                                class="bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition flex items-center justify-center rounded-lg">
                            <i data-lucide="plus" class="mr-1 w-4 h-4"></i> Thêm Khách Hàng Mới
                        </button>
                    </div>
                </div>

                <div class="overflow-x-auto custom-scrollbar relative">
                    <div id="loadingOverlay" class="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10 hidden transition-opacity duration-300">
                        <div class="flex flex-col items-center">
                            <div class="spinner w-8 h-8 border-4 border-gray-200 rounded-full mb-3"></div>
                            <p class="text-blue-600 font-medium">Đang tìm kiếm khách hàng...</p>
                        </div>
                    </div>
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50">
                            <tr>
                                ${createTableHeader('Tên Khách Hàng')}
                                ${createTableHeader('ID Khách Hàng')}
                                ${createTableHeader('Số Tài Khoản')}
                                ${createTableHeader('Loại Tài Khoản')}
                                ${createTableHeader('Số Dư')}
                                ${createTableHeader('Trạng Thái')}
                                ${createTableHeader('Sinh trắc học')}
                                ${createTableHeader('Hành Động')}
                            </tr>
                        </thead>
                        <tbody id="customerTableBody" class="bg-white divide-y divide-gray-200 text-[13px]"></tbody>
                    </table>
                </div>

                <div id="customerPagination" class="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-gray-600"></div>
            </div>
        `;
    }

    function customerRowHtml(customer) {
        const statusColor = (customer.status === 'Hoạt động' || customer.status === 'Đã hoàn thành')
            ? 'bg-green-100 text-green-800'
            : (customer.status === 'Tạm khóa' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800');
        const isVerified = customer.biometrics === 'Đã xác minh';
        const bioColor = isVerified ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
        const bioLabel = customer.biometrics === 'Đang trong quá trình xác minh'
            ? 'Đang xác minh'
            : customer.biometrics;

        return `
            <tr class="customer-row" data-customer-id="${escapeHtml(customer.id)}">
                <td class="px-3 py-4 font-medium text-gray-900 min-w-[140px]">${escapeHtml(customer.name)}</td>
                <td class="px-3 py-4 whitespace-nowrap text-gray-500">${escapeHtml(customer.id)}</td>
                <td class="px-3 py-4 whitespace-nowrap text-gray-600 font-mono">${escapeHtml(customer.accountNumber)}</td>
                <td class="px-3 py-4 whitespace-nowrap text-gray-500">${escapeHtml(customer.type)}</td>
                <td class="px-3 py-4 whitespace-nowrap font-semibold tabular">${escapeHtml(customer.balance)}</td>
                <td class="px-3 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold ${statusColor} rounded-full">${escapeHtml(customer.status)}</span>
                </td>
                <td class="px-3 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold ${bioColor} rounded-full" title="${escapeHtml(customer.biometrics)}">${escapeHtml(bioLabel)}</span>
                </td>
                <td class="px-3 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button type="button" data-action="view-customer" data-id="${escapeHtml(customer.id)}"
                            class="text-blue-600 hover:text-blue-800 mr-3">Xem</button>
                    <button type="button" data-action="delete-customer" data-id="${escapeHtml(customer.id)}"
                            class="text-red-600 hover:text-red-900">Xóa</button>
                </td>
            </tr>
        `;
    }

    function paginationHtml(config) {
        const { page, totalPages, totalRows, start, shown, label, totalInSystem, attribute, emptyLabel } = config;

        const summary = totalRows === 0
            ? (emptyLabel || 'Không có kết quả phù hợp')
            : `Hiển thị ${start + 1} đến ${start + shown} của ${formatNumber(totalRows)} ${label} (Tổng cộng ${formatNumber(totalInSystem)} trong hệ thống)`;

        const numbers = [];
        const candidates = [1, totalPages, page - 1, page, page + 1]
            .filter((value) => value >= 1 && value <= totalPages);
        Array.from(new Set(candidates)).sort((a, b) => a - b).forEach((value, index, list) => {
            if (index > 0 && value - list[index - 1] > 1) {
                numbers.push('<span class="px-2 py-1 text-gray-500">...</span>');
            }
            const isActive = value === page;
            numbers.push(`
                <button type="button" ${attribute}="${value}"
                        class="min-w-[2.25rem] px-3 py-1 border rounded-lg transition ${isActive
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'hover:bg-gray-100'}"
                        ${isActive ? 'aria-current="page"' : ''}>${value}</button>
            `);
        });

        const baseButton = 'px-3 py-1 border rounded-lg transition';

        return `
            <span class="text-center sm:text-left">${escapeHtml(summary)}</span>
            <div class="flex flex-wrap justify-center sm:justify-end gap-1">
                <button type="button" ${attribute}="${page - 1}"
                        class="${baseButton} ${page <= 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'}"
                        ${page <= 1 ? 'disabled' : ''}>Trước</button>
                ${numbers.join('')}
                <button type="button" ${attribute}="${page + 1}"
                        class="${baseButton} ${page >= totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'}"
                        ${page >= totalPages ? 'disabled' : ''}>Tiếp</button>
            </div>
        `;
    }

    function renderCustomerTable() {
        const tableBody = document.getElementById('customerTableBody');
        const pagination = document.getElementById('customerPagination');
        if (!tableBody || !pagination) return;

        const results = state.customerResults;
        const totalRows = results.length;
        const totalPages = Math.max(1, Math.ceil(totalRows / ROWS_PER_PAGE));
        const page = Math.min(Math.max(1, state.customerPage), totalPages);
        state.customerPage = page;

        const start = (page - 1) * ROWS_PER_PAGE;
        const rows = results.slice(start, start + ROWS_PER_PAGE);

        tableBody.innerHTML = rows.length
            ? rows.map(customerRowHtml).join('')
            : emptyTableRow(8, 'Không tìm thấy khách hàng nào phù hợp với điều kiện tìm kiếm.');

        pagination.innerHTML = paginationHtml({
            page,
            totalPages,
            totalRows,
            start,
            shown: rows.length,
            label: 'Khách hàng',
            totalInSystem: CUSTOMERS.length,
            attribute: 'data-customer-page'
        });
    }

    function scheduleCustomerSearch(rawValue) {
        const token = ++customerSearchToken;
        window.clearTimeout(customerSearchTimer);
        showOverlay('loadingOverlay');

        customerSearchTimer = window.setTimeout(() => {
            const query = rawValue.trim().toLowerCase();
            const results = !query ? CUSTOMERS.slice() : CUSTOMERS.filter((customer) =>
                customer.id.toLowerCase().includes(query) ||
                customer.accountNumber.toLowerCase().includes(query) ||
                customer.name.toLowerCase().includes(query)
            );

            window.setTimeout(() => {
                if (token !== customerSearchToken) return;
                state.customerResults = results;
                state.customerPage = 1;
                renderCustomerTable();
                hideOverlay('loadingOverlay');
            }, SIMULATED_DELAY);
        }, SEARCH_DEBOUNCE);
    }

    async function handleDeleteCustomer(customerId) {
        const customer = CUSTOMER_MAP[customerId];
        if (!customer) return;

        const confirmed = await askConfirm({
            title: 'Xóa khách hàng?',
            message: `Khách hàng "${customer.name}" (${customer.id}) sẽ bị xóa khỏi danh sách. Hành động này không thể hoàn tác.`,
            confirmLabel: 'Xóa khách hàng',
            icon: 'trash-2'
        });
        if (!confirmed) return;

        removeCustomer(customerId);
        pushSync(() => window.BankSync.removeCustomer(customerId));
        state.customerResults = state.customerResults.filter((item) => item.id !== customerId);
        renderCustomerTable();
        toast(`Đã xóa khách hàng ${customer.name}.`);
    }

    /* ----------------------------------------------------------------------
       Thêm khách hàng
       ---------------------------------------------------------------------- */

    const ADD_CUSTOMER_FIELD_IDS = {
        name: 'newCustomerName',
        id: 'newCustomerId',
        accountNumber: 'newCustomerAccount',
        balanceValue: 'newCustomerBalance'
    };

    function clearAddCustomerErrors() {
        const form = document.getElementById('addCustomerForm');
        Object.keys(ADD_CUSTOMER_FIELD_IDS).forEach((field) => {
            const error = form ? form.querySelector(`[data-error-for="${field}"]`) : null;
            const input = document.getElementById(ADD_CUSTOMER_FIELD_IDS[field]);
            if (error) {
                error.textContent = '';
                error.classList.add('hidden');
            }
            if (input) {
                input.classList.remove('border-red-500');
                input.classList.add('border-gray-300');
                input.removeAttribute('aria-invalid');
            }
        });
    }

    function setAddCustomerError(field, message) {
        const form = document.getElementById('addCustomerForm');
        const error = form ? form.querySelector(`[data-error-for="${field}"]`) : null;
        const input = document.getElementById(ADD_CUSTOMER_FIELD_IDS[field]);
        if (error) {
            error.textContent = message;
            error.classList.remove('hidden');
        }
        if (input) {
            input.classList.remove('border-gray-300');
            input.classList.add('border-red-500');
            input.setAttribute('aria-invalid', 'true');
        }
    }

    function openAddCustomerForm() {
        const form = document.getElementById('addCustomerForm');
        if (!form) return;

        form.reset();
        clearAddCustomerErrors();
        document.getElementById('newCustomerId').value = nextCustomerId();
        document.getElementById('newCustomerBalance').value = '0';

        openModal('addCustomerModal');
        window.setTimeout(() => document.getElementById('newCustomerName').focus(), 60);
    }

    function validateAddCustomer() {
        clearAddCustomerErrors();

        const values = {
            name: document.getElementById('newCustomerName').value.trim(),
            id: document.getElementById('newCustomerId').value.trim(),
            accountNumber: document.getElementById('newCustomerAccount').value.trim(),
            type: document.getElementById('newCustomerType').value,
            balanceValue: Number(document.getElementById('newCustomerBalance').value || 0),
            status: document.getElementById('newCustomerStatus').value,
            biometrics: document.getElementById('newCustomerBiometrics').value
        };

        const errors = [];

        if (!values.name) {
            errors.push(['name', 'Vui lòng nhập tên khách hàng.']);
        } else if (values.name.length < 2) {
            errors.push(['name', 'Tên khách hàng phải có ít nhất 2 ký tự.']);
        }

        if (!values.id) {
            errors.push(['id', 'Vui lòng nhập ID khách hàng.']);
        } else if (!/^[A-Za-z0-9_-]{3,20}$/.test(values.id)) {
            errors.push(['id', 'ID chỉ gồm chữ, số, gạch dưới hoặc gạch ngang (3–20 ký tự).']);
        } else if (Object.keys(CUSTOMER_MAP).some((key) => key.toLowerCase() === values.id.toLowerCase())) {
            errors.push(['id', 'ID này đã tồn tại, vui lòng chọn ID khác.']);
        }

        if (!/^\d{6,20}$/.test(values.accountNumber)) {
            errors.push(['accountNumber', 'Số tài khoản phải gồm 6–20 chữ số.']);
        }

        if (!Number.isFinite(values.balanceValue) || values.balanceValue < 0) {
            errors.push(['balanceValue', 'Số dư phải là số không âm.']);
        }

        if (errors.length > 0) {
            errors.forEach(([field, message]) => setAddCustomerError(field, message));
            const firstInput = document.getElementById(ADD_CUSTOMER_FIELD_IDS[errors[0][0]]);
            if (firstInput) firstInput.focus();
            return null;
        }

        values.balanceValue = Math.round(values.balanceValue);
        return values;
    }

    function handleAddCustomerSubmit(event) {
        event.preventDefault();
        const values = validateAddCustomer();
        if (!values) return;

        const customer = addCustomer(values);
        closeModal('addCustomerModal');

        pushSync(() => window.BankSync.addCustomer({
            name: customer.name,
            id: customer.id,
            accountNumber: customer.accountNumber,
            type: customer.type,
            balance: customer.balance,
            balanceValue: customer.balanceValue,
            status: customer.status,
            biometrics: customer.biometrics
        }));

        if (document.getElementById('customerTableBody')) {
            const searchInput = document.getElementById('customerSearch');
            if (searchInput) searchInput.value = '';
            state.customerResults = CUSTOMERS;
            state.customerPage = 1;
            renderCustomerTable();
        }

        toast(`Đã thêm khách hàng ${customer.name}.`);
    }

    /* ----------------------------------------------------------------------
       Thêm giao dịch
       ---------------------------------------------------------------------- */

    const ADD_TRANSACTION_FIELD_IDS = {
        id: 'newTxnId',
        sender: 'newTxnSender',
        recipient: 'newTxnRecipient',
        amount: 'newTxnAmount',
        time: 'newTxnTime'
    };

    function toDateTimeLocalValue(date) {
        const pad = (value) => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function clearTransactionErrors() {
        const form = document.getElementById('addTransactionForm');
        Object.keys(ADD_TRANSACTION_FIELD_IDS).forEach((field) => {
            const error = form ? form.querySelector(`[data-error-for="${field}"]`) : null;
            const input = document.getElementById(ADD_TRANSACTION_FIELD_IDS[field]);
            if (error) {
                error.textContent = '';
                error.classList.add('hidden');
            }
            if (input) {
                input.classList.remove('border-red-500');
                input.classList.add('border-gray-300');
                input.removeAttribute('aria-invalid');
            }
        });
    }

    function setTransactionError(field, message) {
        const form = document.getElementById('addTransactionForm');
        const error = form ? form.querySelector(`[data-error-for="${field}"]`) : null;
        const input = document.getElementById(ADD_TRANSACTION_FIELD_IDS[field]);
        if (error) {
            error.textContent = message;
            error.classList.remove('hidden');
        }
        if (input) {
            input.classList.remove('border-gray-300');
            input.classList.add('border-red-500');
            input.setAttribute('aria-invalid', 'true');
        }
    }

    function openAddTransactionForm() {
        const form = document.getElementById('addTransactionForm');
        if (!form) return;

        form.reset();
        clearTransactionErrors();
        document.getElementById('newTxnId').value = nextTransactionId();
        document.getElementById('newTxnTime').value = toDateTimeLocalValue(new Date());

        openModal('addTransactionModal');
        window.setTimeout(() => document.getElementById('newTxnId').focus(), 60);
    }

    function validateAddTransaction() {
        clearTransactionErrors();

        const timeInput = document.getElementById('newTxnTime');
        const values = {
            id: document.getElementById('newTxnId').value.trim(),
            sender: document.getElementById('newTxnSender').value.trim(),
            recipient: document.getElementById('newTxnRecipient').value.trim(),
            type: document.getElementById('newTxnType').value,
            amountValue: Number(document.getElementById('newTxnAmount').value || 0),
            status: document.getElementById('newTxnStatus').value,
            time: timeInput.value ? timeInput.value.replace('T', ' ') : ''
        };

        const errors = [];

        if (!values.id) {
            errors.push(['id', 'Vui lòng nhập ID giao dịch.']);
        } else if (!/^[A-Za-z0-9_-]{3,20}$/.test(values.id)) {
            errors.push(['id', 'ID chỉ gồm chữ, số, gạch dưới hoặc gạch ngang (3–20 ký tự).']);
        } else if (TRANSACTIONS.some((transaction) => transaction.id.toLowerCase() === values.id.toLowerCase())) {
            errors.push(['id', 'ID giao dịch này đã tồn tại, vui lòng chọn ID khác.']);
        }

        if (!values.sender) {
            errors.push(['sender', 'Vui lòng nhập khách hàng gửi.']);
        } else if (values.sender.length < 2) {
            errors.push(['sender', 'Tên hoặc ID phải có ít nhất 2 ký tự.']);
        }

        if (!values.recipient) {
            errors.push(['recipient', 'Vui lòng nhập khách hàng nhận.']);
        } else if (values.recipient.length < 2) {
            errors.push(['recipient', 'Tên hoặc ID phải có ít nhất 2 ký tự.']);
        }

        if (!Number.isFinite(values.amountValue) || values.amountValue <= 0) {
            errors.push(['amount', 'Số tiền phải lớn hơn 0.']);
        }

        if (!values.time) {
            errors.push(['time', 'Vui lòng chọn thời gian giao dịch.']);
        }

        if (errors.length > 0) {
            errors.forEach(([field, message]) => setTransactionError(field, message));
            const firstInput = document.getElementById(ADD_TRANSACTION_FIELD_IDS[errors[0][0]]);
            if (firstInput) firstInput.focus();
            return null;
        }

        values.amountValue = Math.round(values.amountValue);
        return values;
    }

    function handleAddTransactionSubmit(event) {
        event.preventDefault();
        const values = validateAddTransaction();
        if (!values) return;

        const transaction = addTransaction(values);
        closeModal('addTransactionModal');
        pushSync(() => window.BankSync.addTransaction(transaction));

        ['transactionDateFilter', 'transactionTypeFilter', 'transactionStatusFilter'].forEach((id) => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });

        if (document.getElementById('transactionTableBody')) {
            state.transactionResults = TRANSACTIONS;
            state.transactionPage = 1;
            renderTransactionTable();
            const totalLabel = document.getElementById('transactionTotalLabel');
            if (totalLabel) totalLabel.textContent = formatNumber(TRANSACTIONS.length);
        }

        toast(`Đã thêm giao dịch ${transaction.id}: ${transaction.amount}.`);
    }

    /* ----------------------------------------------------------------------
       Thao tác: Tài khoản & Bảo mật
       ---------------------------------------------------------------------- */

    function closePasswordForm() {
        const form = document.getElementById('passwordForm');
        if (form) form.classList.add('hidden');
        ['pwCurrent', 'pwNew', 'pwConfirm'].forEach((id) => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });
        const error = document.getElementById('passwordError');
        if (error) error.classList.add('hidden');
    }

    function togglePasswordForm() {
        const form = document.getElementById('passwordForm');
        if (!form) return;

        form.classList.toggle('hidden');
        const error = document.getElementById('passwordError');
        if (error) error.classList.add('hidden');

        if (!form.classList.contains('hidden')) {
            document.getElementById('pwCurrent').focus();
        }
    }

    function savePassword() {
        const current = document.getElementById('pwCurrent');
        const next = document.getElementById('pwNew');
        const confirm = document.getElementById('pwConfirm');
        const error = document.getElementById('passwordError');
        if (!current || !next || !confirm || !error) return;

        let message = '';
        if (!current.value.trim()) {
            message = 'Vui lòng nhập mật khẩu hiện tại.';
        } else if (next.value.length < 8) {
            message = 'Mật khẩu mới phải có ít nhất 8 ký tự.';
        } else if (next.value !== confirm.value) {
            message = 'Mật khẩu xác nhận không khớp.';
        }

        if (message) {
            error.textContent = message;
            error.classList.remove('hidden');
            return;
        }

        closePasswordForm();
        toast('Đã cập nhật mật khẩu đăng nhập.');
    }

    /* ----------------------------------------------------------------------
       Thao tác: Quảng cáo, Yêu cầu, Cài đặt
       ---------------------------------------------------------------------- */

    function toggleAdCampaign(campaignId) {
        const campaign = AD_CAMPAIGNS.find((item) => item.id === campaignId);
        if (!campaign) return;

        campaign.active = !campaign.active;
        renderPage('quan_ly_quang_cao');
        toast(`${campaign.active ? 'Đã bật' : 'Đã tắt'} chiến dịch "${campaign.name}".`, campaign.active ? 'success' : 'info');
    }

    function setRequestStatus(requestId, status) {
        const request = REQUESTS.find((item) => item.id === requestId);
        if (!request || request.status !== 'Chờ duyệt') return;

        request.status = status;
        renderPage('quan_ly_yeu_cau');
        toast(`${status} yêu cầu ${requestId} của ${request.customer}.`, status === 'Đã duyệt' ? 'success' : 'info');
    }

    function saveSettings() {
        const nameInput = document.getElementById('settingName');
        const emailInput = document.getElementById('settingEmail');
        if (!nameInput || !emailInput) return;

        const name = nameInput.value.trim();
        const email = emailInput.value.trim();

        if (!name) {
            toast('Vui lòng nhập tên hệ thống.', 'error');
            nameInput.focus();
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast('Email hỗ trợ không hợp lệ.', 'error');
            emailInput.focus();
            return;
        }

        toast('Đã lưu cài đặt hệ thống.');
    }

    async function revokeAllSessions() {
        const confirmed = await askConfirm({
            title: 'Đăng xuất tất cả thiết bị?',
            message: 'Tất cả phiên đăng nhập khác sẽ bị đăng xuất. Thiết bị hiện tại vẫn tiếp tục làm việc.',
            confirmLabel: 'Đăng xuất tất cả',
            icon: 'log-out',
            tone: 'primary'
        });
        if (confirmed) toast('Đã đăng xuất khỏi tất cả thiết bị khác.');
    }

    /* ----------------------------------------------------------------------
       Trang: Giao dịch
       ---------------------------------------------------------------------- */

    function transactionsPage() {
        return `
            <div class="bg-white p-6 card-shadow rounded-lg">
                <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 class="text-xl font-semibold text-gray-800">Lọc và Tìm Kiếm Giao Dịch</h2>
                    <button type="button" data-action="add-transaction"
                            class="bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition flex items-center justify-center rounded-lg">
                        <i data-lucide="plus" class="mr-1 w-4 h-4"></i> Thêm Giao Dịch
                    </button>
                </div>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <input type="date" id="transactionDateFilter" class="p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                           aria-label="Lọc theo ngày giao dịch">
                    <select id="transactionTypeFilter" class="p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            aria-label="Lọc theo loại giao dịch">
                        <option value="">Tất cả loại giao dịch</option>
                        <option value="Chuyển khoản">Chuyển khoản</option>
                        <option value="Rút tiền ATM">Rút tiền ATM</option>
                        <option value="Thanh toán hóa đơn">Thanh toán hóa đơn</option>
                        <option value="Nhận tiền">Nhận tiền</option>
                        <option value="Thanh toán thẻ tín dụng">Thanh toán thẻ tín dụng</option>
                    </select>
                    <select id="transactionStatusFilter" class="p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            aria-label="Lọc theo trạng thái">
                        <option value="">Tất cả trạng thái</option>
                        <option value="Thành công">Thành công</option>
                        <option value="Thất bại">Thất bại</option>
                        <option value="Đang chờ">Đang chờ</option>
                    </select>
                    <button type="button" id="applyFilterBtn"
                            class="bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition rounded-lg">
                        Áp Dụng Lọc
                    </button>
                </div>

                <h3 class="text-lg font-medium text-gray-700 mb-4">Bảng Giao Dịch Chi Tiết (<span id="transactionTotalLabel">${formatNumber(TRANSACTIONS.length)}</span> Giao dịch gần nhất)</h3>

                <div class="overflow-x-auto custom-scrollbar relative">
                    <div id="transactionLoadingOverlay" class="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10 hidden transition-opacity duration-300">
                        <div class="flex flex-col items-center">
                            <div class="spinner w-8 h-8 border-4 border-gray-200 rounded-full mb-3"></div>
                            <p class="text-blue-600 font-medium">Đang xử lý dữ liệu giao dịch...</p>
                        </div>
                    </div>
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50">
                            <tr>
                                ${createTableHeader('ID Giao Dịch')}
                                ${createTableHeader('Thời Gian')}
                                ${createTableHeader('Khách Hàng Gửi')}
                                ${createTableHeader('Khách Hàng Nhận')}
                                ${createTableHeader('Số Tiền')}
                                ${createTableHeader('Trạng Thái')}
                                ${createTableHeader('Chi Tiết')}
                            </tr>
                        </thead>
                        <tbody id="transactionTableBody" class="bg-white divide-y divide-gray-200 text-sm"></tbody>
                    </table>
                </div>

                <div id="transactionPagination" class="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-gray-600"></div>
            </div>
        `;
    }

    function transactionRowHtml(transaction) {
        const statusClass = transaction.status === 'Thành công'
            ? 'bg-green-100 text-green-800'
            : (transaction.status === 'Thất bại' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800');
        const amountClass = transaction.isDebit ? 'text-red-600' : 'text-green-600';

        return `
            <tr>
                <td class="px-3 py-4 whitespace-nowrap text-gray-500">${escapeHtml(transaction.id)}</td>
                <td class="px-3 py-4 whitespace-nowrap text-gray-500 tabular">${escapeHtml(transaction.time)}</td>
                <td class="px-3 py-4 whitespace-nowrap font-medium text-gray-700">${escapeHtml(transaction.sender)}</td>
                <td class="px-3 py-4 whitespace-nowrap text-gray-700">${escapeHtml(transaction.recipient)}</td>
                <td class="px-3 py-4 whitespace-nowrap font-semibold tabular ${amountClass}">${escapeHtml(transaction.amount)}</td>
                <td class="px-3 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold ${statusClass} rounded-full">${escapeHtml(transaction.status)}</span>
                </td>
                <td class="px-3 py-4 whitespace-nowrap">
                    <button type="button" data-action="view-transaction" data-id="${escapeHtml(transaction.id)}"
                            class="text-blue-600 hover:text-blue-800">Xem</button>
                </td>
            </tr>
        `;
    }

    function renderTransactionTable() {
        const tableBody = document.getElementById('transactionTableBody');
        const pagination = document.getElementById('transactionPagination');
        if (!tableBody || !pagination) return;

        const results = state.transactionResults;
        const totalRows = results.length;
        const totalPages = Math.max(1, Math.ceil(totalRows / ROWS_PER_PAGE));
        const page = Math.min(Math.max(1, state.transactionPage), totalPages);
        state.transactionPage = page;

        const start = (page - 1) * ROWS_PER_PAGE;
        const rows = results.slice(start, start + ROWS_PER_PAGE);

        tableBody.innerHTML = rows.length
            ? rows.map(transactionRowHtml).join('')
            : emptyTableRow(7, 'Không tìm thấy giao dịch nào phù hợp với điều kiện lọc.');

        pagination.innerHTML = paginationHtml({
            page,
            totalPages,
            totalRows,
            start,
            shown: rows.length,
            label: 'Giao dịch',
            totalInSystem: TRANSACTIONS.length,
            attribute: 'data-transaction-page',
            emptyLabel: 'Không có giao dịch phù hợp'
        });
    }

    function applyTransactionFilters() {
        const dateInput = document.getElementById('transactionDateFilter');
        const typeInput = document.getElementById('transactionTypeFilter');
        const statusInput = document.getElementById('transactionStatusFilter');
        if (!dateInput || !typeInput || !statusInput) return;

        const dateValue = dateInput.value;
        const typeValue = typeInput.value;
        const statusValue = statusInput.value;

        showOverlay('transactionLoadingOverlay');
        window.clearTimeout(transactionFilterTimer);

        transactionFilterTimer = window.setTimeout(() => {
            state.transactionResults = TRANSACTIONS.filter((transaction) => {
                if (dateValue && transaction.date !== dateValue) return false;
                if (typeValue && transaction.type !== typeValue) return false;
                if (statusValue && transaction.status !== statusValue) return false;
                return true;
            });
            state.transactionPage = 1;
            renderTransactionTable();
            hideOverlay('transactionLoadingOverlay');
        }, SIMULATED_DELAY);
    }

    /* ----------------------------------------------------------------------
       Hộp thoại dữ liệu tài chính
       ---------------------------------------------------------------------- */

    function limitBlockHtml(id) {
        return `
            <div id="${id}" class="text-xs font-semibold mt-1 text-green-600 break-text-word hidden cursor-default text-right">
                <div class="flex items-start justify-end gap-1">
                    <i data-lucide="alert-triangle" class="w-3 h-3 mt-0.5"></i>
                    <span>Hạn mức giao dịch: Không giới hạn</span>
                </div>
                <div class="text-green-600 mt-1 font-medium flex items-start justify-end gap-1">
                    <i data-lucide="clock" class="w-3 h-3 mt-0.5"></i>
                    <span>Hồ sơ nâng hạn mức: Đã hoàn thành</span>
                </div>
                <div class="text-green-600 mt-1 font-medium flex items-start justify-end gap-1">
                    <i data-lucide="clock" class="w-3 h-3 mt-0.5"></i>
                    <span>Cập nhật cá nhân: Đã hoàn thành 24/24</span>
                </div>
                <div class="text-green-600 mt-1 font-medium flex items-start justify-end gap-1">
                    <i data-lucide="clock" class="w-3 h-3 mt-0.5"></i>
                    <span>Giao dịch ẩn: Đã hoàn thành</span>
                </div>
                <div class="text-green-600 mt-1 font-medium flex items-start justify-end gap-1">
                    <i data-lucide="clock" class="w-3 h-3 mt-0.5"></i>
                    <span>Giao dịch hoàn thành: 01 (lệnh)</span>
                </div>
            </div>
        `;
    }

    function taxRowHtml(customerId, detail) {
        const tone = TONE_CLASS[detail.tone] || 'text-gray-800';
        const emphasis = EMPHASIS_CLASS[detail.emphasis] || 'font-semibold';
        const valueClass = `${tone} ${emphasis}`;

        if (!detail.clickable) {
            return `
                <tr>
                    <td class="px-3 py-3 text-gray-700">${escapeHtml(detail.name)}</td>
                    <td class="px-3 py-3 text-right ${valueClass} break-text-word">${escapeHtml(detail.value)}</td>
                </tr>
            `;
        }

        const limitId = `limit-row-${customerId}`;
        return `
            <tr>
                <td class="px-3 py-3 text-gray-700">${escapeHtml(detail.name)}</td>
                <td class="px-3 py-3 text-right ${valueClass} break-text-word cursor-pointer"
                    data-toggle-limit="${limitId}" tabindex="0" role="button"
                    title="Nhấn để xem hạn mức giao dịch">
                    <span class="clickable-cell">${escapeHtml(detail.value)}</span>
                    ${limitBlockHtml(limitId)}
                </td>
            </tr>
        `;
    }

    function showTaxDetails(customerId) {
        const customer = CUSTOMER_MAP[customerId];
        const modal = document.getElementById('taxModal');
        if (!customer || !modal) return;

        document.getElementById('modalCustomerName').textContent = customer.name;
        document.getElementById('modalTotalTax').textContent = customer.taxData.totalDueFormatted;
        document.getElementById('taxTableBody').innerHTML = customer.taxData.details
            .map((detail) => taxRowHtml(customerId, detail))
            .join('');

        openModal('taxModal');
        renderIcons();
    }

    /* ----------------------------------------------------------------------
       Hộp thoại chi tiết giao dịch
       ---------------------------------------------------------------------- */

    function showTransactionDetails(transactionId) {
        const transaction = TRANSACTIONS.find((item) => item.id === transactionId);
        const body = document.getElementById('transactionDetailBody');
        if (!transaction || !body) return;

        const statusClass = transaction.status === 'Thành công'
            ? 'bg-green-100 text-green-800'
            : (transaction.status === 'Thất bại' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800');
        const amountClass = transaction.isDebit ? 'text-red-600' : 'text-green-600';

        const row = (label, value) => `
            <div class="flex justify-between gap-4 py-3 text-sm">
                <dt class="text-gray-500">${escapeHtml(label)}</dt>
                <dd class="font-medium text-gray-800 text-right break-words">${value}</dd>
            </div>
        `;

        body.innerHTML = [
            row('Mã giao dịch', escapeHtml(transaction.id)),
            row('Thời gian', escapeHtml(transaction.time)),
            row('Loại giao dịch', escapeHtml(transaction.type)),
            row('Khách hàng gửi', escapeHtml(transaction.sender)),
            row('Khách hàng nhận', escapeHtml(transaction.recipient)),
            row('Số tiền', `<span class="${amountClass} tabular">${escapeHtml(transaction.amount)}</span>`),
            row('Trạng thái', `<span class="px-2 inline-flex text-xs leading-5 font-semibold ${statusClass} rounded-full">${escapeHtml(transaction.status)}</span>`)
        ].join('');

        openModal('transactionModal');
    }

    /* ----------------------------------------------------------------------
       Đăng xuất
       ---------------------------------------------------------------------- */

    async function handleLogout() {
        const confirmed = await askConfirm({
            title: 'Đăng xuất khỏi hệ thống?',
            message: 'Phiên làm việc hiện tại sẽ kết thúc. Bạn có thể đăng nhập lại bất cứ lúc nào.',
            confirmLabel: 'Đăng xuất',
            icon: 'log-out'
        });
        if (!confirmed) return;

        closeSidebar();
        dom.lockScreen.classList.remove('hidden');
        dom.lockScreen.classList.add('lock-visible');
        renderIcons();
    }

    function handleRelogin() {
        dom.lockScreen.classList.add('hidden');
        dom.lockScreen.classList.remove('lock-visible');
        navigateTo('tong_quan');
    }

    /* ----------------------------------------------------------------------
       Điều hướng
       ---------------------------------------------------------------------- */

    const pages = {
        tong_quan: { title: 'Tổng Quan', render: dashboardPage, mount: initRevenueChart },
        quan_ly_khach_hang: {
            title: 'Quản Lý Khách Hàng',
            render: customersPage,
            mount: () => {
                state.customerResults = CUSTOMERS;
                state.customerPage = 1;
                renderCustomerTable();
                const input = document.getElementById('customerSearch');
                if (input) {
                    input.addEventListener('input', (event) => scheduleCustomerSearch(event.target.value));
                }
            }
        },
        giao_dich: {
            title: 'Quản Lý Giao Dịch',
            render: transactionsPage,
            mount: () => {
                state.transactionResults = TRANSACTIONS;
                state.transactionPage = 1;
                renderTransactionTable();
                const applyButton = document.getElementById('applyFilterBtn');
                if (applyButton) applyButton.addEventListener('click', applyTransactionFilters);
            }
        }
    };

    /* ----------------------------------------------------------------------
       Trang: Tài khoản & Bảo mật
       ---------------------------------------------------------------------- */

    function accountSecurityPage() {
        const sessions = [
            { device: 'Chrome trên Windows', ip: '183.81.58.65', time: '11/12/2026 08:42', current: true },
            { device: 'Safari trên iPhone', ip: '113.161.72.10', time: '10/12/2026 20:15', current: false },
            { device: 'Edge trên Windows', ip: '183.81.58.65', time: '09/12/2026 14:03', current: false }
        ];

        return `
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="bg-white p-6 card-shadow rounded-lg">
                    <div class="flex items-center gap-4">
                        <img src="assets/img/avatar.jpg" alt="Ảnh đại diện của Nguyễn Đình Tiến" class="w-16 h-16 rounded-full shrink-0 object-cover">
                        <div class="min-w-0">
                            <h2 class="text-lg font-bold text-gray-900">Nguyễn Đình Tiến</h2>
                            <p class="text-sm text-gray-500">Phó Phòng Giám Sát</p>
                            <span class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                <i data-lucide="shield-check" class="w-3 h-3"></i> Đã xác minh
                            </span>
                        </div>
                    </div>
                    <div class="mt-5 rounded-lg bg-gray-50 px-3 py-2">
                        <p class="text-xs text-gray-500">Mã quản trị</p>
                        <p class="font-mono text-xs text-gray-800 break-all">ADMIN_ID_987158926098163265</p>
                    </div>
                    <dl class="mt-4 space-y-3 text-sm">
                        ${infoRow('Email', 'admin@techcombank.vn')}
                        ${infoRow('Số điện thoại', '090 123 4567')}
                        ${infoRow('Đăng nhập gần nhất', '11/12/2026 08:42')}
                    </dl>
                </div>

                <div class="lg:col-span-2 bg-white p-6 card-shadow rounded-lg">
                    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <h2 class="text-xl font-semibold text-gray-800">Bảo mật tài khoản</h2>
                        <button type="button" data-action="toggle-password-form"
                                class="bg-blue-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 transition">
                            Đổi mật khẩu
                        </button>
                    </div>
                    <ul class="divide-y divide-gray-100">
                        ${securityRow('Mật khẩu', 'Cập nhật lần cuối 12/11/2025', 'Đã thiết lập')}
                        ${securityRow('Xác thực 2 lớp (2FA)', 'Ứng dụng Authenticator', 'Đang bật')}
                        ${securityRow('Sinh trắc học', 'Vân tay / Face ID trên thiết bị di động', 'Đã bật')}
                        ${securityRow('Thiết bị tin cậy', '3 thiết bị đang hoạt động', 'Đang hoạt động')}
                    </ul>

                    <div id="passwordForm" class="hidden mt-5 border-t border-gray-200 pt-5">
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label for="pwCurrent" class="block text-sm font-medium text-gray-700 mb-1">Mật khẩu hiện tại</label>
                                <input id="pwCurrent" type="password" autocomplete="current-password"
                                       class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            </div>
                            <div>
                                <label for="pwNew" class="block text-sm font-medium text-gray-700 mb-1">Mật khẩu mới</label>
                                <input id="pwNew" type="password" autocomplete="new-password"
                                       class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            </div>
                            <div>
                                <label for="pwConfirm" class="block text-sm font-medium text-gray-700 mb-1">Nhập lại mật khẩu</label>
                                <input id="pwConfirm" type="password" autocomplete="new-password"
                                       class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            </div>
                        </div>
                        <p id="passwordError" class="text-xs text-red-600 mt-2 hidden"></p>
                        <div class="flex justify-end gap-3 mt-4">
                            <button type="button" data-action="cancel-password"
                                    class="bg-gray-200 text-gray-700 px-4 py-2 text-sm font-medium rounded-lg hover:bg-gray-300 transition">Hủy</button>
                            <button type="button" data-action="save-password"
                                    class="bg-blue-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 transition">Lưu mật khẩu</button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="bg-white p-6 card-shadow rounded-lg mt-6 overflow-x-auto custom-scrollbar">
                <h2 class="text-xl font-semibold text-gray-800 mb-4">Phiên đăng nhập gần đây</h2>
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            ${createTableHeader('Thiết bị')}
                            ${createTableHeader('Địa chỉ IP')}
                            ${createTableHeader('Thời gian')}
                            ${createTableHeader('Trạng thái')}
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
                        ${sessions.map((session) => `
                            <tr>
                                <td class="px-3 py-4 font-medium text-gray-900">${escapeHtml(session.device)}</td>
                                <td class="px-3 py-4 text-gray-600 font-mono">${escapeHtml(session.ip)}</td>
                                <td class="px-3 py-4 text-gray-600 tabular">${escapeHtml(session.time)}</td>
                                <td class="px-3 py-4">${badge(session.current ? 'Phiên hiện tại' : 'Đã kết thúc')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Trang: Phân quyền Chi nhánh
       ---------------------------------------------------------------------- */

    function branchPermissionsPage() {
        const branches = [
            { name: 'Chi nhánh Hà Nội', manager: 'Trần Văn Minh', staff: 42, role: 'Quản lý chi nhánh', status: 'Hoạt động' },
            { name: 'Chi nhánh TP. Hồ Chí Minh', manager: 'Lê Thị Hoa', staff: 68, role: 'Quản lý chi nhánh', status: 'Hoạt động' },
            { name: 'Chi nhánh Đà Nẵng', manager: 'Phạm Quốc Bảo', staff: 25, role: 'Giao dịch viên', status: 'Hoạt động' },
            { name: 'Chi nhánh Cần Thơ', manager: 'Nguyễn Thu Hà', staff: 18, role: 'Giao dịch viên', status: 'Tạm dừng' }
        ];

        const columns = ['Xem khách hàng', 'Sửa khách hàng', 'Phê duyệt giao dịch', 'Báo cáo', 'Cài đặt hệ thống'];
        const roles = [
            { role: 'Quản trị tối cao', perms: [true, true, true, true, true] },
            { role: 'Quản lý chi nhánh', perms: [true, true, true, true, false] },
            { role: 'Giao dịch viên', perms: [true, false, false, false, false] },
            { role: 'Kiểm toán viên', perms: [true, false, false, true, false] }
        ];

        const yes = '<i data-lucide="check" class="w-4 h-4 text-green-600 inline-block"></i>';
        const no = '<i data-lucide="x" class="w-4 h-4 text-gray-300 inline-block"></i>';

        return `
            <div class="bg-white p-6 card-shadow rounded-lg overflow-x-auto custom-scrollbar">
                <h2 class="text-xl font-semibold text-gray-800 mb-1">Chi nhánh &amp; Quyền hạn</h2>
                <p class="text-sm text-gray-500 mb-5">Danh sách chi nhánh đang hoạt động trong hệ thống.</p>
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            ${createTableHeader('Chi nhánh')}
                            ${createTableHeader('Quản lý')}
                            ${createTableHeader('Nhân viên')}
                            ${createTableHeader('Quyền hạn')}
                            ${createTableHeader('Trạng thái')}
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
                        ${branches.map((branch) => `
                            <tr>
                                <td class="px-3 py-4 font-medium text-gray-900 whitespace-nowrap">${escapeHtml(branch.name)}</td>
                                <td class="px-3 py-4 text-gray-700 whitespace-nowrap">${escapeHtml(branch.manager)}</td>
                                <td class="px-3 py-4 text-gray-600 tabular">${branch.staff}</td>
                                <td class="px-3 py-4 text-gray-600 whitespace-nowrap">${escapeHtml(branch.role)}</td>
                                <td class="px-3 py-4">${badge(branch.status)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div class="bg-white p-6 card-shadow rounded-lg mt-6 overflow-x-auto custom-scrollbar">
                <h2 class="text-xl font-semibold text-gray-800 mb-4">Ma trận phân quyền</h2>
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            ${createTableHeader('Vai trò')}
                            ${columns.map((column) => `<th scope="col" class="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">${escapeHtml(column)}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
                        ${roles.map((role) => `
                            <tr>
                                <td class="px-3 py-4 font-medium text-gray-900 whitespace-nowrap">${escapeHtml(role.role)}</td>
                                ${role.perms.map((allowed) => `<td class="px-3 py-4 text-center">${allowed ? yes : no}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Trang: Quản lý Quảng cáo
       ---------------------------------------------------------------------- */

    function adsPage() {
        const running = AD_CAMPAIGNS.filter((campaign) => campaign.active).length;

        return `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                ${createStatCard('Chiến dịch đang chạy', String(running), 'megaphone', 'blue', 'Trên 3 kênh quảng cáo')}
                ${createStatCard('Tổng hiển thị', '1.2M', 'eye', 'teal', 'Trong 30 ngày gần nhất')}
                ${createStatCard('CTR trung bình', '3.8%', 'percent', 'orange', 'Tăng 0.4% so với tháng trước')}
            </div>

            <div class="bg-white p-6 card-shadow rounded-lg overflow-x-auto custom-scrollbar">
                <h2 class="text-xl font-semibold text-gray-800 mb-4">Chiến dịch quảng cáo</h2>
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            ${createTableHeader('Chiến dịch')}
                            ${createTableHeader('Kênh')}
                            ${createTableHeader('Ngân sách')}
                            ${createTableHeader('Hiển thị')}
                            ${createTableHeader('Clicks')}
                            ${createTableHeader('CTR')}
                            ${createTableHeader('Trạng thái')}
                            ${createTableHeader('Hành động')}
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
                        ${AD_CAMPAIGNS.map((campaign) => `
                            <tr>
                                <td class="px-3 py-4 font-medium text-gray-900 whitespace-nowrap">
                                    ${escapeHtml(campaign.name)}
                                    <p class="text-xs text-gray-500 font-normal">${escapeHtml(campaign.id)}</p>
                                </td>
                                <td class="px-3 py-4 text-gray-600 whitespace-nowrap">${escapeHtml(campaign.channel)}</td>
                                <td class="px-3 py-4 text-gray-700 tabular whitespace-nowrap">${escapeHtml(campaign.budget)}</td>
                                <td class="px-3 py-4 text-gray-600 tabular">${escapeHtml(campaign.impressions)}</td>
                                <td class="px-3 py-4 text-gray-600 tabular">${escapeHtml(campaign.clicks)}</td>
                                <td class="px-3 py-4 text-gray-700 tabular">${escapeHtml(campaign.ctr)}</td>
                                <td class="px-3 py-4">${badge(campaign.active ? 'Đang chạy' : 'Tạm dừng')}</td>
                                <td class="px-3 py-4 text-right whitespace-nowrap">
                                    <button type="button" data-action="toggle-ad" data-id="${escapeHtml(campaign.id)}"
                                            class="${campaign.active ? 'text-red-600 hover:text-red-800' : 'text-blue-600 hover:text-blue-800'}">
                                        ${campaign.active ? 'Tắt' : 'Bật'}
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Trang: Quản lý Yêu cầu
       ---------------------------------------------------------------------- */

    function requestsPage() {
        const pending = REQUESTS.filter((request) => request.status === 'Chờ duyệt').length;
        const approved = REQUESTS.filter((request) => request.status === 'Đã duyệt').length;
        const rejected = REQUESTS.filter((request) => request.status === 'Từ chối').length;

        return `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                ${createStatCard('Chờ duyệt', String(pending), 'clipboard-list', 'orange', 'Yêu cầu cần xử lý')}
                ${createStatCard('Đã duyệt', String(approved), 'shield-check', 'green', 'Đã hoàn tất')}
                ${createStatCard('Từ chối', String(rejected), 'x-circle', 'red', 'Không đủ điều kiện')}
            </div>

            <div class="bg-white p-6 card-shadow rounded-lg overflow-x-auto custom-scrollbar">
                <h2 class="text-xl font-semibold text-gray-800 mb-4">Danh sách yêu cầu</h2>
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            ${createTableHeader('Mã yêu cầu')}
                            ${createTableHeader('Khách hàng')}
                            ${createTableHeader('Loại yêu cầu')}
                            ${createTableHeader('Ngày gửi')}
                            ${createTableHeader('Trạng thái')}
                            ${createTableHeader('Hành động')}
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200 text-sm">
                        ${REQUESTS.map((request) => `
                            <tr>
                                <td class="px-3 py-4 text-gray-500 whitespace-nowrap">${escapeHtml(request.id)}</td>
                                <td class="px-3 py-4 font-medium text-gray-900 whitespace-nowrap">${escapeHtml(request.customer)}</td>
                                <td class="px-3 py-4 text-gray-600 whitespace-nowrap">${escapeHtml(request.type)}</td>
                                <td class="px-3 py-4 text-gray-600 tabular whitespace-nowrap">${escapeHtml(request.date)}</td>
                                <td class="px-3 py-4">${badge(request.status)}</td>
                                <td class="px-3 py-4 text-right whitespace-nowrap">
                                    ${request.status === 'Chờ duyệt' ? `
                                        <button type="button" data-action="approve-request" data-id="${escapeHtml(request.id)}"
                                                class="text-green-600 hover:text-green-800 mr-3">Duyệt</button>
                                        <button type="button" data-action="reject-request" data-id="${escapeHtml(request.id)}"
                                                class="text-red-600 hover:text-red-800">Từ chối</button>
                                    ` : '<span class="text-gray-400">—</span>'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    /* ----------------------------------------------------------------------
       Trang: Báo cáo & Thống kê
       ---------------------------------------------------------------------- */

    function reportsPage() {
        return `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                ${createStatCard('Doanh thu quý', '12.4 Tỉ VND', 'hand-coins', 'blue', 'Đạt 92% kế hoạch')}
                ${createStatCard('Khách hàng mới', '128', 'users', 'green', '+18% so với quý trước')}
                ${createStatCard('Giao dịch', '24,580', 'arrow-left-right', 'orange', 'Tỉ lệ thành công 98.2%')}
                ${createStatCard('Nợ xấu', '1.8%', 'alert-triangle', 'red', 'Giảm 0.2% so với tháng trước')}
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="bg-white p-6 card-shadow rounded-lg">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Doanh thu theo chi nhánh</h2>
                    <div class="h-64">
                        <canvas id="branchRevenueChart" aria-label="Biểu đồ doanh thu theo chi nhánh" role="img"></canvas>
                    </div>
                    <p class="text-sm text-gray-500 mt-4">Đơn vị: tỉ VND, số liệu quý IV/2026.</p>
                </div>
                <div class="bg-white p-6 card-shadow rounded-lg">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Cơ cấu sản phẩm</h2>
                    <div class="h-64">
                        <canvas id="productMixChart" aria-label="Biểu đồ cơ cấu sản phẩm" role="img"></canvas>
                    </div>
                    <p class="text-sm text-gray-500 mt-4">Tỉ trọng doanh thu theo nhóm sản phẩm.</p>
                </div>
            </div>
        `;
    }

    function destroyReportCharts() {
        reportCharts.forEach((chart) => chart.destroy());
        reportCharts = [];
    }

    function initReportCharts() {
        if (typeof window.Chart === 'undefined') return;
        destroyReportCharts();

        const revenueCanvas = document.getElementById('branchRevenueChart');
        if (revenueCanvas) {
            reportCharts.push(new window.Chart(revenueCanvas, {
                type: 'bar',
                data: {
                    labels: ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ'],
                    datasets: [{
                        label: 'Doanh thu (tỉ VND)',
                        data: [4.2, 5.6, 1.4, 1.2],
                        backgroundColor: 'rgba(59, 130, 246, 0.8)',
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true },
                        x: { grid: { display: false } }
                    }
                }
            }));
        }

        const mixCanvas = document.getElementById('productMixChart');
        if (mixCanvas) {
            reportCharts.push(new window.Chart(mixCanvas, {
                type: 'doughnut',
                data: {
                    labels: ['Thẻ tín dụng', 'Tiết kiệm', 'Cho vay', 'Bảo hiểm'],
                    datasets: [{
                        data: [40, 25, 20, 15],
                        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#14b8a6'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '60%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { usePointStyle: true, boxWidth: 8, font: { family: 'Inter', size: 12 } }
                        }
                    }
                }
            }));
        }
    }

    /* ----------------------------------------------------------------------
       Trang: Cài Đặt Hệ Thống
       ---------------------------------------------------------------------- */

    function settingsPage() {
        return `
            <div class="bg-white p-6 card-shadow rounded-lg">
                <h2 class="text-xl font-semibold text-gray-800 mb-1">Thông tin hệ thống</h2>
                <p class="text-sm text-gray-500 mb-5">Cấu hình chung cho toàn bộ hệ thống quản trị.</p>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    ${settingField('Tên hệ thống', 'settingName', 'Techcombank Admin')}
                    ${settingField('Email hỗ trợ', 'settingEmail', 'support@techcombank.vn', 'email')}
                    ${settingField('Hotline', 'settingHotline', '1900 588 822')}
                    <div>
                        <label for="settingTimezone" class="block text-sm font-medium text-gray-700 mb-1">Múi giờ</label>
                        <select id="settingTimezone" class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            <option>(GMT+7) Hà Nội, Bangkok</option>
                            <option>(GMT+8) Singapore</option>
                            <option>(GMT+9) Tokyo</option>
                        </select>
                    </div>
                    <div>
                        <label for="settingLanguage" class="block text-sm font-medium text-gray-700 mb-1">Ngôn ngữ</label>
                        <select id="settingLanguage" class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            <option>Tiếng Việt</option>
                            <option>English</option>
                        </select>
                    </div>
                    <div>
                        <label for="settingCurrency" class="block text-sm font-medium text-gray-700 mb-1">Đơn vị tiền tệ</label>
                        <select id="settingCurrency" class="w-full py-2 px-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition">
                            <option>VND</option>
                            <option>USD</option>
                        </select>
                    </div>
                </div>

                <h3 class="text-sm font-semibold uppercase tracking-wide text-gray-400 mt-8 mb-2">Thông báo</h3>
                <div class="divide-y divide-gray-100">
                    <label class="flex items-start gap-3 py-3 cursor-pointer">
                        <input type="checkbox" id="notifyEmail" checked class="mt-1 h-4 w-4 rounded border-gray-300">
                        <span>
                            <span class="block text-sm font-medium text-gray-800">Thông báo qua email</span>
                            <span class="block text-xs text-gray-500">Gửi email khi có giao dịch bất thường.</span>
                        </span>
                    </label>
                    <label class="flex items-start gap-3 py-3 cursor-pointer">
                        <input type="checkbox" id="notifySms" class="mt-1 h-4 w-4 rounded border-gray-300">
                        <span>
                            <span class="block text-sm font-medium text-gray-800">Thông báo qua SMS</span>
                            <span class="block text-xs text-gray-500">Gửi tin nhắn cho các giao dịch trên 50 triệu VND.</span>
                        </span>
                    </label>
                    <label class="flex items-start gap-3 py-3 cursor-pointer">
                        <input type="checkbox" id="notifyMaintenance" checked class="mt-1 h-4 w-4 rounded border-gray-300">
                        <span>
                            <span class="block text-sm font-medium text-gray-800">Thông báo bảo trì định kỳ</span>
                            <span class="block text-xs text-gray-500">Nhắc trước 24 giờ khi hệ thống bảo trì.</span>
                        </span>
                    </label>
                </div>

                <div class="flex justify-end mt-6">
                    <button type="button" data-action="save-settings"
                            class="bg-blue-600 text-white px-5 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 transition">
                        Lưu thay đổi
                    </button>
                </div>
            </div>

            <div class="bg-white p-6 card-shadow rounded-lg mt-6 border border-red-100">
                <h2 class="text-lg font-semibold text-red-600">Vùng nguy hiểm</h2>
                <p class="text-sm text-gray-600 mt-1">Đăng xuất khỏi tất cả thiết bị đang đăng nhập bằng tài khoản quản trị.</p>
                <button type="button" data-action="revoke-sessions"
                        class="mt-4 bg-red-50 text-red-600 px-4 py-2 text-sm font-medium rounded-lg hover:bg-red-100 transition">
                    Đăng xuất tất cả thiết bị
                </button>
            </div>
        `;
    }

    Object.assign(pages, {
        quan_tri_tai_khoan: { title: 'Quản lý Tài khoản & Bảo mật', render: accountSecurityPage },
        phan_quyen: { title: 'Phân quyền Chi nhánh', render: branchPermissionsPage },
        quan_ly_quang_cao: { title: 'Quản lý Quảng cáo', render: adsPage },
        quan_ly_yeu_cau: { title: 'Quản lý Yêu cầu', render: requestsPage },
        bao_cao_thong_ke: { title: 'Báo cáo & Thống kê', render: reportsPage, mount: initReportCharts },
        cai_dat: { title: 'Cài Đặt Hệ Thống', render: settingsPage }
    });

    function updateActiveNav(pageKey) {
        document.querySelectorAll('.sidebar-item').forEach((item) => {
            item.classList.remove('sidebar-item-active');
            if (item.getAttribute('data-page') === pageKey && !item.classList.contains('is-disabled')) {
                item.classList.add('sidebar-item-active');
            }
        });
    }

    function renderPage(pageKey) {
        const key = pages[pageKey] ? pageKey : 'tong_quan';
        const page = pages[key];

        if (revenueChart && key !== 'tong_quan') {
            revenueChart.destroy();
            revenueChart = null;
        }

        if (reportCharts.length > 0 && key !== 'bao_cao_thong_ke') {
            destroyReportCharts();
        }

        closeAllModals();
        state.page = key;
        dom.pageTitle.textContent = page.title;
        dom.contentArea.innerHTML = page.render();
        updateActiveNav(key);
        renderIcons();

        if (typeof page.mount === 'function') {
            page.mount();
        }

        document.title = `${page.title} — Trang Quản Trị Ngân Hàng`;
        closeSidebar();
    }

    function pageKeyFromHash() {
        let raw = '';
        try {
            raw = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
        } catch (error) {
            raw = '';
        }
        return pages[raw] ? raw : null;
    }

    function navigateTo(pageKey) {
        if (!pages[pageKey]) pageKey = 'tong_quan';
        if (window.location.hash !== `#/${pageKey}`) {
            window.location.hash = `#/${pageKey}`;  // hashchange sẽ render trang
        } else {
            renderPage(pageKey);
        }
    }

    /* ----------------------------------------------------------------------
       Sidebar (mobile)
       ---------------------------------------------------------------------- */

    function openSidebar() {
        dom.sidebar.classList.add('is-open');
        dom.sidebarOverlay.classList.add('is-open');
        dom.menuToggle.setAttribute('aria-expanded', 'true');
    }

    function closeSidebar() {
        dom.sidebar.classList.remove('is-open');
        dom.sidebarOverlay.classList.remove('is-open');
        dom.menuToggle.setAttribute('aria-expanded', 'false');
    }

    function toggleSidebar() {
        const isOpen = dom.sidebar.classList.contains('is-open');
        if (isOpen) closeSidebar();
        else openSidebar();
    }

    /* ----------------------------------------------------------------------
       Gắn sự kiện
       ---------------------------------------------------------------------- */

    dom.menuToggle.addEventListener('click', toggleSidebar);
    dom.sidebarClose.addEventListener('click', closeSidebar);
    dom.sidebarOverlay.addEventListener('click', closeSidebar);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    document.getElementById('reloginBtn').addEventListener('click', handleRelogin);
    document.getElementById('syncBtn').addEventListener('click', openSyncModal);
    document.getElementById('addCustomerForm').addEventListener('submit', handleAddCustomerSubmit);
    document.getElementById('addTransactionForm').addEventListener('submit', handleAddTransactionSubmit);

    document.querySelectorAll('[data-sync-action]').forEach((button) => {
        button.addEventListener('click', () => {
            if (button.getAttribute('data-sync-action') === 'pull') handlePullSync();
        });
    });

    // Xóa thông báo lỗi ngay khi người dùng sửa lại trường nhập.
    const addCustomerFormElement = document.getElementById('addCustomerForm');
    Object.keys(ADD_CUSTOMER_FIELD_IDS).forEach((field) => {
        const input = document.getElementById(ADD_CUSTOMER_FIELD_IDS[field]);
        if (!input) return;
        input.addEventListener('input', () => {
            const error = addCustomerFormElement
                ? addCustomerFormElement.querySelector(`[data-error-for="${field}"]`)
                : null;
            if (error) {
                error.textContent = '';
                error.classList.add('hidden');
            }
            input.classList.remove('border-red-500');
            input.classList.add('border-gray-300');
            input.removeAttribute('aria-invalid');
        });
    });

    const addTransactionFormElement = document.getElementById('addTransactionForm');
    Object.keys(ADD_TRANSACTION_FIELD_IDS).forEach((field) => {
        const input = document.getElementById(ADD_TRANSACTION_FIELD_IDS[field]);
        if (!input) return;
        input.addEventListener('input', () => {
            const error = addTransactionFormElement
                ? addTransactionFormElement.querySelector(`[data-error-for="${field}"]`)
                : null;
            if (error) {
                error.textContent = '';
                error.classList.add('hidden');
            }
            input.classList.remove('border-red-500');
            input.classList.add('border-gray-300');
            input.removeAttribute('aria-invalid');
        });
    });

    document.querySelectorAll('.sidebar-item').forEach((item) => {
        item.addEventListener('click', () => {
            if (window.innerWidth < 768) closeSidebar();
        });
    });

    // Phân trang & hành động trong bảng (uỷ quyền sự kiện).
    dom.contentArea.addEventListener('click', (event) => {
        const customerPageButton = event.target.closest('[data-customer-page]');
        if (customerPageButton && !customerPageButton.disabled) {
            const page = Number(customerPageButton.getAttribute('data-customer-page'));
            if (page >= 1) {
                state.customerPage = page;
                renderCustomerTable();
            }
            return;
        }

        const transactionPageButton = event.target.closest('[data-transaction-page]');
        if (transactionPageButton && !transactionPageButton.disabled) {
            const page = Number(transactionPageButton.getAttribute('data-transaction-page'));
            if (page >= 1) {
                state.transactionPage = page;
                renderTransactionTable();
            }
            return;
        }

        const actionButton = event.target.closest('[data-action]');
        if (!actionButton) return;

        const action = actionButton.getAttribute('data-action');
        const id = actionButton.getAttribute('data-id');

        if (action === 'view-customer') showTaxDetails(id);
        if (action === 'delete-customer') handleDeleteCustomer(id);
        if (action === 'view-transaction') showTransactionDetails(id);
        if (action === 'add-customer') openAddCustomerForm();
        if (action === 'add-transaction') openAddTransactionForm();
        if (action === 'toggle-ad') toggleAdCampaign(id);
        if (action === 'approve-request') setRequestStatus(id, 'Đã duyệt');
        if (action === 'reject-request') setRequestStatus(id, 'Từ chối');
        if (action === 'toggle-password-form') togglePasswordForm();
        if (action === 'cancel-password') closePasswordForm();
        if (action === 'save-password') savePassword();
        if (action === 'save-settings') saveSettings();
        if (action === 'revoke-sessions') revokeAllSessions();
    });

    // Mở/đóng khối hạn mức giao dịch trong hộp thoại tài chính.
    const taxTableBody = document.getElementById('taxTableBody');
    function toggleLimit(cell) {
        const target = document.getElementById(cell.getAttribute('data-toggle-limit'));
        if (target) target.classList.toggle('hidden');
    }

    taxTableBody.addEventListener('click', (event) => {
        const cell = event.target.closest('[data-toggle-limit]');
        if (cell) toggleLimit(cell);
    });

    taxTableBody.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const cell = event.target.closest('[data-toggle-limit]');
        if (!cell) return;
        event.preventDefault();
        toggleLimit(cell);
    });

    // Nút đóng hộp thoại & bấm ra nền.
    document.querySelectorAll('[data-close-modal]').forEach((button) => {
        button.addEventListener('click', () => closeModal(button.getAttribute('data-close-modal')));
    });

    document.querySelectorAll('.modal-overlay').forEach((modal) => {
        modal.addEventListener('click', (event) => {
            if (event.target !== modal) return;
            if (modal.id === 'confirmModal') {
                if (confirmCancelHandler) confirmCancelHandler();
                return;
            }
            closeModal(modal.id);
        });
    });

    // Bàn phím: ESC đóng hộp thoại, Tab giữ focus trong hộp thoại.
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeTopModal();
            return;
        }
        if (event.key !== 'Tab') return;

        const modal = document.querySelector('.modal-overlay:not(.hidden)');
        if (!modal) return;

        const focusables = Array.from(modal.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )).filter((element) => !element.disabled && element.offsetParent !== null);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    // Enter trong ô lọc giao dịch cũng áp dụng lọc.
    dom.contentArea.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        if (!event.target.closest('#transactionDateFilter, #transactionTypeFilter, #transactionStatusFilter')) return;
        event.preventDefault();
        applyTransactionFilters();
    });

    window.addEventListener('hashchange', () => {
        // Chỉ xử lý các hash thuộc ứng dụng (#/ten-trang); bỏ qua liên kết neo như #content-area.
        const key = pageKeyFromHash();
        if (key) renderPage(key);
    });

    // Chuyển trang khi đổi kích thước màn hình: đóng sidebar trên desktop.
    window.addEventListener('resize', debounce(() => {
        if (window.innerWidth >= 768) closeSidebar();
    }, 150));

    /* ----------------------------------------------------------------------
       Khởi động
       ---------------------------------------------------------------------- */

    const initialKey = pageKeyFromHash() || 'tong_quan';
    if (!pageKeyFromHash()) {
        try {
            window.history.replaceState(null, '', `#/${initialKey}`);
        } catch (error) {
            // Một số trình duyệt chặn replaceState với giao thức file://
        }
    }

    async function start() {
        if (window.BankSync) {
            try {
                await Promise.race([
                    window.BankSync.readFile(),
                    new Promise((resolve, reject) => {
                        window.setTimeout(() => reject(new Error('Hết thời gian tải dữ liệu đồng bộ.')), 6000);
                    })
                ]);
                window.BankSync.apply(window.BankData);
            } catch (error) {
                console.warn('Đồng bộ:', error.message);
            }
        }
        renderPage(initialKey);
    }

    start();
})();
