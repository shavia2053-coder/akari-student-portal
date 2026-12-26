# Akari
Internships, graduate jobs and scholarships matched to a student's year, skills and goals, with an application tracker.

Plain HTML, CSS and JavaScript. No build step. Hosted on Vercel, with Supabase for listings, Google sign-in and student data.

| File | What it is |
|---|---|
| `config.js` | Your settings. The only file to edit by hand for setup |
| `data.js` | Skills, guides and the sample listings shown in preview mode |
| `app.js` | How the app works |
| `index.html`, `style.css` | Page frame and design |

With `supabaseUrl` or `supabaseKey` empty, the site runs in preview mode with invented listings.

Listings are managed in Supabase, in the `opportunities` table. Only rows with `published` set to true, and a deadline that has not passed, are shown.

Never put a Supabase secret key (`sb_secret_...` or `service_role`) in this repository.
