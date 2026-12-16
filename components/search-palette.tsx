"use client"

import * as React from "react"
import {
  useFetchSearch,
  useHighlightQuery,
  type SearchResultRecord,
} from "fumadocs-core/search/client"
import { toJsx, type Components } from "fumadocs-core/utils/hast-to-jsx"
import { Loader2Icon, SearchIcon } from "lucide-react"
import { useTransitionRouter } from "next-view-transitions"

import { cn } from "@/lib/utils"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"

export interface PaletteItem {
  number: number
  title: string
}

/** How many items to show before anything has been typed. All 293 is a wall, not a list. */
const IDLE_ITEM_COUNT = 10

/**
 * How many rows each group renders at most.
 *
 * These are not cosmetic. The route answers with every match it has — 1,129 body results for
 * `에이전트` — and `cmdk` re-runs its filter across every mounted row on each keystroke, so
 * rendering them all cost 185.7ms per keypress with about 6,800 nodes in the list. Body rows carry
 * highlight elements and are the expensive ones; titles are a single line each, so they can afford
 * a looser cap.
 */
const MAX_TITLE_ROWS = 30
const MAX_BODY_ROWS = 8

/**
 * Lets a trigger anywhere under the provider open the palette. The palette lives in the root
 * layout and the trigger sits in a page's own header, so the two cannot be siblings.
 */
const OpenSearchContext = React.createContext<(() => void) | null>(null)

export function SearchProvider({
  items,
  children,
}: {
  items: PaletteItem[]
  children: React.ReactNode
}) {
  const router = useTransitionRouter()
  const [open, setOpen] = React.useState(false)

  /**
   * `search` updates on the keystroke and `delayMs` debounces only the round trip behind it, so
   * titles filter immediately while the body request waits. This is the hook's own debounce; an
   * effect and a second piece of state on top of it would just add another 300ms.
   */
  const { search, onSearchChange: setSearch, isLoading, data } = useFetchSearch({ delayMs: 200 })

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isOpener = (event.key === "k" && (event.metaKey || event.ctrlKey)) || event.key === "/"

      if (!isOpener) {
        return
      }

      // Someone typing a slash into a field means a slash, not a palette.
      const target = event.target

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return
      }

      event.preventDefault()
      setOpen((previous) => !previous)
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  /**
   * Every row handed to `cmdk` has already been decided: titles by the substring match below, body
   * results by the server. So nothing is filtered again here, which is both correct — a chunk
   * matching `격리 구조` need not contain that string contiguously, and `cmdk` would have dropped
   * it — and cheap, since `cmdk` no longer scores anything on each keystroke.
   */
  const filter = React.useCallback(() => 1, [])

  const needle = search.trim().toLowerCase()
  const typing = needle.length > 0

  /** Filtered first, then capped — capping the archive before matching would hide anything past
   * the newest few rows. */
  const titleRows = React.useMemo(() => {
    if (!typing) {
      return items.slice(0, IDLE_ITEM_COUNT)
    }

    const rows: PaletteItem[] = []

    for (const item of items) {
      if (item.title.toLowerCase().includes(needle)) {
        rows.push(item)

        if (rows.length === MAX_TITLE_ROWS) {
          break
        }
      }
    }

    return rows
  }, [items, needle, typing])

  const bodyRows = React.useMemo(() => {
    if (!data) {
      return []
    }

    const seen = new Set<string>()
    const rows: SearchResultRecord[] = []
    // fumadocs groups the rows of one table into a `table` item; here each row is its own line.
    const records = data.items.flatMap((item) => (item.type === "table" ? item.rows : [item]))

    for (const result of records) {
      // A `page` result repeats what the title group already showed.
      if (result.type === "page" || seen.has(result.content)) {
        continue
      }

      seen.add(result.content)
      rows.push(result)

      if (rows.length === MAX_BODY_ROWS) {
        break
      }
    }

    return rows
  }, [data])

  /** Closing always resets the query, so the palette opens on the idle list rather than on the
   * results of whatever was searched for last. */
  const onOpenChange = (next: boolean) => {
    setOpen(next)

    if (!next) {
      setSearch("")
    }
  }

  const go = (url: string) => {
    onOpenChange(false)
    router.push(url)
  }

  /**
   * `isLoading` turns true on the keystroke and stays true through the debounce and the round
   * trip, so the spinner holds steady while someone types rather than flickering per request.
   */
  const loading = typing && isLoading

  const openSearch = React.useCallback(() => setOpen(true), [])

  return (
    <OpenSearchContext.Provider value={openSearch}>
      {children}

      <CommandDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Search the archive"
        description="Find a page by title, or search the text inside one."
      >
        <Command filter={filter}>
          {/* The spinner is positioned over the input rather than added to its `InputGroup`, which
              would mean editing the vendored component. This is how shadcn's own menu does it. */}
          <div className="relative">
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder="Search the archive…"
            />
            {loading && (
              <div className="pointer-events-none absolute top-1/2 right-3 z-10 -translate-y-1/2">
                <Loader2Icon
                  role="status"
                  aria-label="Searching"
                  className="text-muted-foreground size-4 animate-spin"
                />
              </div>
            )}
          </div>
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>

            <CommandGroup heading={typing ? "Pages" : "Recent"}>
              {titleRows.map((item) => (
                <CommandItem
                  key={item.number}
                  value={item.title}
                  onSelect={() => go(`/i/${item.number}`)}
                >
                  <span className="line-clamp-1">{item.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>

            {bodyRows.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Text">
                  {bodyRows.map((result) => (
                    <CommandItem key={result.id} value={result.id} onSelect={() => go(result.url)}>
                      <BodyText result={result} query={data?.query ?? ""} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </OpenSearchContext.Provider>
  )
}

/**
 * Opens the palette. Sits in a page's header rather than the layout, so it reaches the palette
 * through the context above.
 */
export function SearchTrigger({ className }: { className?: string }) {
  const openSearch = React.useContext(OpenSearchContext)

  if (!openSearch) {
    throw new Error("SearchTrigger must be rendered inside SearchProvider.")
  }

  return (
    <button
      type="button"
      onClick={openSearch}
      // `h-8` and the radius match the `sm` button beside it so the pair sits flush. Filled rather
      // than outlined: this opens a search field, and reading as one tells you that before the
      // label does.
      //
      // Hidden below `sm`. It asks for 160px of a 311px header on a 375px screen, and the shortcut
      // it advertises needs a keyboard, so on a phone it is a wide button naming something you
      // cannot press. Note that this leaves no way into search there, since `⌘K` and `/` both want
      // a keyboard too.
      className={cn(
        "bg-muted text-muted-foreground hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 hidden h-8 w-40 items-center gap-2 rounded-[min(var(--radius-md),10px)] pr-1.5 pl-2.5 text-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none sm:flex",
        className
      )}
    >
      <SearchIcon className="size-4 shrink-0" />
      <span className="flex-1 text-left">Search</span>
      <SearchShortcutHint />
    </button>
  )
}

/** Nothing to subscribe to — the platform does not change while the page is open. */
const noSubscription = () => () => {}

/**
 * Which modifier to name depends on the platform, which the server cannot know, so it renders
 * nothing there and fills in on hydration. `useSyncExternalStore` is how to read a browser value
 * with a server fallback without reaching for an effect. The button's width is fixed, so nothing
 * moves when the hint arrives.
 */
function SearchShortcutHint() {
  const modifier = React.useSyncExternalStore(
    noSubscription,
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘" : "Ctrl "),
    () => null
  )

  if (!modifier) {
    return null
  }

  return (
    <kbd className="bg-background text-muted-foreground pointer-events-none rounded border px-1 py-0.5 font-mono text-[10px] leading-none select-none">
      {modifier}K
    </kbd>
  )
}

/** Renders its children and nothing of its own. */
function Children({ children }: { children?: React.ReactNode }) {
  return children
}

function Nothing() {
  return null
}

/**
 * Flattens a chunk's Markdown into one line of inline text. Blocks become spans so the row clamps
 * to a single line, links become spans because the row is already the link, and media renders
 * nothing. A table row arrives as a table with its header; the header repeats on every row of the
 * table, so only the row's own cells are shown, joined by a dot — the same choice fumadocs' own
 * dialog makes for a table row.
 */
const inlineComponents: Partial<Components> = {
  a: "span",
  p: "span",
  div: "span",
  blockquote: "span",
  h1: "span",
  h2: "span",
  h3: "span",
  h4: "span",
  h5: "span",
  h6: "span",
  ul: "span",
  ol: "span",
  li: "span",
  pre: "span",
  br: () => " ",
  img: Nothing,
  video: Nothing,
  audio: Nothing,
  iframe: Nothing,
  table: Children,
  thead: Nothing,
  tbody: Children,
  tr: Children,
  td: ({ children }) => <span className="not-last:after:content-['_·_']">{children}</span>,
}

/**
 * One body result, rendered from the Markdown fumadocs has already parsed and highlighted with the
 * CSS Custom Highlight API rather than `<mark>` elements; `::highlight(fd-search)` in
 * `globals.css` styles the matches. The chunk is muted so the matched run reads as the highlight,
 * and clamped to one line so every row keeps the 32px height the rest of the list has.
 *
 * `query` is the one the results answered, not what is in the input, so a row still on screen
 * from the previous search keeps the highlights that explain why it is there.
 */
function BodyText({ result, query }: { result: SearchResultRecord; query: string }) {
  const highlightRef = useHighlightQuery(query)
  const content = React.useMemo(
    () => toJsx(result.hastContent, { components: inlineComponents }),
    [result.hastContent]
  )

  return (
    <span ref={highlightRef} className="text-muted-foreground line-clamp-1">
      {content}
    </span>
  )
}
