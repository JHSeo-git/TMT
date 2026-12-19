![TMT — Too many thoughts](./docs/images/hero.jpg)

# [TMT](https://tmt.seonest.net)

_One acronym, too many meanings._

- Taking my time.
- Too many thoughts.
- Too many tabs.
- Thinking, maybe tomorrow.
- This might take...

## Development

Use Node.js 26 LTS (`26.13.0` in `.nvmrc`) and Bun 1.5.0 (`packageManager` in `package.json`) to
install dependencies and run scripts. `package.json` keeps deployments on the Node.js 26 LTS line.

```sh
nvm install
nvm use
bun install --frozen-lockfile
bun run dev
```

Copy `.env.example` to `.env` and fill in the GitHub credentials before starting the app or
building it. `bun run build` refreshes the search data from GitHub and builds the site;
`bun run lint` and `bunx tsc --noEmit --incremental false` check the source.

Images and videos in an item live in the `tmt-assets` R2 bucket, served from
`tmt-assets.seonest.net`, not in GitHub's issue editor. `bun run upload <file...>` uploads them with
the Cloudflare CLI (`cf auth login` first) and prints the Markdown or `<video>` tag to paste into
the issue. The build fails if a published item still links to `github.com/user-attachments`.
