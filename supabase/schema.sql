create table venues(id uuid primary key default gen_random_uuid(),slug text unique not null,name text not null,address text not null);
create table categories(id uuid primary key default gen_random_uuid(),venue_id uuid not null references venues on delete cascade,name text not null,note text,image text,sort int not null default 0,hidden boolean not null default false);
create table products(id uuid primary key default gen_random_uuid(),category_id uuid not null references categories on delete cascade,name text not null,description text,volume text,price int,image text,sort int not null default 0,hidden boolean not null default false);
create table images(id uuid primary key default gen_random_uuid(),venue_id uuid references venues on delete cascade,path text not null,url text not null);
create table admins(user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from admins where user_id=auth.uid())$$;
alter table venues enable row level security;alter table categories enable row level security;alter table products enable row level security;alter table images enable row level security;alter table admins enable row level security;
create policy r on venues for select using(true);
create policy r on categories for select using(not hidden);
create policy r on products for select using(not hidden);
create policy a on venues for all using(is_admin()) with check(is_admin());
create policy a on categories for all using(is_admin()) with check(is_admin());
create policy a on products for all using(is_admin()) with check(is_admin());
create policy a on images for all using(is_admin()) with check(is_admin());
insert into storage.buckets(id,name,public) values('menu','menu',true);
create policy menu_admin on storage.objects for all using(bucket_id='menu' and is_admin()) with check(bucket_id='menu' and is_admin());

insert into venues(slug,name,address) values('hookah-land','Hookah Land','Москва, Московский, Лаптева, 7');
insert into categories(venue_id,name,sort,image) select v.id,x.n,x.i-1,case x.n when 'Римская пицца' then '/img/pizza.jpg' when 'Салаты' then '/img/salad.jpg' when 'Шашлыки' then '/img/grill.jpg' end
from venues v,unnest(array['Кальяны','Добавки к кальяну','Напитки','Пиво','Авторский чай','Чай','Китайский чай','Коктейли','Лимонады','Римская пицца','Салаты','Десерты','Шашлыки']) with ordinality x(n,i);
update categories set note=E'Дополнительные условия:\n1–4 кальяна\n5–6 — два кальяна\n7–9 — три кальяна' where name='Кальяны';
insert into products(category_id,name,price,sort) select c.id,x.n,x.p,x.s from categories c,(values('Классический',2000,0),('Эксклюзив',2300,1),('Парфюм / Лимит',2500,2),('Хука сигара',3000,3)) x(n,p,s) where c.name='Кальяны';
grant select on venues,categories,products to anon;
grant all on venues,categories,products,images,admins to authenticated;
