/* ==========================================================================
   Đồng bộ dữ liệu qua Supabase (REST API, publishable key).
   - Mọi thiết bị đọc/ghi cùng một database, không cần token riêng.
   - Bảng: synced_transactions, synced_customers, removed_customers.
   ========================================================================== */
(function (global) {
    'use strict';

    const SUPABASE_URL = 'https://qtveihdzonwzdoorbnqc.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_SthaQOIZOvk9KJlahYUKjQ_bf7-nXgT';

    const headers = {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: 'application/json'
    };

    let state = { customers: [], removedCustomers: [], transactions: [], updatedAt: null };

    async function getRows(table, query) {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
            headers,
            cache: 'no-store'
        });
        if (!response.ok) {
            throw new Error(`Không tải được dữ liệu đồng bộ (HTTP ${response.status}).`);
        }
        return response.json();
    }

    /** Tải toàn bộ dữ liệu đồng bộ mới nhất. */
    async function readFile() {
        const [transactions, customers, removed] = await Promise.all([
            getRows('synced_transactions', 'select=id,payload,created_at&order=created_at.asc'),
            getRows('synced_customers', 'select=id,payload,created_at&order=created_at.asc'),
            getRows('removed_customers', 'select=id,removed_at&order=removed_at.asc')
        ]);

        const timestamps = [];
        transactions.forEach((row) => { if (row.created_at) timestamps.push(row.created_at); });
        customers.forEach((row) => { if (row.created_at) timestamps.push(row.created_at); });
        removed.forEach((row) => { if (row.removed_at) timestamps.push(row.removed_at); });

        state = {
            customers: customers.map((row) => row.payload),
            removedCustomers: removed.map((row) => row.id),
            transactions: transactions.map((row) => row.payload),
            updatedAt: timestamps.length ? timestamps.sort().slice(-1)[0] : null
        };
        return state;
    }

    async function postRow(table, row) {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
            method: 'POST',
            headers: Object.assign({}, headers, {
                'Content-Type': 'application/json',
                Prefer: 'resolution=ignore-duplicates,return=minimal'
            }),
            body: JSON.stringify([row])
        });
        if (!response.ok) {
            const detail = await response.text();
            throw new Error(`Không lưu được dữ liệu đồng bộ (HTTP ${response.status}${detail ? ' – ' + detail.slice(0, 90) : ''}).`);
        }
    }

    /** Áp dữ liệu đồng bộ vào dữ liệu đang hiển thị. */
    function apply(globalData) {
        if (!globalData) return;
        state.removedCustomers.forEach((id) => globalData.removeCustomer(id));
        state.customers.forEach((record) => globalData.mergeCustomer(record));
        state.transactions.forEach((record) => globalData.mergeTransaction(record));
    }

    async function addCustomer(customer) {
        await postRow('synced_customers', { id: customer.id, payload: customer });
        state.updatedAt = new Date().toISOString();
    }

    async function addTransaction(transaction) {
        await postRow('synced_transactions', { id: transaction.id, payload: transaction });
        state.updatedAt = new Date().toISOString();
    }

    async function removeCustomer(customerId) {
        await postRow('removed_customers', { id: customerId });

        const response = await fetch(
            `${SUPABASE_URL}/rest/v1/synced_customers?id=eq.${encodeURIComponent(customerId)}`,
            { method: 'DELETE', headers }
        );
        if (!response.ok) {
            throw new Error(`Không xoá được dữ liệu đồng bộ (HTTP ${response.status}).`);
        }
        state.updatedAt = new Date().toISOString();
    }

    function getState() {
        return state;
    }

    function isConfigured() {
        return true;
    }

    global.BankSync = {
        readFile,
        apply,
        addCustomer,
        addTransaction,
        removeCustomer,
        getState,
        isConfigured
    };
})(window);
