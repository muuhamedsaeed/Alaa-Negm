# Artist website

An artist gallery with an administration page. The public site is in `index.html`; `admin.html` and `admin.js` provide the dashboard; `lib/` and `api/` contain the backend. The initial fictional demo is in `content.json` and `images/`.

The unconfigured local preview opens the admin without a password and saves edits on this computer. Once a database is connected, admin accounts and passwords are required. Vercel deployments never use the password-free local mode. Neither a Neon database nor a Vercel project is created by this repository.

## Local preview

Install Node.js 22 or newer, then run:

```sh
npm install
npm run dev
```

Open `http://localhost:4173`. Other devices on the same Wi-Fi can use `http://<computer-wifi-ip>:4173` while the process runs. On Linux, run `ip -4 -brief address` to find the Wi-Fi address. The page refreshes automatically when local files or saved content change. This local preview is available to devices that can reach the computer; use a trusted network.

Open `/admin` to edit the unconfigured local preview without signing in. **Anyone who can reach the preview over the network can edit it while this mode is active.** Local edits are saved in `.preview-content.json`, and uploaded images are saved in `images/uploads/`. These changes remain on this computer until you configure Neon and publish them.

The old `python3 preview.py` command is a static-only preview and cannot run the dashboard or database API. Use `npm run dev` for the full application. If port 4173 is occupied, stop the other preview first or set `PORT` in `.env.local`.

## Connect Neon and set up an admin

1. Create a Neon PostgreSQL database and copy its **pooled** connection string into `DATABASE_URL` in a local `.env.local` file. Start with a copy of `.env.example`; do not commit or share `.env.local`.
2. Set `BETTER_AUTH_SECRET` to a unique, random value of at least 32 characters. Set `BETTER_AUTH_URL` to the exact URL you use for the admin, for example `http://localhost:4173` or your Wi-Fi URL. You can generate a secret locally with `openssl rand -base64 32`.
3. Run `npm run db:init`. This creates the authentication and website tables and copies your local preview content (or the original demo if you haven't saved any edits) only if the website has no saved content. It does not overwrite existing content.
4. Run `npm run admin:create` in an interactive terminal. Enter a username and a password of at least 12 characters; the password input is hidden. Repeat to create additional administrators.
5. Run `npm run dev`, visit `/admin`, and sign in. In **Administrators**, administrators can create more administrators and change their own username or password. Public registration is disabled.

The database owns the published content after initialization. Edit the content through `/admin`; editing `content.json` later does not update the database. The dashboard uses revision checks to prevent one administrator from silently overwriting another administrator's changes.

## Image uploads

In password-free local preview, uploads are stored in `images/uploads/`. When a database is configured, create a **public** Vercel Blob store and set `BLOB_READ_WRITE_TOKEN` in `.env.local` and the Vercel project's environment variables. The dashboard accepts JPEG, PNG, or WebP files up to 4 MB. Save the dashboard changes after an upload. Uploaded images are public website assets. Local uploads are included in the static build; keep them in `images/uploads/` when deploying preview content.

## Managing the gallery

- The **Dashboard** shows counts of works, small works, TV interviews, and exhibitions, including any unsaved changes in the editor. Select a card to manage that section.
- In **Works** or **Small works**, select **Show this work in the home slideshow** for each artwork you want to feature, then save. Uncheck it to remove a work from the slideshow without removing it from the gallery.
- Create and rename filters in the **Filters** section, then select any number of them on each work.
- Create exhibitions in **Exhibitions** and select any number of exhibitions on each work. The exhibition's **See Work** button opens those assigned works.
- For TV interviews, enter a video link. YouTube and Vimeo links also display an embedded player; other HTTPS links remain clickable.
- Enter the contact WhatsApp number using digits and country code, for example `201001234567`. Visitors write a message on the site and send it in WhatsApp.
- In **Contact**, enter the full HTTPS URL of your Facebook page or profile. The Facebook link appears on the website once it has been saved.
- The sample artist, text, events, prices in the original demo data, and AI-generated images are fictional. Replace them before publishing. Prices are not displayed on the website.

## Prepare Vercel later

This project has not been published. When you are ready, create or connect a Vercel project, attach Neon and a public Blob store, and set `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `BLOB_READ_WRITE_TOKEN` as environment variables. Set the production auth URL to the actual HTTPS site URL; configure a suitable URL separately for each environment. Initialize the intended database and create admin accounts from a secure local terminal using the same database configuration. Then deploy through Vercel after reviewing the result. `npm run build` prepares the public files and `vercel.json` routes API requests to the backend function.

Keep secrets out of source control. Database access, authentication, and uploads must be tested with the actual provisioned services before going live.
