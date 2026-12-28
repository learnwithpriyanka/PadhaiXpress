-- Home page Special Offer banner (admin-controlled).
-- offer_banner_enabled = false -> banner home page se gayab
-- offer_title                  -> festival text, jaise 'New Year Special Offer'
-- offer_coupon_code            -> khaali = banner me coupon nahi dikhega
-- Discount % banner me lab_pricing_settings.discount_percent se hi
-- aata hai, isliye galat offer nahi dikhta.
alter table public.lab_pricing_settings
  add column if not exists offer_banner_enabled boolean not null default true;
alter table public.lab_pricing_settings
  add column if not exists offer_title text not null default 'New Year Special Offer';
alter table public.lab_pricing_settings
  add column if not exists offer_coupon_code text not null default '';
