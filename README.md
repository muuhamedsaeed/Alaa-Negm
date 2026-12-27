# Artist website

An artist gallery with an administration page. The public site is in `index.html`; `admin.html` and `admin.js` provide the dashboard; `lib/` and `api/` contain the backend. The initial fictional demo is in `content.json` and `images/`.

The local website uses a SQLite database on this computer. A local preview without PostgreSQL is read-only; admin editing requires the protected PostgreSQL-backed login.

## Local preview

Install Node.js 22.13 or newer, then run:

```sh
npm install
npm run dev
```

Open `http://localhost:4173`. Other devices on the same Wi-Fi can use `http://<computer-wifi-ip>:4173` while the process runs. On Linux, run `ip -4 -brief address` to find the Wi-Fi address. The page refreshes automatically when local files or saved content change. This local preview is available to devices that can reach the computer; use a trusted network.

Gallery changes in the local SQLite preview are saved in `database/gallery.sqlite`, and uploaded images are saved in `images/uploads/`. Admin APIs do not allow passwordless editing. To edit the site, configure PostgreSQL and the single admin username as described below.

If port 4173 is occupied, stop the other preview first or set `PORT` in `.env.local`.

## PostgreSQL database

The PostgreSQL schema is in `database/schema.sql`. It uses separate tables for artworks, small works, filters, exhibitions, interviews, timeline entries, site settings, and artwork relationships. The backend reads and saves those tables whenever `DATABASE_URL` is configured.

To connect an empty PostgreSQL database (including Neon), put these settings in the ignored `.env.local` file. Keep the connection string and secret private:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
BETTER_AUTH_SECRET=replace-with-a-long-random-secret-at-least-32-characters
ADMIN_USERNAME=your-one-admin-username
BETTER_AUTH_URL=http://localhost:4173
```

Stop the local preview before copying the content, so no edits are made during the migration. Use a direct, non-pooled connection for the initial schema migration. Then run:

```sh
npm run db:init
npm run admin:create
npm run dev
```

The initialization copies the current SQLite preview content and revision into a new PostgreSQL `gallery` schema, and creates authentication tables. It keeps the SQLite database and uploaded image files unchanged. If a gallery is already initialized, its content is not overwritten. If the target has an older `website_content` table containing data, initialization stops so that existing content is not silently replaced. Back up the target and choose a migration strategy before proceeding.

Set `ADMIN_USERNAME` to the one username that should be able to sign in. Existing users with other usernames will not be allowed into the admin, even if they have an administrator role. Public sign-up and admin account-management APIs are disabled. For a new account, run `npm run admin:create`; it creates only the configured username. For an existing account, use its current username and do not rerun account creation. Restart the server after changing `.env.local`. New uploads are stored in PostgreSQL. Existing files in `images/uploads/` must still be preserved and made available to the website host. Connecting a database alone does not publish the website.

For an existing PostgreSQL gallery created before database-backed images, use a direct, non-pooled connection and run `npm run db:migrate-images` once before deploying the updated application. The migration adds an image table without changing existing content.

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

