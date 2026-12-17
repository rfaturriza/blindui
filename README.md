# BlindUI

Which design would you ship? Run a blind poll for two screenshots, then reveal the prompt and setup behind each design.

**[Vote in the demo](https://rfaturriza-blindui.fly.dev)** · [Contribute](CONTRIBUTING.md)

[![Two meetup page designs presented for a blind vote.](docs/preview.png)](https://rfaturriza-blindui.fly.dev)

## Local start

Open [demo.html](demo.html) in a browser for an offline meetup example. It needs no server. It combines 99 sample votes with your choice and sends nothing over the network. For your own screenshots, run the Next.js app.

Use Node 24 and pnpm 9. Run these commands in this directory.

```sh
pnpm install --frozen-lockfile
npm run dev
```

Open [the demo](http://localhost:3000) or [the creator](http://localhost:3000/create). No account, API key or paid service is needed. Add one question, two screenshots and their labels. Optional prompts become visible after voting. To try both roles locally, use two browser profiles. Links containing localhost only work on the computer running the server.

- Choose a still PNG or WebP up to 4 MiB, 6 megapixels and 4096 pixels per side. Remove names, credentials and any details you cannot share. The server decodes the original upload, strips metadata and re-encodes the image as WebP.
- Share the poll URL. It contains an opaque identifier. Anyone with the URL can participate. Each visitor sees the images in a stable shuffled order. Only the creator or a browser that has voted can see labels, counts and prompts.
- Vote with the A or B key, Tab and Enter, or a tap. Reloading keeps your vote and the reveal.
- The creator can refresh results, download a 1440 × 940 PNG with an optional credit, or delete the poll.

## Self-hosting

Build and run on a Node 24 server with persistent disk.

```sh
pnpm install --frozen-lockfile
npm run verify
npm start
```

`npm start` serves on port 3000. Pass `-- -p PORT -H HOST` to change it. SQLite is the default. The database lives under `.data/`, outside public assets. Back it up privately. To relocate it, set `BLINDUI_DB` to a writable path. Use a single persistent instance with SQLite. For remote participants, serve over HTTPS behind a reverse proxy and share that origin's URL. Allow multipart request bodies up to 9 MiB at the proxy. Add access controls or rate limits before exposing the creator publicly. To opt out of the Next.js build telemetry, run `npx next telemetry disable` or set `NEXT_TELEMETRY_DISABLED=1`.

### Optional Supabase storage

On a project you control, apply [the database migration](supabase/migrations/001_blindui.sql) once with the SQL editor or migration tooling. The private tables have row-level security enabled. Next.js calls the blindui_poll RPC from the server using a service role key. Set both server environment variables and restart.

```dotenv
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_JWT
```

Keep both values out of the browser bundle and version control. Leave both unset for SQLite. Setting only one makes storage requests fail. Existing local polls stay in the local database.

## Privacy and data

This repository ships no poll data, screenshots, votes, cookies or credentials, and nothing here deploys or publishes anything. `package.json` is private. Local databases, `.env` files, test output and runner logs are git-ignored. `npm test` fails if a database, key file, `.env` file, known credential pattern or third-party tracker appears in the source tree. The app loads no external fonts, analytics or scripts.

A running instance stores each poll's question, labels, prompts, re-encoded images, vote choices and hashed per-poll browser identifiers. It stores no IP addresses or names. Voters receive one HttpOnly cookie used for vote uniqueness and creator access.

## Limitations

- Polls expire after seven days. Expired polls and their votes are removed on the next storage operation, and creators cannot extend them.
- Uniqueness is per browser cookie. Private windows, other profiles or cleared cookies can vote again. Results describe the participating audience, not a representative sample.
- Creator access is tied to the cookie of the creating browser. Clearing it loses the ability to delete the poll. There is no account or recovery link.
- Exactly two designs per poll, one question, still PNG or WebP only. No editing after creation.
- No moderation, abuse reporting or rate limiting. Uploaded images are stored as data URLs in the database, which suits small self-hosted use.
- SQLite needs one long-lived server process. Serverless or multi-instance hosting needs the Supabase adapter. That adapter has not been verified against a hosted project.
- Copying links and prompts uses the Clipboard API. Without it, the browser shows a prompt to copy manually.

## Tests

```sh
npm test
npm run verify
pnpm exec playwright install chromium
npm run test:e2e
```

`npm test` runs the voting rules, the API with in-memory SQLite and independent cookies, the export math and the release hygiene checks. `npm run verify` adds the TypeScript check and the production build. `npm run test:e2e` starts the production build at 127.0.0.1:3488 with a fresh `.data/test.sqlite` fixture and synthetic images. It runs at 1440, 768, 390 and 360 CSS pixels, using touch at the phone and tablet widths and the keyboard on desktop. It covers:

- Creation, removing and replacing a screenshot, and rejecting a JPEG or an oversized image.
- Copying the share link, plus checks that neither the ballot HTML nor its API payload contains labels, prompts or filenames.
- Rejection of forged, invalid and non-owner requests.
- Anonymous voting, duplicate vote attempts, reload and reveal.
- Creator refresh, PNG export, cancelled and confirmed deletion, expiry during voting, and unknown links.
- The offline demo's sample-data label, reduced motion and the absence of network writes.

Screenshots of each stage go to `test-results/`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Released under the [MIT License](LICENSE).
