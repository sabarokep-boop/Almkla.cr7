-- إضافة أعمدة إنجليزية لجدول الأخبار (للترجمة)
alter table public.news
  add column if not exists title_en text,
  add column if not exists body_en text;