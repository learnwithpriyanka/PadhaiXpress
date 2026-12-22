-- Printer payout rates: what WE pay the printer per order (admin-editable,
-- separate from customer prices). Defaults are below customer rates;
-- admin can change them in Admin -> Custom Workbooks -> Printer Payout Rates.
alter table public.print_settings
  add column if not exists printer_bw_single_rate numeric not null default 0.7,
  add column if not exists printer_bw_double_rate numeric not null default 0.5,
  add column if not exists printer_colour_single_rate numeric not null default 3.5,
  add column if not exists printer_colour_double_rate numeric not null default 2.8,
  add column if not exists printer_binding_tape numeric not null default 20,
  add column if not exists printer_binding_spiral numeric not null default 28,
  add column if not exists printer_binding_book numeric not null default 42,
  add column if not exists printer_binding_none numeric not null default 0;
