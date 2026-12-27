-- صور الأخبار: عمود صورة + مجلد تخزين عام + صلاحيات المدير فقط.
-- شغّل هذا الملف في Supabase SQL Editor بعد security_hardening.sql.
-- آمن لإعادة التشغيل أكثر من مرة.

-- 1) عمود رابط الصورة في جدول الأخبار
alter table public.news
  add column if not exists image_url text;

-- 2) تحقق من صحة رابط الصورة (يُسمح فقط بصور مخزن الأخبار في مشروعنا)
create or replace function public.validate_news_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.title := btrim(coalesce(new.title, ''));
  new.body := btrim(coalesce(new.body, ''));
  new.image_url := nullif(btrim(coalesce(new.image_url, '')), '');
  if char_length(new.title) < 1 or char_length(new.title) > 200 then
    raise exception 'bad-title' using errcode = '23514';
  end if;
  if char_length(new.body) > 5000 then
    raise exception 'bad-body' using errcode = '23514';
  end if;
  if new.image_url is not null and (
       char_length(new.image_url) > 1000
       or new.image_url !~* '^https://mmzfyatemnehbanaxagc\.supabase\.co/storage/v1/object/public/news/'
     ) then
    raise exception 'bad-image-url' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- 3) مجلد تخزين عام لصور الأخبار (حد 5 ميجابايت، صور فقط)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'news',
  'news',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 4) قراءة عامة للملفات، ورفع/تعديل/حذف للمدير فقط
drop policy if exists news_images_public_read on storage.objects;
create policy news_images_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'news');

drop policy if exists news_images_admin_insert on storage.objects;
create policy news_images_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'news' and public.is_admin());

drop policy if exists news_images_admin_update on storage.objects;
create policy news_images_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'news' and public.is_admin())
  with check (bucket_id = 'news' and public.is_admin());

drop policy if exists news_images_admin_delete on storage.objects;
create policy news_images_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'news' and public.is_admin());
