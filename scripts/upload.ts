#!/usr/bin/env bun
/**
 * Uploads images and videos for an item to R2 and prints what to paste into the issue.
 *
 *   bun run upload ./screenshot.png ./demo.mp4
 *
 * Items keep their attachments in R2 rather than in GitHub's issue editor: TMT-items is private,
 * so github.com/user-attachments serves its files to members only, and the build refuses a
 * published body that still points there. Each file gets a fresh UUID key, so a URL never changes
 * content and the `tmt-assets.seonest.net` cache rule can keep it for a year.
 *
 * Needs the Cloudflare CLI (`cf`) logged in to the account that owns the bucket (`cf auth login`).
 */
import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { stat } from "node:fs/promises"
import path from "node:path"

const BUCKET = "tmt-assets"
const PUBLIC_BASE = "https://tmt-assets.seonest.net"

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
}

const files = process.argv.slice(2)

if (files.length === 0) {
  console.error("usage: bun run upload <file> [file...]")
  process.exit(1)
}

for (const file of files) {
  const ext = path.extname(file).slice(1).toLowerCase()
  const contentType = CONTENT_TYPES[ext]

  if (!contentType) {
    throw new Error(`${file}: unsupported type .${ext}`)
  }

  const { size } = await stat(file)
  const key = `${randomUUID()}.${ext === "jpeg" ? "jpg" : ext}`

  execFileSync(
    "cf",
    [
      "r2",
      "objects",
      "put",
      key,
      "--bucket-name",
      BUCKET,
      "--file",
      file,
      "--content-type",
      contentType,
      "--quiet",
    ],
    { stdio: ["ignore", "ignore", "inherit"] }
  )

  // Compressible types (SVG) come back gzipped and without a length unless asked not to be.
  const check = await fetch(`${PUBLIC_BASE}/${key}`, {
    method: "HEAD",
    headers: { "Accept-Encoding": "identity" },
  })
  if (!check.ok || Number(check.headers.get("content-length")) !== size) {
    throw new Error(`${file}: uploaded as ${key} but ${PUBLIC_BASE}/${key} did not verify`)
  }

  const url = `${PUBLIC_BASE}/${key}`
  const alt = path.basename(file, path.extname(file))

  console.log(
    contentType.startsWith("video/") ? `<video src="${url}"></video>` : `![${alt}](${url})`
  )
}
