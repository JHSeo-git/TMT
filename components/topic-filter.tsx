"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Ellipsis } from "lucide-react"

import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface TopicOption {
  slug: string
  name: string
}

interface TopicFilterProps {
  topics: TopicOption[]
  /** The element whose `data-topic` the list's CSS filters on. */
  listId: string
}

const ALL: TopicOption = { slug: "", name: "all" }

/**
 * The topic filter above the list: one line, and whatever does not fit goes behind `…`.
 *
 * The rows themselves are server-rendered and filtered by CSS on `data-topic` (see `app/page.tsx`),
 * so this component only reads `?topic=` and mirrors it onto the list element. That keeps the list
 * out of the client bundle and the page static.
 */
export function TopicFilter({ topics, listId }: TopicFilterProps) {
  const searchParams = useSearchParams()
  const requested = searchParams.get("topic") ?? ""
  const active = topics.some((topic) => topic.slug === requested) ? requested : ""

  React.useEffect(() => {
    const list = document.getElementById(listId)
    if (!list) {
      return
    }
    if (active) {
      list.dataset.topic = active
    } else {
      delete list.dataset.topic
    }
  }, [active, listId])

  const options = [ALL, ...topics]
  const rowRef = React.useRef<HTMLDivElement>(null)
  const wrapped = useWrappedSlugs(rowRef, active)
  const overflow = options.filter((option) => wrapped.includes(option.slug))

  return (
    <nav aria-label="Topics" className="mt-6 flex items-center gap-x-4">
      {/* One line tall: options that wrap past it are clipped here and listed behind `…`. */}
      <div ref={rowRef} className="flex h-4 min-w-0 flex-1 flex-wrap gap-x-4 overflow-hidden">
        {options.map((option) => (
          <TopicLink
            key={option.slug}
            option={option}
            active={option.slug === active}
            aria-hidden={wrapped.includes(option.slug) || undefined}
            tabIndex={wrapped.includes(option.slug) ? -1 : undefined}
            className={cn(
              "text-xs leading-4",
              option.slug === active
                ? "text-foreground font-semibold"
                : "text-foreground/45 hover:text-foreground"
            )}
          />
        ))}
      </div>

      <Popover>
        <PopoverTrigger
          aria-label="More topics"
          // `invisible` rather than unmounted: the row's width must not depend on what it holds.
          className={cn(
            "text-foreground/45 hover:text-foreground data-popup-open:text-foreground -mx-1 flex h-4 shrink-0 items-center px-1 transition-colors hover:transition-none",
            overflow.some((option) => option.slug === active) && "text-foreground",
            overflow.length === 0 && "invisible"
          )}
        >
          <Ellipsis className="size-4" />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto min-w-36 gap-0 p-1">
          {overflow.map((option) => (
            <TopicLink
              key={option.slug}
              option={option}
              active={option.slug === active}
              className={cn(
                "hover:bg-muted rounded-sm px-2 py-1.5 text-xs",
                option.slug === active
                  ? "text-foreground font-semibold"
                  : "text-foreground/60 hover:text-foreground"
              )}
            />
          ))}
        </PopoverContent>
      </Popover>
    </nav>
  )
}

function TopicLink({
  option,
  active,
  className,
  ...props
}: {
  option: TopicOption
  active: boolean
  className: string
} & Omit<React.ComponentProps<typeof Link>, "href" | "className">) {
  return (
    <Link
      href={option.slug ? `/?topic=${option.slug}` : "/"}
      scroll={false}
      data-slug={option.slug}
      aria-current={active ? "page" : undefined}
      className={cn("shrink-0 transition-colors hover:transition-none", className)}
      {...props}
    >
      {option.name}
    </Link>
  )
}

/**
 * The options the row has wrapped onto a second line, which its fixed height clips. The browser
 * already did the layout, so this only reads where each option landed — no widths are summed.
 *
 * Re-read when the row resizes, when web fonts finish loading (they change every width without
 * resizing the row), and when the active option changes (bold is wider).
 */
function useWrappedSlugs(rowRef: React.RefObject<HTMLDivElement | null>, active: string) {
  const [wrapped, setWrapped] = React.useState<string[]>([])

  React.useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) {
      return
    }

    const update = () => {
      const links = Array.from(row.children) as HTMLElement[]
      const firstLine = links[0]?.offsetTop ?? 0
      const next = links
        .filter((link) => link.offsetTop > firstLine)
        .map((link) => link.dataset.slug ?? "")
      setWrapped((previous) => (previous.join() === next.join() ? previous : next))
    }

    update()
    document.fonts.ready.then(update)
    const observer = new ResizeObserver(update)
    observer.observe(row)
    return () => observer.disconnect()
  }, [rowRef, active])

  return wrapped
}
