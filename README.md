# Hookah Land: запуск
1. supabase.com → New project. SQL Editor → выполнить `supabase/schema.sql`, затем `supabase/menu.sql` (повторный запуск menu.sql заменит правки блюд из админки).
2. Authentication → Sign In / Providers: выключить регистрацию новых пользователей. Users → Add user (почта и пароль).
3. SQL Editor: `insert into admins select id from auth.users where email='ВАША_ПОЧТА';`
4. Скопировать `.env.example` в `.env`, вписать Project URL и anon (publishable) key.
5. Установить Node.js 20+, затем `npm install` и `npm run dev`.
6. Публикация: залить папку на GitHub, импортировать в Vercel, добавить те же две переменные, Deploy.
7. QR-код сделать на адрес сайта. Админка: адрес_сайта/#/admin

Другое заведение: новая строка в venues и свой VITE_VENUE. Сейчас любой админ видит все заведения: перед передачей доступа второму владельцу права нужно разделить.
