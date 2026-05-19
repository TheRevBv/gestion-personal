-- ─────────────────── TRANSACTIONS ────────────────────────────────────────────
create table if not exists public.transactions (
  id          bigserial primary key,
  context     text not null check (context in ('personal', 'negocio')),
  type        text not null check (type in ('ingreso', 'gasto')),
  description text not null,
  amount      numeric not null,
  category    text not null,
  date        date not null,
  created_at  timestamptz not null default now()
);

-- ─────────────────── TASKS ───────────────────────────────────────────────────
create table if not exists public.tasks (
  id         bigserial primary key,
  context    text not null check (context in ('personal', 'negocio')),
  title      text not null,
  quadrant   text not null check (quadrant in ('q1', 'q2', 'q3', 'q4')),
  hours      numeric not null default 1,
  done       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ─────────────────── INDEXES ─────────────────────────────────────────────────
create index if not exists idx_transactions_context on public.transactions(context);
create index if not exists idx_transactions_date    on public.transactions(date desc);
create index if not exists idx_tasks_context        on public.tasks(context);
create index if not exists idx_tasks_quadrant       on public.tasks(quadrant);
