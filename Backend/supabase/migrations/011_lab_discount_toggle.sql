-- Lab Workbook discount master ON/OFF switch.
-- discount_enabled = true  -> discount chalu (global % + per-book override)
-- discount_enabled = false -> discount poora band, customer ko pura price
-- Until this runs, code treats discount as ON (the % from migration 010
-- keeps working) and admin save shows a note instead of failing.
alter table public.lab_pricing_settings
  add column if not exists discount_enabled boolean not null default true;
