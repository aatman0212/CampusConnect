# Supabase Auth & Protected Routes Setup

CampusConnect uses Supabase Auth (`@supabase/supabase-js` v2) for user sign-up, email/password sign-in, password recovery, session verification, and role-based route protection.

## 1. Create a Supabase Project & Run the Schema

1. Create a project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
   - Creates `public.profiles` linked to `auth.users(id)` with Row Level Security (`RLS`) enabled.
   - Creates `private.handle_new_user()` trigger to provision profiles automatically on signup without allowing client-side `admin` self-promotion.
   - Protects `profiles.role` from modification by non-admins via `private.protect_profile_and_timestamp()`.

## 2. Configure Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `http://localhost:8000/tech%20project/index.html` (or your production domain)
- **Additional Redirect URLs**:
  - `http://localhost:8000/**`
  - `http://127.0.0.1:8000/**`

## 3. Add Your Project URL & Publishable Key

> **Security Note:** Only use your **Project URL** and **Publishable key** (`sb_publishable_...` or legacy `anon` key). Never place a `service_role` or `sb_secret_...` key in frontend code.

Choose either method:
- **Option A (File config):** Edit [`tech project/js/supabase-config.js`](tech%20project/js/supabase-config.js) and fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- **Option B (In-app setup):** Open `login.html` and click **Configure Supabase Connection** to save the URL & Publishable Key in browser `localStorage`.

## 4. Promote an Admin User (Securely via `app_metadata`)

Admin authorization checks `user.app_metadata.role === 'admin'` (which cannot be edited by end users). After creating an account on `login.html`, promote an admin in **SQL Editor**:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where email = 'admin@campus.edu';

update public.profiles
set role = 'admin'
where email = 'admin@campus.edu';
```

Have that user sign out and sign back in so their JWT reflects the updated `app_metadata.role`.

## 5. Route Protection Matrix

| Page | Access Level | Unauthenticated Behavior |
|---|---|---|
| `index.html`, `calendar.html`, `map.html`, `reviews.html` | Public | Accessible; sidebar shows **Sign In / Register** |
| `login.html` | Guest / Auth | Signs in, registers, or resets password; redirects signed-in users |
| `book.html`, `find_group.html`, `my_events.html`, `new_event.html`, `profile.html`, `live_hub.html` | Protected (Authenticated) | Redirects to `login.html?redirect=...` |
| `approveeventadminpage.html`, `checkin.html` | Protected (Admin only) | Redirects unauthenticated users to `login.html`; blocks non-admins with an access guard |
