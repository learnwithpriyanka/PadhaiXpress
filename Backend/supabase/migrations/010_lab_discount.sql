-- Lab Workbook discount system.
-- Global discount % (all books) lives in lab_pricing_settings and
-- defaults to 10. Per-book override in products.discount_percent:
-- null = global discount applies, a number (incl. 0) = that book's own.
-- Until this runs, code treats discount as 0, so nothing breaks.
alter table public.lab_pricing_settings
  add column if not exists discount_percent numeric not null default 10
  check (discount_percent >= 0 and discount_percent <= 100);
update public.lab_pricing_settings set discount_percent = 10 where id = 1;
alter table public.products
  add column if not exists discount_percent numeric
  check (discount_percent is null or (discount_percent >= 0 and discount_percent <= 100));
