# UvA-IN App

A progressive web app (PWA) for UvA-IN members.

- Software developer and technical maintainer: Woojay Lim

## Copyright

Copyright (c) 2026 Woojay Lim. Developed for UvA-IN. All rights reserved.

This is proprietary software, not open source. Being able to view this repository does not give permission to copy, modify, reuse or redistribute any part of it, or to use it to train AI models. See [LICENSE](LICENSE). Permission requests: uvaksa16@gmail.com.

## Technology

- Frontend: React, Vite, Tailwind CSS
- Backend and authentication: Supabase (Postgres, Auth, Edge Functions)
- Hosting: Vercel
- Maps: MapTiler

## Local development

Requirements: Node.js and npm.

```sh
npm install
npm run dev     # development server
npm run build   # production build
```

The frontend reads its configuration from a `.env.local` file (`VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_MAPTILER_API_KEY`, `VITE_APP_ENV`). Use the DEV
Supabase project values locally. The app has no function here without its backend.

## Project structure

- `src/` — React application
- `supabase/functions/` — Edge Functions
- `supabase/migrations/` — database migrations

Maintainers: deployment, database and backup procedures are in
[docs/OPERATIONS.md](docs/OPERATIONS.md).
