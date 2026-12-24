# Rodina_deskovka

Family board game inspired by "Z pohádky do pohádky".

## Play locally
Install Node.js 20+, then double-click `start-game.bat` (or run `npm install` and `npm run dev`).
Open http://localhost:5173/. For the Android TV, open the "Network" address Vite prints (same Wi-Fi).

## Put it online (so the TV / family can open a link)
The build is a plain static site in `dist/`, no server needed.

1. **Quickest, no account setup:** `npm run build`, then drag the `dist` folder onto https://app.netlify.com/drop. You get a link immediately.
2. **GitHub Pages (automatic):** push this repo to GitHub, then Settings -> Pages -> Source: "GitHub Actions". The workflow in `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main`.
3. **No internet at all:** copy the `dist` folder to the TV's network or run `npm run preview` on the PC.

Privacy: photos in `public/assets/family/` are git-ignored, so GitHub Pages will not publish them. A Netlify Drop upload of `dist` *does* include them, and anyone with the link can see them. Use sketches or placeholders for anything public.

## Commands
`npm run dev` (develop) · `npm run build` (production build to `dist/`) · `npm run preview` (serve the build) · `npm test`
