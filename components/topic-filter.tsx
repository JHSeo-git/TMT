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
  count: number
}

interface TopicFilterProps {
  topics: TopicOption[]
  total: number
  /** The element whose `data-topic` the list's CSS filters on. */
  listId: string
}

const ALL = { slug: "", name: "all" }

/**
 * The topic filter above the list: one line, and whatever does not fit goes behind `…`.
 *
 * The rows themselves are server-rendered and filtered by CSS on `data-topic` (see `app/page.tsx`),
 * so this component only reads `?topic=` and mirrors it onto the list element. That keeps the list
 * out of the client bundle and the page static.
 */
export function TopicFilter({ topics, total, listId }: TopicFilterProps) {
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

  const options = [{ ...ALL, count: total }, ...topics]
  const visibleCount = useVisibleCount(options.length)
  const { rowRef, measureRef, moreRef, count } = visibleCount
  const hidden = options.slice(count)
  const hiddenActive = hidden.some((option) => option.slug === active)

  return (
    <nav aria-label="Topics" className="relative mt-6">
      {/* Laid out once at full width, unseen, so each option's width is known before choosing. */}
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute flex gap-x-4 whitespace-nowrap"
      >
        {options.map((option) => (
          <TopicLink key={option.slug} option={option} active={false} tabIndex={-1} />
        ))}
      </div>

      <div ref={rowRef} className="flex items-center gap-x-4 overflow-hidden whitespace-nowrap">
        {options.slice(0, count).map((option) => (
          <TopicLink key={option.slug} option={option} active={option.slug === active} />
        ))}

        <Popover>
          <PopoverTrigger
            ref={moreRef}
            aria-label="More topics"
            className={cn(
              "text-foreground/45 hover:text-foreground data-popup-open:text-foreground -mx-1 flex h-4 items-center px-1 transition-colors hover:transition-none",
              hiddenActive && "text-foreground",
              hidden.length === 0 && "invisible"
            )}
          >
            <Ellipsis className="size-4" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto min-w-40 gap-0 p-1">
            {hidden.map((option) => (
              <Link
                key={option.slug}
                href={option.slug ? `/?topic=${option.slug}` : "/"}
                scroll={false}
                aria-current={option.slug === active ? "page" : undefined}
                className={cn(
                  "hover:bg-muted flex items-center justify-between gap-6 rounded-sm px-2 py-1.5 text-xs",
                  option.slug === active
                    ? "text-foreground font-semibold"
                    : "text-foreground/60 hover:text-foreground"
                )}
              >
                {option.name}
                <span className="text-foreground/30 text-[11px] font-normal tabular-nums">
                  {option.count}
                </span>
              </Link>
            ))}
          </PopoverContent>
        </Popover>
      </div>
    </nav>
  )
}

function TopicLink({
  option,
  active,
  tabIndex,
}: {
  option: TopicOption
  active: boolean
  tabIndex?: number
}) {
  return (
    <Link
      href={option.slug ? `/?topic=${option.slug}` : "/"}
      scroll={false}
      tabIndex={tabIndex}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 text-xs transition-colors hover:transition-none",
        active ? "text-foreground font-semibold" : "text-foreground/45 hover:text-foreground"
      )}
    >
      {option.name}
      <span
        className={cn(
          "ml-[3px] text-[11px] font-normal tabular-nums",
          active ? "text-foreground/45" : "text-foreground/30"
        )}
      >
        {option.count}
      </span>
    </Link>
  )
}

/**
 * How many options fit on the line, leaving room for `…` when not all of them do. Until the first
 * measurement every option renders and the row clips, which is what the server sends.
 */
function useVisibleCount(total: number) {
  const rowRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  const moreRef = React.useRef<HTMLButtonElement>(null)
  const [count, setCount] = React.useState(total)

  React.useLayoutEffect(() => {
    const row = rowRef.current
    const measure = measureRef.current
    const more = moreRef.current
    if (!row || !measure || !more) {
      return
    }

    const update = () => {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      const widths = Array.from(measure.children, (child) => (child as HTMLElement).offsetWidth)
      const available = row.clientWidth
      const moreWidth = more.offsetWidth + gap

      let used = 0
      let fit = 0
      for (const [index, width] of widths.entries()) {
        const next = used + (index > 0 ? gap : 0) + width
        const reserve = index < widths.length - 1 ? moreWidth : 0
        if (next + reserve > available) {
          break
        }
        used = next
        fit = index + 1
      }
      setCount(Math.max(fit, 1))
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(row)
    observer.observe(measure)
    return () => observer.disconnect()
  }, [total])

  return { rowRef, measureRef, moreRef, count }
}
