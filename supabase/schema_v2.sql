-- SehatSaathi v2 Schema Upgrade (Sprint 1)
-- Safe & idempotent: preserves existing tables/rows while adding Caregiver Auth,
-- PKR Subscriptions/Payments, DB-persisted Medication Logs, Patient Pairing,
-- Trilingual Logs, and Emergency 1122 Guardrails.

-- 1. Caregivers Table
create table if not exists caregivers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  full_name text not null,
  email text unique not null,
  phone text not null,
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'ur', 'roman')),
  created_at timestamptz not null default now()
);

-- 2. Upgrade Patients Table (Caregiver ownership, QR/Magic pairing code, personalized thresholds)
alter table patients add column if not exists caregiver_id uuid references caregivers(id) on delete set null;
alter table patients add column if not exists pairing_code text;
alter table patients add column if not exists preferred_lang text not null default 'ur';
alter table patients add column if not exists voice_persona text not null default 'Kore';
alter table patients add column if not exists target_systolic int not null default 140;
alter table patients add column if not exists target_diastolic int not null default 90;
alter table patients add column if not exists target_sugar_max int not null default 180;
alter table patients add column if not exists allergies text[] not null default '{}';
alter table patients add column if not exists doctor_name text;
alter table patients add column if not exists doctor_phone text;

create unique index if not exists idx_patients_pairing_code on patients (pairing_code) where pairing_code is not null;

-- 3. DB-Persisted Daily Medication Dose Logs
create table if not exists medication_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  med_id text not null,
  med_name text not null,
  slot text not null check (slot in ('subah', 'dopahar', 'raat')),
  dose_date date not null default current_date,
  taken boolean not null default true,
  taken_at timestamptz not null default now(),
  unique (patient_id, med_id, dose_date)
);

create index if not exists idx_med_logs_patient_date on medication_logs (patient_id, dose_date desc);

-- 4. Subscriptions Table (PKR Plans)
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references caregivers(id) on delete cascade,
  plan_code text not null check (plan_code in ('free', 'family', 'clinic')),
  plan_name text not null,
  price_pkr int not null,
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'active' check (status in ('trial', 'active', 'cancelled')),
  started_at timestamptz not null default now(),
  renews_at timestamptz not null default (now() + interval '30 days')
);

-- 5. Payments & Invoices Table (JazzCash / Easypaisa / Card)
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references caregivers(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  amount_pkr int not null,
  payment_method text not null check (payment_method in ('jazzcash', 'easypaisa', 'card', 'trial')),
  account_masked text not null,
  invoice_number text unique not null,
  status text not null default 'paid' check (status in ('paid', 'pending', 'failed')),
  paid_at timestamptz not null default now()
);

-- 6. Trilingual Check-in Columns & Emergency/Shareable Brief Columns
alter table checkin_logs add column if not exists transcript_roman text;
alter table checkin_logs add column if not exists transcript_en text;
alter table checkin_logs add column if not exists agent_reply_roman text;
alter table checkin_logs add column if not exists agent_reply_en text;

alter table alerts add column if not exists is_emergency boolean not null default false;
alter table alerts add column if not exists share_token text;
create unique index if not exists idx_alerts_share_token on alerts (share_token) where share_token is not null;
