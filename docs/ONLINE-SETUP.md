# Setting up online storage and the login (Supabase)

About 15 minutes. Everything here is free.
You only do this once. After it, her wall, her jar, the developed photos and your notes
are saved online and shared between her phone and laptop, and the site needs a login.

---

## 1. Make a Supabase account
1. Go to **supabase.com** and press **Start your project**.
2. Sign up (with GitHub, or with your email).

## 2. Make the project
1. Press **New project**.
2. **Name:** anything, for example `for-rujuta`.
3. **Database password:** press *Generate a password* and save it somewhere safe
   (a password manager or notes app). The site doesn't need it, but you may need it someday.
4. **Region:** pick **Mumbai** (closest to you both, so it's fastest).
5. Plan: **Free**. Press **Create new project** and wait a minute or two while it sets up.

## 3. Create the storage (copy, paste, run)
1. In the left menu, open **SQL Editor**, then **New query**.
2. Open the file `supabase/setup.sql` from this project, copy **all** of it, and paste it in.
3. Press **Run**. It should say *Success. No rows returned*.

## 4. Stop strangers from signing up
1. Left menu: **Authentication**, then **Sign In / Providers** (on some versions it's under *Settings*).
2. Turn **off** "Allow new users to sign up". Leave the **Email** provider turned on.
3. Save.

Now the only accounts that can ever exist are the two you make next.

## 5. Make the two accounts
Left menu: **Authentication**, then **Users**, then **Add user**, then **Create new user**.

1. **Your account:** your email and a password you choose. Tick **Auto Confirm User**. Create.
2. **Rujuta's account:** her email and a password you choose for her (you'll give it to her
   with the link). Tick **Auto Confirm User**. Create.

## 6. Make yourself the editor
This lets *your* account (not hers) change the notes and add the Darkroom photos.

1. Back in **SQL Editor**, then **New query**, paste this, and put **your** email between the quotes:

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role":"editor"}'::jsonb
where email = 'your-email@example.com';
```

2. Press **Run**. It should say *Success* (1 row).

## 7. Connect the site
1. Left menu: **Project Settings**, then **API** (on some versions: *Data API* and *API Keys*).
2. Copy the **Project URL** (looks like `https://abcdefgh.supabase.co`).
3. Copy the **anon / public** key (on newer versions it's called the **Publishable key**).
4. Send both to Claude in the chat, and Claude will put them in `js/config.js`.

These two are **safe to share**: they're meant to be public, and the rules from step 3
decide who can see what.
**Never** share the key called **service_role** or **secret**.

---

## Good to know
- **She logs in once per device.** After that her phone and laptop remember her.
- **Your edit mode works online too:** open the site with `?edit` at the end and log in
  with *your* account. Notes and photos then save straight online.
- **Free projects pause after 7 days of nobody visiting.** If she visits every day it
  never happens. If it ever does, open supabase.com and press **Restore project**
  (nothing is lost). We can add an automatic daily visit later so it never pauses.
