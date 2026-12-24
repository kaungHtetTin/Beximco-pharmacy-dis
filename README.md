# Beximco Pharma · Medicine distribution

First runnable build for Company Office, RSM, TM, MPO and Distributor accounts. React and Tailwind run as a Vite-built PWA. The small PHP MVC application uses a front controller in public/api.php, authorization and command handlers in app/Controller.php, MySQL persistence in app/Model.php, sales logic in app/Sales.php and React views in src/main.jsx. No PHP framework dependency.

## Try the demo

Use the Demo workspace selector at the bottom of the sidebar. On mobile, open the menu first. All preview users share a sample database. Use fictional data only.

1. Office can create a distributor account under User management. Create a TM before assigning an MPO. Set sales targets in Monthly KPI.
2. Open Medicines and inspect or create a medicine. Set the smallest unit factor to 1. Enter the number of base units, whole-kyat price and percentage discount for each other unit. Select the distributor before choosing FOC gifts. One promotion schedule per medicine supports multiple thresholds and gifts.
3. Switch to MPO. Pick Customers or Doctors to register a location. An MPO can reuse their own records. Enter coordinates manually or allow browser GPS. For a visit with no order use Visit reports. Choosing a customer fills the visit address, phone and GPS. Edit these for this visit only, or use Restore customer details. GPS is required to submit a visit. Orders count toward visited shops automatically. Location on the order is optional. Choosing a customer fills the delivery address, phone and GPS from their profile. Edit or clear any field before submitting. These changes affect only the order and are visible to its distributor.
4. In New order choose GHI, a customer and a requested date/time. Try Paracetamol 500 mg with 19 Box and another line of 10 Strip. The combined quantity reaches the 20 Box tier. Review the calculated gifts and total. Credit requires a due date. Submit and open Sales orders. Pending orders can be edited or cancelled.
5. Switch to Distributor (GHI). Open the order, record quantities and leave the rest open or cancel the remainder. Open it again to return paid or free items. Only record free goods actually received. Office and MPO get in-app updates on refresh or within the 30-second foreground poll.
6. Switch to TM for team reports. Use the right drawer to choose a date range. Performance counts distinct customer IDs over the selected period. The target page calculates net sales on the dates of deliveries and returns in Asia/Yangon. Returns after month-end reduce the later month. The dashboard status chart groups partial deliveries with pending orders. Daily order amounts use the original order date and exclude cancelled orders.
7. Selecting a doctor fills speciality, clinic name and GPS. Edits apply only to the current report. Use Restore doctor details to reload the profile. Doctor calls record promoted medicines, materials and samples issued. Sample receipts are independent. Payment fields are informational. No collection ledger, sample balances, inventory accounting or external push service is included.

## Local installation

Use PHP 8.3+ with pdo_mysql and sessions, MySQL 8 with InnoDB, and Node 22.12+ for rebuilding. The static bundle is included. Create an empty database and grant a dedicated user access to that database only. Setup requires DDL permissions. For the running service use a separate least-privilege account.

```sh
export DB_DSN='mysql:host=127.0.0.1;dbname=medroute;charset=utf8mb4'
export DB_USER=medroute
read -rs DB_PASS
export DB_PASS
export DEMO=0
read -rs ADMIN_PASSWORD
export ADMIN_PASSWORD
php setup.php
unset ADMIN_PASSWORD
php -S 127.0.0.1:3000 -t public
```

Enter the database password and a new admin password of at least 12 characters at the two read prompts. Sign in as HQ. Never serve the project root. For an isolated test installation use a separate empty database and set DEMO=1 before setup and when serving. This enables passwordless demo access only for seeded accounts. Never use a seeded database for live data. For testing run php tests/flows.php on that demo database. Tests roll back their records.

Rebuild with npm ci and npm run build. Use HTTPS outside localhost, set COOKIE_SECURE=1, enable PHP PATH_INFO for /api.php/*, configure private session storage, rate-limit login attempts and use a proper production server with PHP-FPM. The service worker caches static assets only. Sign-in, reports and writes require connectivity. On update, reload to use the new bundle.

## Operations and limits

Set BACKUP_DIR, MYSQL_DATABASE and MYSQL_CONFIG (absolute path to a mode-600 MySQL client option file). With mysqldump and gzip installed, schedule backup.sh daily using a service account, e.g. 0 2 * * * /srv/medroute/backup.sh with those variables defined in the scheduler. Validate restores to a separate test database. Provide offsite retention and encryption before live use. The preview does not schedule backups.

Schema initialization is in schema.sql. Accounts and ownership use InnoDB foreign keys. Orders hold immutable pricing snapshots for selected products and their gifts, versioned line quantities and a dated event log. Adding a new product during a pending edit uses its current catalog information. Highest tier applies once. Cumulative applies tiers from largest to smallest with repeats. Prices, quantities, discount percentages and targets are whole numbers. Return values use the original discounted line value. Access follows current TM assignment. Detail views can be stale after another user edits an order. Close and reopen if the server reports a changed version.

This first version refreshes the authorized dataset and paginates in the browser. Before operational rollout, load test with expected record volumes, add server pagination for large histories, verify role rules and privacy requirements, review session and hosting security, test backups and confirm return-period accounting. No load test or live data migration has been performed.

## Shared hosting layout

Only the contents of public/ belong inside public_html. Keep app/, setup.php, and schema.sql in a private sibling folder named beximco. Use a private beximco/config.php to set DB_DSN, DB_USER, DB_PASS, DEMO=0 and COOKIE_SECURE=1 using putenv. Load the same configuration before running setup.php from the command line. Supply ADMIN_PASSWORD only for initial setup. Do not store credentials in the repository or in the document root. The bundled frontend uses the query route form of the PHP endpoint so it works without PATH_INFO. Run npm run build after UI changes and stage only the referenced new assets.

## My profile

Every signed-in user can open My profile from the header avatar or the sidebar name. Change your display name, optional phone number and profile photo, then save. JPG, PNG and WebP files up to 5 MB are center-cropped to a square and converted to a 256px JPEG in the browser. The server stores the photo in MySQL and returns it only to its owner. Only the name appears in other users' authorized lists. Changing a password requires the current password and ends other sessions on their next request. Account code, role, active status and TM assignment are outside self-service controls.

For an existing installation, run the account_profiles CREATE TABLE statement from schema.sql before deploying the updated PHP files. Existing sessions from older versions must sign in again.

## Regional sales managers

Existing installations without the accounts.rsm column must run migrations/001_rsm.sql once before deploying this version. New installations use schema.sql. Existing TMs start unassigned.

In User management, Office creates an RSM, then edits each TM to select the Regional sales manager. Clear that selection to unassign a team. MPOs stay assigned to their TM. Access to history and monthly performance follows current assignments. RSMs can record visits and doctor calls, use profiles within their region and view team data. They cannot create orders or set targets. Regional KPI uses all assigned MPOs' monthly targets and net sales once each.
