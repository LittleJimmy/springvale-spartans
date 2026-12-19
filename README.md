This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Club portal setup

The club portal uses Supabase Auth and row-level security for three account
roles: player, coach, and administrator. Players can belong to multiple teams,
such as a mixed team and a men's or women's team. They can view club posts,
training plans, fixtures and playlists for each assigned team, and (when signed
in) those teams' sheets. Coaches and the administrator can publish club updates,
manage training sessions and their spreadsheet drill plans, upload team sheets,
and add player feedback from the Coaches tab. The administrator also has a
separate Admin tab for account roles and team assignments. Each new training
session requires either a spreadsheet upload or an HTTPS sheet link.

1. Copy `.env.example` to `.env.local` and set
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your
   Supabase project. These are public client credentials; never put a
   service-role key in a `NEXT_PUBLIC_` variable.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
   This creates the tables, private team-sheet and training-schedule storage
   buckets, player/team membership records, signup trigger, role and team-
   management functions, and row-level security policies. Existing players'
   current team assignments are migrated automatically.
3. Create the first admin as a normal account, then promote that account from
   the Supabase SQL Editor. Replace the email with the account's email:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'admin@example.com'
   );
   ```

   The database enforces a single administrator. All public sign-ups receive
   the `player` role; the administrator can promote/demote player and coach
   accounts and assign each account to one or more teams from the Admin tab.
   New players choose all their teams during sign-up. Do not grant users access
   to update their own profile role or team assignments.
4. Set each player's `resource_spreadsheet_url` in `profiles` as needed. The
   Rebound season calendar and fixture results are fetched from
   `reboundvictoria.com.au`; team playlists are matched by team name from the
   public `@SpartansRIBV` playlists page. These server routes cache source data
   briefly and do not require API keys.
5. Restart the Next.js dev server after changing environment variables.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
