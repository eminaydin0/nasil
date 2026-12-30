-- Bazı yorumlar admin panelinden silinemiyordu: üye beğenisi olan yorumu comment_likes kaydı tutuyordu.
-- Bundan sonra yorum silinince beğeni kayıtları da onunla silinir. Hiçbir yorumu ya da beğeniyi şimdi silmez.
-- Supabase > SQL Editor'de bir kez çalıştırılır; tekrar çalıştırmak zarar vermez.
begin;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where contype = 'f'
      and conrelid = 'public.comment_likes'::regclass
      and confrelid = 'public.comments'::regclass
  loop
    execute format('alter table public.comment_likes drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.comment_likes
  add constraint comment_likes_comment_id_fkey
  foreign key (comment_id) references public.comments(id) on delete cascade;

commit;

-- Kontrol: comment_likes satırında "CASCADE" yazmalı
select conrelid::regclass as tablo,
       case confdeltype when 'c' then 'CASCADE' when 'n' then 'SET NULL' else 'ENGELLİYOR' end as yorum_silinince
from pg_constraint
where contype = 'f' and confrelid = 'public.comments'::regclass;
