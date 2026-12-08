import "katex/dist/katex.css"
import "./globals.css"

import type { Metadata } from "next"
import localFont from "next/font/local"
import { ViewTransitions } from "next-view-transitions"

import paletteItems from "@/lib/palette-items.generated.json"
import { TOPIC_FROM_URL_SCRIPT } from "@/lib/topic-filter"
import { cn } from "@/lib/utils"
import { SearchProvider } from "@/components/search-palette"

const pretendard = localFont({
  src: "./PretendardVariable.woff2",
  display: "swap",
  weight: "45 920",
  variable: "--font-family-sans",
})

const geistMono = localFont({
  src: "./GeistMonoVariable.woff2",
  display: "swap",
  weight: "100 900",
  variable: "--font-geist-mono",
})

// GitHub requests opt out of the Data Cache (see `lib/github.ts`); this keeps pages prerendered.
export const dynamic = "force-static"

export const metadata: Metadata = {
  title: {
    default: "TMT",
    template: "%s | TMT",
  },
  description: "Too many thoughts",
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Trimmed to what the palette's title search needs — a number and a title, nothing else. It costs
  // a few KB gzipped on every page. It comes from the file the build writes rather than from
  // GitHub, because an item page rendered on demand renders this layout too and cannot afford to
  // refetch the whole list (see `scripts/generate-search-index.ts`).
  return (
    <ViewTransitions>
      {/* `TOPIC_FROM_URL_SCRIPT` may set `data-topic` here before hydration. */}
      <html lang="ko" suppressHydrationWarning>
        <body className={cn("antialiased", pretendard.variable, geistMono.variable)}>
          <script dangerouslySetInnerHTML={{ __html: TOPIC_FROM_URL_SCRIPT }} />
          <SearchProvider items={paletteItems}>
            <div className="bg-background text-foreground flex min-h-screen flex-col justify-between p-8 pt-0 pb-0 md:pt-8">
              <main className="mx-auto w-full max-w-[60ch]">{children}</main>
              <Footer />
            </div>
          </SearchProvider>
        </body>
      </html>
    </ViewTransitions>
  )
}

const links = [{ name: "github", url: "https://github.com/JHSeo-git/TMT" }]

function Footer() {
  return (
    <footer className="mt-14 flex h-[var(--footer-height)] items-center justify-center">
      <div className="flex justify-center space-x-4 tracking-tight">
        {links.map((link) => (
          <a
            key={link.name}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 transition-colors duration-200 hover:text-blue-500"
          >
            {link.name}
          </a>
        ))}
      </div>
    </footer>
  )
}
