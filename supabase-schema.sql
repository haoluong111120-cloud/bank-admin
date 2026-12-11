-- ============================================================================
-- Supabase schema cho trang quản trị ngân hàng (demo)
-- Dán toàn bộ nội dung này vào SQL Editor của Supabase rồi bấm Run.
-- Dữ liệu thêm mới được lưu theo từng bản ghi để nhiều thiết bị cùng đọc.
-- Lưu ý: chính sách bên dưới cho phép ghi công khai (phù hợp bản demo).
-- ============================================================================

create table if not exists public.synced_transactions (
    id text primary key,
    payload jsonb not null,
    created_at timestamptz not null default now()
);

create table if not exists public.synced_customers (
    id text primary key,
    payload jsonb not null,
    created_at timestamptz not null default now()
);

create table if not exists public.removed_customers (
    id text primary key,
    removed_at timestamptz not null default now()
);

alter table public.synced_transactions enable row level security;
alter table public.synced_customers enable row level security;
alter table public.removed_customers enable row level security;

drop policy if exists "public read synced_transactions" on public.synced_transactions;
drop policy if exists "public insert synced_transactions" on public.synced_transactions;
drop policy if exists "public delete synced_transactions" on public.synced_transactions;
drop policy if exists "public read synced_customers" on public.synced_customers;
drop policy if exists "public insert synced_customers" on public.synced_customers;
drop policy if exists "public delete synced_customers" on public.synced_customers;
drop policy if exists "public read removed_customers" on public.removed_customers;
drop policy if exists "public insert removed_customers" on public.removed_customers;

create policy "public read synced_transactions"
    on public.synced_transactions for select using (true);

create policy "public insert synced_transactions"
    on public.synced_transactions for insert with check (true);

create policy "public delete synced_transactions"
    on public.synced_transactions for delete using (true);

create policy "public read synced_customers"
    on public.synced_customers for select using (true);

create policy "public insert synced_customers"
    on public.synced_customers for insert with check (true);

create policy "public delete synced_customers"
    on public.synced_customers for delete using (true);

create policy "public read removed_customers"
    on public.removed_customers for select using (true);

create policy "public insert removed_customers"
    on public.removed_customers for insert with check (true);
