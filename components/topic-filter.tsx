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
 * The topic filter above the list.
 *
 * The line is one row tall and clips whatever wraps past it, so it never grows a second line; `…`
 * always opens the full list rather than only the clipped part, which is what lets this go without
 * measuring anything.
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

  return (
    <nav aria-label="Topics" className="mt-6 flex items-center gap-x-4">
      <div className="flex h-4 min-w-0 flex-1 flex-wrap gap-x-4 overflow-hidden">
        {options.map((option) => (
          <TopicLink
            key={option.slug}
            option={option}
            active={option.slug === active}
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
          aria-label="All topics"
          className="text-foreground/45 hover:text-foreground data-popup-open:text-foreground -mx-1 flex h-4 shrink-0 items-center px-1 transition-colors hover:transition-none"
        >
          <Ellipsis className="size-4" />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto min-w-36 gap-0 p-1">
          {options.map((option) => (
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
}: {
  option: TopicOption
  active: boolean
  className: string
}) {
  return (
    <Link
      href={option.slug ? `/?topic=${option.slug}` : "/"}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={cn("shrink-0 transition-colors hover:transition-none", className)}
    >
      {option.name}
    </Link>
  )
}
