# Handit

A campus marketplace for borrowing and lending everyday items. A student who needs a camera for an afternoon can search nearby, see what's available and send a request. The lender can approve it and coordinate pickup.

[Live app](https://www.handit.co.in/) · [Design notes and screenshots](https://handit-by-gourav.twinoffer128.chatgpt.site)

This repository contains a standalone snapshot of my college project. It includes the application source and database migrations. The live app may have newer changes. I used Google Stitch to draft the screens and Antigravity to help implement them in React and TypeScript.

## A short tour of the code

| Flow | Where to start | What to look for |
| --- | --- | --- |
| Find an item | [Explore](src/pages/explore/ExplorePage.tsx) and [distance helpers](src/lib/geo.ts) | How search, distance and availability work together. |
| Post a listing | [Location preview](src/pages/listings/CreateListingStep1.tsx) and [publish step](src/pages/listings/CreateListingStep4.tsx) | How the four-step form handles photos and separates the approximate pickup area from the exact coordinates. |
| Request and approve | [Borrow service](src/services/borrowService.ts) and [activity](src/pages/activity/ActivityPage.tsx) | How a borrower and lender interact with the same request. |
| Sign in with Google | [Supabase client](src/lib/supabase.ts) and [auth callback](src/pages/auth/AuthCallbackPage.tsx) | How the app waits for a session after the browser returns from Google. |

### A bug I fixed

Google sign-in could return a student to the app with no active session. I configured Supabase to use PKCE and added a callback route that checks the session and listens for sign-in events. The page redirects after the session is ready and offers a retry if sign-in times out.

## Run a local copy

Use Node.js 22.12+ or 24 and npm. The frontend uses Vite, Tailwind CSS and Leaflet. Supabase provides PostgreSQL, sign-in and file storage.

1. Run `npm ci` in the project root.
2. Create an empty development project in Supabase. Apply the SQL files in [supabase/migrations](supabase/migrations) in filename order. Review them first and use a disposable project for testing.
3. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using your development project's URL and browser-safe publishable or anon key. Never put a service-role key in a Vite variable.
4. For Google sign-in, enable the Google provider in Supabase, configure Google's redirect URI using the callback URL Supabase supplies, and allow `http://localhost:5173/auth/callback` in Supabase. Match the port to the one Vite prints.
5. Run `npm run dev` and open the local URL. Run `npm run build` to check types and generate a production build.

## Check the request flow

Use two test accounts in separate browser profiles and synthetic data. Publish a sample listing as the lender. Find it and send a request as the borrower. Approve it as the lender, then check that the borrower's activity screen reflects the approval.
