/* ==========================================================================
   Dữ liệu mô phỏng cho trang quản trị.
   Toàn bộ dữ liệu được sinh cục bộ, có hạt giống cố định (seeded) để mỗi lần
   tải lại trang đều cho cùng kết quả.
   ========================================================================== */
(function (global) {
    'use strict';

    const ROWS_PER_PAGE = 7;
    const CUSTOMER_COUNT = 1000;
    const TRANSACTION_COUNT = 1000;

    const numberFormatter = new Intl.NumberFormat('en-US');
    const MOCK_DATES = ['10/12/2025 10:00:00', '12/11/2025 08:30:00', '01/01/2026 15:45:00'];

    /** Định dạng số nguyên lớn với dấu phẩy phân cách hàng nghìn: 1234567 -> "1,234,567". */
    function formatNumber(value) {
        if (typeof value !== 'number' || !isFinite(value)) return value;
        return numberFormatter.format(value);
    }

    function formatVnd(value) {
        return formatNumber(value) + ' VND';
    }

    /** Băm chuỗi thành số nguyên 32 bit (FNV-1a). */
    function hashString(text) {
        let hash = 2166136261;
        for (let i = 0; i < text.length; i++) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
    }

    /** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32). */
    function createRandom(seed) {
        let state = seed >>> 0;
        return function random() {
            state = (state + 0x6D2B79F5) | 0;
            let t = Math.imul(state ^ (state >>> 15), 1 | state);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function pick(random, list) {
        return list[Math.floor(random() * list.length)];
    }

    function randomAmount(random) {
        // 0 – 1.000 tỉ VND, làm tròn tới nghìn đồng.
        return Math.floor(random() * 1000000) * 1000;
    }

    /* ----------------------------------------------------------------------
       Khách hàng
       ---------------------------------------------------------------------- */

    const INITIAL_CUSTOMERS = [
        { name: 'Nguyễn Minh Phụng', id: 'KH00001', accountNumber: '3467686868', type: 'Cá nhân', balance: '16,295,653 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Đỗ Công Bằng', id: 'KH00300', accountNumber: '9945673967', type: 'Cá nhân', balance: '21,169,735 VND', status: 'Hoạt động', biometrics: 'Chưa xác minh' },
        { name: 'Nguyễn Thị Thúy', id: 'KH03008', accountNumber: '19035001820019', type: 'Tiết kiệm cơ bản', balance: 'Không hiển thị số dư', status: 'Tạm khóa', biometrics: 'Đã xác minh' },
        { name: 'Công Ty Công Nghệ Việt Nam', id: 'KH00004', accountNumber: '30008686', type: 'Pháp lý Doanh nghiệp', balance: 'Không hiển thị số dư', status: 'Đã hoàn thành', biometrics: 'Đã xác minh' },
        { name: 'Trần Thanh Trình', id: 'KH00005', accountNumber: '19035694786013', type: 'Cá nhân', balance: 'Không hiển thị số dư', status: 'Tạm khóa', biometrics: 'Đã xác minh' },
        { name: 'Phạm Bích Ngọc', id: 'KH00006', accountNumber: '19034732011016', type: 'Cá nhân cao cấp', balance: '12,327,139,812 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Hồ Bảo Trân', id: 'KH00007', accountNumber: '148579717', type: 'Cá nhân', balance: '23,430,935 VND', status: 'Hoạt động', biometrics: 'Chưa xác minh' },
        { name: 'Nguyễn Thị Hiền', id: 'KH030096', accountNumber: '19034928562010', type: 'Cá nhân Cao cấp', balance: '307,956,431 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Tống Thị Hiền', id: 'KH30013576', accountNumber: '19034763287011', type: 'Tiết kiệm lâu dài', balance: '8,142,351,816 VND', status: 'Tạm khóa', biometrics: 'Đã xác minh' },
        { name: 'Bùi Văn Bình', id: 'KH000300948', accountNumber: '6666080596', type: 'Cá nhân', balance: '12,825,101 VND', status: 'Hoạt động', biometrics: 'Chưa xác minh' },

        { name: 'Ninh Thu Hương', id: 'KH00011', accountNumber: '5010666666', type: 'Cá nhân', balance: '3,176,362 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Nguyễn Văn Chung', id: 'KH00012', accountNumber: '501088888888', type: 'Cá nhân cao cấp', balance: '1,410,861,753 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Nguyễn Thị Thảo', id: 'KH00013', accountNumber: '501079797979', type: 'Cá nhân Cao cấp', balance: 'Không hiển thị số dư', status: 'Tạm khóa', biometrics: 'Chưa xác minh' },
        { name: 'Phan Nguyễn Uyển My', id: 'KH0003002', accountNumber: '5010333333', type: 'Cá nhân', balance: '9,108,835 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Lê Thị Hiền', id: 'KH0300634', accountNumber: '5010888889', type: 'Doanh nghiệp lớn', balance: '12,265,135,684 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Bùi Hoàng Sơn', id: 'KH300753', accountNumber: '5010123456', type: 'Tiết kiệm cơ bản', balance: 'Không hiển thị số dư', status: 'Tạm khóa', biometrics: 'Chưa xác minh' },
        { name: 'Nguyễn Thị Xuân', id: 'KH00017', accountNumber: '5010111111', type: 'Cá nhân', balance: '23,651,973 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Đỗ Thị Thảo', id: 'KH00018', accountNumber: '5010222222', type: 'Tiết kiệm lâu dài', balance: '75,351,253,197 VND', status: 'Hoạt động', biometrics: 'Chưa xác minh' },
        { name: 'Nguyễn Ngọc Tài', id: 'KH0030082', accountNumber: '5012345678', type: 'Cá nhân Cao cấp', balance: '150,632,486 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Trần Đại Hiệp', id: 'KH00020', accountNumber: '50103999999999', type: 'Cá nhân Cao cấp', balance: '23,015,992,157,822 VND', status: 'Hoạt động', biometrics: 'Đang trong quá trình xác minh' },
        { name: 'Lý Hồng Nhi', id: 'KH300967', accountNumber: '999967679', type: 'Cá nhân', balance: '23,157,839 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Nguyễn Thị Bích Liên', id: 'KH300812', accountNumber: '19071611605019', type: 'Cá nhân', balance: '2,124,932 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Tuấn Duy Quang', id: 'KH300975816', accountNumber: '19035521057016', type: 'Cá nhân', balance: '20,625,182 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Nguyễn Huỳnh Bảo Quyên', id: 'KH360930071', accountNumber: '19035521057016', type: 'Cá nhân', balance: '30,409,824 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Lê Hồng Mai', id: 'KH98300763', accountNumber: '19039982663010', type: 'Cá nhân', balance: '86,634,822 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Nguyễn Thị Thùy', id: 'KH3007963001', accountNumber: '19035001820019', type: 'Cá nhân', balance: '11,621,758 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' },
        { name: 'Lý Thị Thu Hường', id: 'KH510930014', accountNumber: '8833182866', type: 'Cá nhân', balance: '15,935,716 VND', status: 'Hoạt động', biometrics: 'Đã xác minh' }
    ];

    /** Đọc số tiền từ chuỗi hiển thị ("16,295,653 VND" -> 16295653). */
    function parseBalance(text) {
        const digits = String(text).replace(/[^\d]/g, '');
        return digits ? Number(digits) : null;
    }

    const SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
    const MIDDLE_NAMES = ['Văn', 'Thị', 'Minh', 'Ngọc', 'Quang', 'Thu', 'Hữu', 'Đức', 'Thanh', 'Hoài', 'Bảo', 'Gia'];
    const GIVEN_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Hải', 'Hiếu', 'Hoa', 'Hùng', 'Lan', 'Linh', 'Long', 'Mai', 'Nam', 'Nga', 'Phong', 'Quân', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Trung', 'Tú', 'Vy', 'Yến', 'Phúc', 'Thắng', 'Uyên'];
    const CUSTOMER_TYPES = ['Cá nhân', 'Cá nhân Cao cấp', 'Cá nhân cao cấp', 'Tiết kiệm cơ bản', 'Tiết kiệm lâu dài', 'Doanh nghiệp nhỏ', 'Doanh nghiệp lớn'];
    const STATUSES = ['Hoạt động', 'Hoạt động', 'Hoạt động', 'Tạm khóa'];
    const BIOMETRICS = ['Đã xác minh', 'Đã xác minh', 'Chưa xác minh', 'Đang trong quá trình xác minh'];

    function createRandomCustomers(count, usedIds) {
        const random = createRandom(hashString('customers'));
        const customers = [];
        let nextNumber = INITIAL_CUSTOMERS.length + 1;
        let created = 0;

        while (created < count) {
            // Bỏ qua các mã đã tồn tại để bảo đảm mỗi khách hàng có ID duy nhất.
            let id;
            do {
                id = 'KH' + String(nextNumber).padStart(5, '0');
                nextNumber++;
            } while (usedIds.has(id));

            usedIds.add(id);
            const balanceValue = Math.floor(random() * 500) * 1000000 + 500000;

            customers.push({
                name: `${pick(random, SURNAMES)} ${pick(random, MIDDLE_NAMES)} ${pick(random, GIVEN_NAMES)}`,
                id,
                accountNumber: String(5000000000 + created).padStart(10, '0'),
                type: pick(random, CUSTOMER_TYPES),
                balance: formatVnd(balanceValue),
                balanceValue,
                status: pick(random, STATUSES),
                biometrics: pick(random, BIOMETRICS)
            });
            created++;
        }
        return customers;
    }

    /* ----------------------------------------------------------------------
       Dữ liệu tài chính hiển thị trong hộp thoại "Xem"
       ---------------------------------------------------------------------- */

    const TONES = { green: 'green', red: 'red', amber: 'amber', gray: 'gray', blue: 'blue' };

    function detail(name, value, options) {
        return Object.assign({ name, value }, options || {});
    }

    function createSpecialTaxData() {
        const current = 943120340100000;
        return {
            details: [
                detail('Pháp lý doanh nghiệp', 'Đã hoàn thành', { tone: TONES.green, emphasis: 'bold' }),
                detail('Số dư báo cáo thuế', formatVnd(current), { tone: TONES.green, emphasis: 'bold' }),
                detail('Số dư hiện tại', formatVnd(current), { tone: TONES.green, emphasis: 'bold', clickable: true }),
                detail('Thuế thu nhập cá nhân', formatVnd(1175561854000), { tone: TONES.green, emphasis: 'semibold' }),
                detail('Tiến độ giải ngân', 'Đã bút toán sau mã số thuế mới. Được cấp phép giao dịch vào lúc 29/01/2026 15:06:22', { tone: TONES.green, emphasis: 'semibold' }),
                detail('Tiến độ đồng bộ dữ liệu', 'Đã hoàn thành', { tone: TONES.green, emphasis: 'semibold' }),
                detail('Số liệu cổng thông tin điện tử', 'Đã hoàn thành', { tone: TONES.green, emphasis: 'semibold' }),
                detail('Báo cáo số liệu Quý I 2026', 'Hoàn tất', { tone: TONES.green, emphasis: 'semibold' }),
                detail('Tổng kết hồ sơ doanh nghiệp', 'Hoàn tất', { tone: TONES.green, emphasis: 'semibold' }),
                detail('Lệnh rút tiền mặt', '02 lệnh đã phê duyệt', { tone: TONES.green, emphasis: 'semibold' })
            ],
            totalDueFormatted: formatVnd(current)
        };
    }

    function createTaxData(customer) {
        if (customer.id === 'KH00004') return createSpecialTaxData();

        const random = createRandom(hashString('tax:' + customer.id));
        const taxReportBalance = randomAmount(random);
        const currentBalance = typeof customer.balanceValue === 'number' ? customer.balanceValue : randomAmount(random);
        const personalIncomeTax = random() > 0.35 ? randomAmount(random) : 0;

        const disbursed = random() > 0.15;
        const disbursementValue = disbursed
            ? `Đã giải ngân vào lúc ${pick(random, MOCK_DATES)}`
            : `Đang xử lý ${Math.floor(random() * 100)}%`;

        const synced = random() > 0.2;
        const syncValue = synced
            ? `Đã hoàn thành. Cập nhật vào lúc ${pick(random, MOCK_DATES)}`
            : `Đang đồng bộ (${Math.floor(random() * 100)}%)`;

        const portalSynced = random() > 0.25;
        const quarterReported = random() > 0.3;
        const profileDone = random() > 0.2;
        const withdrawOrders = pick(random, ['01 lệnh đã phê duyệt', '02 lệnh đã phê duyệt', '03 lệnh đã phê duyệt']);

        return {
            details: [
                detail('Pháp lý doanh nghiệp', 'Đã hoàn thành', { tone: TONES.green, emphasis: 'bold' }),
                detail('Số dư báo cáo thuế', formatVnd(taxReportBalance), { tone: TONES.green, emphasis: 'bold' }),
                detail('Số dư hiện tại', formatVnd(currentBalance), { tone: TONES.green, emphasis: 'bold', clickable: true }),
                detail('Thuế thu nhập cá nhân', formatVnd(personalIncomeTax), {
                    tone: personalIncomeTax > 0 ? TONES.red : TONES.green,
                    emphasis: 'semibold'
                }),
                detail('Tiến độ giải ngân', disbursementValue, {
                    tone: disbursed ? TONES.green : TONES.amber,
                    emphasis: disbursed ? 'semibold' : 'medium'
                }),
                detail('Tiến độ đồng bộ dữ liệu', syncValue, {
                    tone: synced ? TONES.green : TONES.gray,
                    emphasis: 'semibold'
                }),
                detail('Số liệu cổng thông tin điện tử', portalSynced ? 'Đã hoàn thành' : 'Đang cập nhật', {
                    tone: portalSynced ? TONES.green : TONES.amber,
                    emphasis: 'semibold'
                }),
                detail('Báo cáo số liệu Quý I 2026', quarterReported ? 'Hoàn tất' : 'Đang tổng hợp', {
                    tone: quarterReported ? TONES.green : TONES.amber,
                    emphasis: 'semibold'
                }),
                detail('Tổng kết hồ sơ doanh nghiệp', profileDone ? 'Hoàn tất' : 'Đang xử lý', {
                    tone: profileDone ? TONES.green : TONES.amber,
                    emphasis: 'semibold'
                }),
                detail('Lệnh rút tiền mặt', withdrawOrders, { tone: TONES.green, emphasis: 'semibold' })
            ],
            totalDueFormatted: formatVnd(currentBalance)
        };
    }

    const usedCustomerIds = new Set(INITIAL_CUSTOMERS.map((customer) => customer.id));
    const GENERATED_CUSTOMER_COUNT = CUSTOMER_COUNT - INITIAL_CUSTOMERS.length;

    const CUSTOMERS = INITIAL_CUSTOMERS
        .map((customer) => Object.assign({}, customer, {
            balanceValue: parseBalance(customer.balance)
        }))
        .concat(createRandomCustomers(GENERATED_CUSTOMER_COUNT, usedCustomerIds))
        .map((customer) => Object.assign(customer, {
            taxData: createTaxData(customer)
        }));

    const CUSTOMER_MAP = CUSTOMERS.reduce((map, customer) => {
        map[customer.id] = customer;
        return map;
    }, {});

    /* ----------------------------------------------------------------------
       Giao dịch
       ---------------------------------------------------------------------- */

    const TRANSACTION_TYPES = ['Chuyển khoản', 'Rút tiền ATM', 'Thanh toán hóa đơn', 'Nhận tiền', 'Thanh toán thẻ tín dụng'];
    const TRANSACTION_STATUSES = ['Thành công', 'Thành công', 'Thành công', 'Đang chờ', 'Thất bại'];
    const TRANSACTION_AMOUNTS = [100000, 500000, 1000000, 2500000, 5000000, 10000000, 50000000];
    const EXTERNAL_NAMES = ['Lê Văn Bình', 'Nguyễn Thu Phương', 'Phạm Minh Toàn', 'Đỗ Xuân Hợp', 'Trần Kim Ngân', 'Vũ Đức Thắng'];

    function pad(value) {
        return String(value).padStart(2, '0');
    }

    function formatDateTime(date) {
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
            `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function createTransactions(count) {
        const random = createRandom(hashString('transactions'));
        const now = Date.now();
        const transactions = [];

        for (let i = 1; i <= count; i++) {
            const date = new Date(now - Math.floor(random() * 30) * 86400000 - Math.floor(random() * 86400000));
            const time = formatDateTime(date);
            const type = pick(random, TRANSACTION_TYPES);
            const isDebit = type !== 'Nhận tiền';
            const amountValue = pick(random, TRANSACTION_AMOUNTS);

            transactions.push({
                id: 'TXN' + String(1000 + i).padStart(4, '0'),
                time,
                date: time.slice(0, 10),
                sender: random() < 0.8
                    ? 'KH' + String(Math.floor(random() * CUSTOMER_COUNT) + 1).padStart(5, '0')
                    : pick(random, EXTERNAL_NAMES),
                recipient: random() < 0.8
                    ? 'KH' + String(Math.floor(random() * CUSTOMER_COUNT) + 1).padStart(5, '0')
                    : 'Ngân hàng khác',
                type,
                amountValue,
                amount: `${isDebit ? '-' : '+'}${formatNumber(amountValue)} VND`,
                isDebit,
                status: pick(random, TRANSACTION_STATUSES)
            });
        }

        return transactions.sort((a, b) => b.time.localeCompare(a.time));
    }

    const TRANSACTIONS = createTransactions(TRANSACTION_COUNT);

    /* ----------------------------------------------------------------------
       Thêm khách hàng mới
       ---------------------------------------------------------------------- */

    /** Sinh ID khách hàng kế tiếp chưa được sử dụng (KH01001, KH01002, ...). */
    function nextCustomerId() {
        let number = CUSTOMER_COUNT + 1;
        let id;
        do {
            id = 'KH' + String(number).padStart(5, '0');
            number++;
        } while (CUSTOMER_MAP[id]);
        return id;
    }

    /** Thêm khách hàng vào bộ nhớ và trả về bản ghi hoàn chỉnh (kèm dữ liệu tài chính). */
    function addCustomer(input) {
        const balanceValue = Math.max(0, Math.round(Number(input.balanceValue) || 0));
        const customer = {
            name: input.name,
            id: input.id,
            accountNumber: input.accountNumber,
            type: input.type,
            balance: formatVnd(balanceValue),
            balanceValue,
            status: input.status,
            biometrics: input.biometrics
        };

        customer.taxData = createTaxData(customer);
        CUSTOMERS.unshift(customer);
        CUSTOMER_MAP[customer.id] = customer;
        return customer;
    }

    /* ----------------------------------------------------------------------
       Thêm giao dịch mới
       ---------------------------------------------------------------------- */

    /** Sinh mã giao dịch kế tiếp (TXN2001, TXN2002, ...). */
    function nextTransactionId() {
        let max = 1000;
        TRANSACTIONS.forEach((transaction) => {
            const number = Number(String(transaction.id).replace(/\D/g, ''));
            if (Number.isFinite(number) && number > max) max = number;
        });
        return 'TXN' + String(max + 1).padStart(4, '0');
    }

    /** Thêm giao dịch vào đầu danh sách và trả về bản ghi hoàn chỉnh. */
    function addTransaction(input) {
        const amountValue = Math.max(0, Math.round(Number(input.amountValue) || 0));
        const isDebit = input.type !== 'Nhận tiền';

        const transaction = {
            id: input.id,
            time: input.time,
            date: input.time.slice(0, 10),
            sender: input.sender,
            recipient: input.recipient,
            type: input.type,
            amountValue,
            amount: `${isDebit ? '-' : '+'}${formatNumber(amountValue)} VND`,
            isDebit,
            status: input.status
        };

        TRANSACTIONS.unshift(transaction);
        return transaction;
    }

    /** Gộp khách hàng từ dữ liệu đồng bộ (bỏ qua nếu ID đã tồn tại). */
    function mergeCustomer(record) {
        if (!record || !record.id || CUSTOMER_MAP[record.id]) return false;

        const customer = Object.assign({}, record);
        delete customer.taxData;
        customer.taxData = createTaxData(customer);
        CUSTOMERS.unshift(customer);
        CUSTOMER_MAP[customer.id] = customer;
        return true;
    }

    /** Gộp giao dịch từ dữ liệu đồng bộ (bỏ qua nếu mã đã tồn tại). */
    function mergeTransaction(record) {
        if (!record || !record.id) return false;
        if (TRANSACTIONS.some((transaction) => transaction.id === record.id)) return false;
        TRANSACTIONS.unshift(record);
        return true;
    }

    /* ---------------------------------------------------------------------- */

    global.BankData = {
        ROWS_PER_PAGE,
        formatNumber,
        formatVnd,
        CUSTOMERS,
        CUSTOMER_MAP,
        TRANSACTIONS,
        nextCustomerId,
        addCustomer,
        nextTransactionId,
        addTransaction,
        mergeCustomer,
        mergeTransaction,
        /** Xóa khách hàng khỏi bộ nhớ (dữ liệu mô phỏng, không gọi máy chủ). */
        removeCustomer(customerId) {
            const index = CUSTOMERS.findIndex((customer) => customer.id === customerId);
            if (index === -1) return false;
            CUSTOMERS.splice(index, 1);
            delete CUSTOMER_MAP[customerId];
            return true;
        }
    };
})(window);
