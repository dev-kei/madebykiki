# Secret Gift Chaos — GitHub Pages + Google Sheets

A no-framework exchange-gift draw app. GitHub Pages hosts the frontend; a Google Apps Script web app uses a Google Sheet as the shared data store.

## What it does
- Participants register with a name and private 4–12 character PIN.
- Each participant gets a funny anonymous alias.
- Everyone sees the anonymous wishlist feed.
- Each participant can add/edit/delete up to 10 wishlist entries, with optional image and product URLs.
- The organizer opens the draw once. The backend creates a complete no-self-match assignment for everyone.
- Each participant can reveal their fixed assignment; returning later shows the same person. No second assignment can be generated.

## Setup

### 1. Create the shared Google Sheet backend
1. Create a new blank Google Sheet.
2. Open **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with the supplied `Code.gs`.
4. Change `ADMIN_PIN` near the top to a private organizer PIN.
5. Click Save.
6. Select `setup` in the function dropdown and click Run. Approve the requested Google permissions.
7. Choose **Deploy → New deployment → Web app**.
8. Set **Execute as: Me** and **Who has access: Anyone** (the wording may vary).
9. Deploy, authorize, and copy the Web App URL ending in `/exec`.

Anyone with the web app URL can send requests to it, so keep the URL and organizer PIN within your group. This starter version is intended for a small private group, not sensitive information.

### 2. Configure the website
1. Open `config.js`.
2. Replace `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` with the `/exec` URL you copied.
3. Save.

### 3. Publish on GitHub Pages
1. Create a GitHub repository (for example `secret-gift-chaos`).
2. Upload `index.html`, `style.css`, `app.js`, and `config.js` to the repository root.
3. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
4. Open the published GitHub Pages URL.

### 4. Run the exchange
1. Each participant opens the site, enters their display name and PIN, and registers. They must reuse the same name and PIN on return.
2. Everyone adds their wishes. The homepage feed shows wishlist items with anonymous aliases.
3. Once everyone has registered, the organizer opens **Organizer corner**, enters the organizer PIN, and starts the draw.
4. Everyone presses **Draw my person**. Their assigned person is fixed on the server and can be viewed again later.

## Important notes / limitations
- This uses Google Sheets as a shared backend, not Firebase. Participants need internet access.
- The draw is generated for all registered participants at once, so the organizer must wait until everyone has registered before starting it. Registration closes when the draw starts.
- A participant's assignment is tied to their account (name + PIN), not a physical device. They can log in from another device and see the same assignment, but cannot receive a different one.
- Anonymous aliases hide names in the public wishlist feed, but this is not strong anonymity: the organizer can inspect the Sheet, and a wishlist may identify its owner by its contents. Do not add sensitive personal information.
- The organizer PIN is stored in the Apps Script source. Keep it private. The participant PINs are stored as SHA-256 hashes.
- If you change the Apps Script after deployment, create a new deployment version (Deploy → Manage deployments → Edit → New version).
- Image fields accept direct image URLs. Product links can be any http(s) URL. Some sites block hotlinked images, so a picture may not display even when its URL is valid.
- The frontend currently displays wishlist images and links from URLs. It does not upload image files; use an image-hosting link if you want a picture.
