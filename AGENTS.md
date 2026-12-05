# Agent Instructions

## Production Site

The live `nodestrich.com` website is deployed to DreamHost shared hosting in an Apache/PHP webroot.

The deployable production source is `dreamhost-site/`. It is a PHP conversion of the Next.js app and is intended to replace the older DreamHost site.

The Next.js app remains in the repository for reference, but it is not the DreamHost deploy target unless the user explicitly says the hosting plan has changed.

## DreamHost Access

Do not commit credentials, private keys, server secrets, database dumps, or `.env.dreamhost`.

Set up local access like this:

1. Copy `deploy/dreamhost.env.example` to `.env.dreamhost`.
2. Fill in `DREAMHOST_SSH_ALIAS`, `DREAMHOST_REMOTE_PATH`, and optionally `DREAMHOST_LOCAL_PATH`.
3. Put SSH credentials in `~/.ssh/config`, not in the repository.

The expected SSH config shape is:

```sshconfig
Host nodestrich-dreamhost
  HostName example.dreamhost.com
  User your_dreamhost_user
  IdentityFile ~/.ssh/nodestrich_dreamhost
  IdentitiesOnly yes
```

## Workflow For PHP Production Site Changes

1. Edit files under `dreamhost-site/`.

2. Validate locally:

   ```sh
   find dreamhost-site -path 'dreamhost-site/content' -prune -o -name '*.php' -print | sort | xargs -n1 php -l
   node --check dreamhost-site/assets/app.js
   ```

3. Run a dry-run deploy and summarize the rsync itemized changes:

   ```sh
   bash scripts/dreamhost-rsync.sh push
   ```

4. For the first replacement of the old DreamHost site, back up the old docroot separately, then dry-run with deletion so old files that could shadow `index.php` are removed:

   ```sh
   DREAMHOST_LOCAL_PATH=dreamhost-backup/ bash scripts/dreamhost-rsync.sh pull --apply
   bash scripts/dreamhost-rsync.sh push --delete
   ```

5. Only deploy after the user approves the dry-run or explicitly requested deployment:

   ```sh
   bash scripts/dreamhost-rsync.sh push --apply
   ```

Use `--delete` only when the user explicitly wants remote files removed. For first replacement, the apply command should usually be:

```sh
bash scripts/dreamhost-rsync.sh push --apply --delete
```

The rsync script intentionally protects DreamHost-owned `.htaccess`, `.well-known/`, `.well-known/nostr.json`, `cgi-bin/`, and `config.local.php` from overwrite/deletion. Do not remove those protections without explicit user approval.

Do not run `bash scripts/dreamhost-rsync.sh pull --apply` into `dreamhost-site/` unless the user explicitly wants to overwrite the PHP conversion with the remote server state. To preserve the old DreamHost site before first replacement, set `DREAMHOST_LOCAL_PATH=dreamhost-backup/` for a one-time pull.

## Next.js App

Use the normal Next.js scripts for the app that is intended for Vercel:

```sh
npm run lint
npm run build
```

Do not assume `npm run build` updates the live DreamHost site.

## Building Interactive Tools

Follow the pattern used by the Mempool Fee Visualizer (`/mempool`) and the Bitcoin Converter (`/converter`):

1. **Standalone page with its own route.** Add the route in `route_page()` in `dreamhost-site/app/pages.php` (plus a `/tools/<slug>` alias), with a breadcrumb back to Tools, an `h1`, and a lede. The full tool lives here.
2. **Social card.** Add an entry to `tool_social_card_specs()` in `dreamhost-site/app/social-card.php` and pass `tool_social_card_url('<slug>')` as the route's `image`. The card is served from `/social/<slug>.jpg` automatically.
3. **Simple starter widget on `/tools`.** A compact card with the core interaction only and an "Open full …" button linking to the standalone page. Share markup between the widget and the full tool through small render functions rather than duplicating it.
4. **One script per tool.** Put the tool's JS in its own file under `dreamhost-site/assets/` and load it with `asset()` from the tool's markup. The same script should drive both the widget and the full page, enabling the extra features only when their elements are present.
5. **Data through PHP.** Proxy third-party APIs through `/api/...` endpoints in `dreamhost-site/app/api.php` with `read_json_cache`/`write_json_cache`, so browsers don't hit rate limits and responses can be trimmed.
6. **Optional homepage glance strip.** For a tool with a live number worth seeing at a glance, add a slim strip under the hero that reuses the `.mempool-home-strip` layout and links to the tool's page (see `render_mempool_home_strip()` and `render_converter_home_strip()`). Glance strips show values only, no inputs.
7. **Check phones.** Verify the page at a phone width (about 390px). Avoid copy that says "left"/"right" about layout that stacks on small screens.
