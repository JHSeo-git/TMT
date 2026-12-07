"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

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
 * The topic filter above the list: one line, and whatever does not fit goes behind `···`, the way
 * claude.dev's category tabs do.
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
  const { wrapped, moreLeft } = useWrapped(rowRef, active)
  const overflow = options.filter((option) => wrapped.includes(option.slug))

  return (
    <nav aria-label="Topics" className="relative mt-6">
      {/*
       * One line tall: options that wrap past it are clipped here and listed behind `···`. The
       * right padding keeps room for `···`, which sits right after the last option that fits.
       */}
      <div ref={rowRef} className="flex h-4 flex-wrap gap-x-4 overflow-hidden pr-8">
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

      {overflow.length > 0 && (
        <Popover>
          <PopoverTrigger
            aria-label="More topics"
            style={{ left: moreLeft }}
            className={cn(
              "data-popup-open:text-foreground absolute top-0 text-xs leading-4 tracking-widest transition-colors hover:transition-none",
              overflow.some((option) => option.slug === active)
                ? "text-foreground font-semibold"
                : "text-foreground/45 hover:text-foreground"
            )}
          >
            ···
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto min-w-36 gap-0 p-1">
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
      )}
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
 * The options the row has wrapped onto a second line, which its fixed height clips, and where `···`
 * goes: one gap after the last option still on the first line. The browser already did the layout,
 * so this only reads where each option landed — no widths are summed.
 *
 * Re-read when the row resizes, when web fonts finish loading (they change every width without
 * resizing the row), and when the active option changes (bold is wider).
 */
function useWrapped(rowRef: React.RefObject<HTMLDivElement | null>, active: string) {
  const [state, setState] = React.useState<{ wrapped: string[]; moreLeft: number }>({
    wrapped: [],
    moreLeft: 0,
  })

  React.useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) {
      return
    }

    const update = () => {
      const links = Array.from(row.children) as HTMLElement[]
      const firstLine = links[0]?.offsetTop ?? 0
      const visible = links.filter((link) => link.offsetTop === firstLine)
      const last = visible[visible.length - 1]
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      const wrapped = links
        .filter((link) => link.offsetTop > firstLine)
        .map((link) => link.dataset.slug ?? "")
      const moreLeft = last ? last.offsetLeft + last.offsetWidth + gap : 0

      setState((previous) =>
        previous.wrapped.join() === wrapped.join() && previous.moreLeft === moreLeft
          ? previous
          : { wrapped, moreLeft }
      )
    }

    update()
    document.fonts.ready.then(update)
    const observer = new ResizeObserver(update)
    observer.observe(row)
    return () => observer.disconnect()
  }, [rowRef, active])

  return state
}
