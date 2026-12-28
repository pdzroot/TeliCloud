# TeliCloud (React + Vite + PWA + Capacitor)

One codebase for **Cloudflare Pages Website** and **Android App (`com.telicloud.android`)**.

## Deploy Website on Cloudflare Pages
1. Push this folder to GitHub.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add Environment Variables (**Settings → Environment variables**):
   - `TG_API_ID` (from [my.telegram.org](https://my.telegram.org))
   - `TG_API_HASH` (from [my.telegram.org](https://my.telegram.org))
5. Deploy!

## Build Android APK (Capacitor)
```bash
npm install
npm run build
npx cap add android
npx cap sync
```
