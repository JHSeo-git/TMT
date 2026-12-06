import { NextRequest, NextResponse } from "next/server"

import { GITHUB_ASSET_URL_PREFIX } from "@/lib/github"

/**
 * TMT-items is private, so its attachments need a token. GitHub answers an authenticated request
 * with a 302 to a signed storage URL that is valid for 300 seconds. Hand that redirect to the
 * browser instead of streaming the bytes: streaming every image and looping video through this
 * function is what exhausted the Fast Origin Transfer quota.
 */
const SIGNED_URL_CDN_TTL_SECONDS = 120

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url")

  // Only attachment URLs: anything else would send the token to an arbitrary host.
  if (!url || !url.startsWith(`${GITHUB_ASSET_URL_PREFIX}/`)) {
    return NextResponse.json({ error: "Invalid asset URL" }, { status: 400 })
  }

  try {
    const response = await fetch(url, {
      headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` },
      redirect: "manual",
    })
    const location = response.headers.get("Location")

    if (response.status < 300 || response.status >= 400 || !location) {
      return NextResponse.json(
        { error: "GitHub Asset Fetch Failed" },
        { status: response.ok ? 502 : response.status }
      )
    }

    return new NextResponse(null, {
      status: 302,
      headers: {
        Location: location,
        // The signed URL expires, so browsers must not keep the redirect; the CDN may, briefly.
        "Cache-Control": "private, no-store",
        "CDN-Cache-Control": `public, s-maxage=${SIGNED_URL_CDN_TTL_SECONDS}`,
      },
    })
  } catch (error) {
    console.error("GitHub Asset Proxy Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
