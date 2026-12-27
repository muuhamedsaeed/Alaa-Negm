# Artist website

An artist gallery with an administration page. The public site is in `index.html`; `admin.html` and `admin.js` provide the dashboard; `lib/` and `api/` contain the backend. The initial fictional demo is in `content.json` and `images/`.

The local website uses a SQLite database on this computer. A local preview without PostgreSQL is read-only; editing requires a PostgreSQL-backed account. Anyone can register at `/admin`; every registered account can edit and publish changes to the same public gallery.

## Local preview

Install Node.js 22.13 or newer, then run:

```sh
npm install
npm run dev
```

Open `http://localhost:4173`. Other devices on the same Wi-Fi can use `http://<computer-wifi-ip>:4173` while the process runs. On Linux, run `ip -4 -brief address` to find the Wi-Fi address. The page refreshes automatically when local files or saved content change. This local preview is available to devices that can reach the computer; use a trusted network.

Gallery changes in the local SQLite preview are saved in `database/gallery.sqlite`, and uploaded images are saved in `images/uploads/`. To enable account registration and editing, configure PostgreSQL as described below.

If port 4173 is occupied, stop the other preview first or set `PORT` in `.env.local`.

## PostgreSQL database

The PostgreSQL schema is in `database/schema.sql`. It uses separate tables for artworks, small works, filters, exhibitions, interviews, timeline entries, site settings, and artwork relationships. The backend reads and saves those tables whenever `DATABASE_URL` is configured.

To connect an empty PostgreSQL database (including Neon), put these settings in the ignored `.env.local` file. Keep the connection string and secret private:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
BETTER_AUTH_SECRET=replace-with-a-long-random-secret-at-least-32-characters
BETTER_AUTH_URL=http://localhost:4173
```

Stop the local preview before copying the content, so no edits are made during the migration. Use a direct, non-pooled connection for the initial schema migration. Then run:

```sh
npm run db:init
npm run dev
```

The initialization copies the current SQLite preview content and revision into a new PostgreSQL `gallery` schema, and creates authentication tables. It keeps the SQLite database and uploaded image files unchanged. If a gallery is already initialized, its content is not overwritten. If the target has an older `website_content` table containing data, initialization stops so that existing content is not silently replaced. Back up the target and choose a migration strategy before proceeding.

Once the database is initialized and the server is running, open `/admin` and choose **Create an account**. Registration is public. Every registered account can edit and publish changes to the shared live gallery, including removing content and uploading images, so only people you trust should register. Sign-up is rate-limited. Restart the server after changing `.env.local`. New uploads are stored in PostgreSQL. Existing files in `images/uploads/` must still be preserved and made available to the website host. Connecting a database alone does not publish the website.

For an existing PostgreSQL gallery created before database-backed images, use a direct, non-pooled connection and run `npm run db:migrate-images` once before deploying the updated application. The migration adds an image table without changing existing content.

## Vercel deployment

The values in `.env.local` are only used by this computer; Vercel does not receive them automatically. In the Vercel project, open **Settings → Environment Variables** and add these server-only values for **Production** (and Preview only if preview deployments should allow account registration and editing):

- `DATABASE_URL`: the connection string for the PostgreSQL database used by the live site.
- `BETTER_AUTH_SECRET`: a private random secret with at least 32 characters.
- `BETTER_AUTH_URL`: the canonical HTTPS URL of the live site, such as `https://your-domain.example` (do not use the localhost value from `.env.local`).

Save the variables and redeploy; Vercel only applies environment-variable changes to new deployments. Initialize the PostgreSQL database once with `npm run db:init` using the same database URL, then visit `/admin` on the deployed site and choose **Create an account**. Anyone can register and edit the shared live gallery, so share the admin URL only with people you trust. Keep all secret values out of Git and never add them to `vercel.json`.

## Existing local preview database

Until PostgreSQL is configured, the local preview continues to use the existing SQLite database automatically. Its legacy schema is in `database/sqlite-legacy-schema.sql`. Each item is stored as a JSON record so existing fields are preserved, with relationships stored separately.

On first creation, the database imports the existing `.preview-content.json` if present, or the sample content otherwise. The original preview file is left unchanged as a backup; later edits are saved to SQLite, not back to that file. Once created, the database is the source of truth. The dashboard uses revision checks to prevent silently overwriting another editor's changes. To back up the gallery, keep a copy of the database file and `images/uploads/` while the server is stopped.

## Image uploads

With PostgreSQL configured, newly uploaded images are stored in the database and served by the website. In the SQLite-only local preview, uploads are stored in `images/uploads/`. The dashboard accepts JPEG, PNG, or WebP files up to 4 MB. Save the dashboard changes after an upload; an image uploaded without saving remains in storage. Existing file and external image URLs continue to work.

## Managing the gallery

- The **Dashboard** shows counts of works, small works, TV interviews, and exhibitions, including any unsaved changes in the editor. Select a card to manage that section.
- In **Works** or **Small works**, select **Show this work in the home slideshow** for each artwork you want to feature, then save. Uncheck it to remove a work from the slideshow without removing it from the gallery.
- Create and rename filters in the **Filters** section, then select any number of them on each work.
- Create exhibitions in **Exhibitions** and select any number of exhibitions on each work. The exhibition's **See Work** button opens those assigned works.
- For TV interviews, enter a video link. YouTube and Vimeo links also display an embedded player; other HTTPS links remain clickable.
- Enter the contact WhatsApp number using digits and country code, for example `201001234567`. Visitors write a message on the site and send it in WhatsApp.
- In **Contact**, enter the full HTTPS URL of your Facebook page or profile. The Facebook link appears on the website once it has been saved.
- The sample artist, text, events, prices in the original demo data, and AI-generated images are fictional. Replace them before publishing. Prices are not displayed on the website.

