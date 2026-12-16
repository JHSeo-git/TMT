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
}

const ALL: TopicOption = { slug: "", name: "all" }

/**
 * The topic filter above the list: one line, and whatever does not fit goes behind `···`, the way
 * claude.dev's category tabs do.
 *
 * The rows themselves are server-rendered and filtered by CSS on `<html data-topic>` (see
 * `lib/topic-filter.ts`), so this component only reads `?topic=` and mirrors it there. That keeps the list
 * out of the client bundle and the page static.
 */
export function TopicFilter(props: TopicFilterProps) {
  // `?topic=` is only known in the browser. The root layout's `force-static` prerenders this with
  // empty search params, and hydration never corrects a mismatched attribute, so rendering the
  // line from them would leave `all` marked active on a filtered link. Hold its space until
  // hydration and render from the real URL after.
  const hydrated = React.useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )

  return hydrated ? <TopicFilterLine {...props} /> : <TopicFilterPlaceholder />
}

/** The line's footprint before hydration, so nothing below it moves when it appears. */
export function TopicFilterPlaceholder() {
  return <div className="mt-6 h-4" />
}

const noSubscription = () => () => {}

function TopicFilterLine({ topics }: TopicFilterProps) {
  const searchParams = useSearchParams()
  const requested = searchParams.get("topic") ?? ""
  const active = topics.some((topic) => topic.slug === requested) ? requested : ""

  // `TOPIC_FROM_URL_SCRIPT` already applied `?topic=` on a full load; this keeps it in step with
  // client-side navigation, before paint so the unfiltered list never shows.
  React.useLayoutEffect(() => {
    const root = document.documentElement
    if (active) {
      root.dataset.topic = active
    } else {
      delete root.dataset.topic
    }
    return () => {
      delete root.dataset.topic
    }
  }, [active])

  const options = [ALL, ...topics]
  const rowRef = React.useRef<HTMLDivElement>(null)
  const { wrapped, moreLeft } = useWrapped(rowRef, active)
  const overflow = options.filter((option) => wrapped.includes(option.slug))
  const hiddenActive = overflow.find((option) => option.slug === active)
  // Controlled because choosing a topic only changes `?topic=`, which does not remount the filter.
  const [menuOpen, setMenuOpen] = React.useState(false)

  return (
    <nav aria-label="Topics" className="relative mt-6">
      {/*
       * One line tall: options that wrap past it are clipped here and listed behind `···`, which
       * sits right after the last option that fits. The right padding that makes room for it is
       * added only once something wraps: it can only wrap more, so this settles in one pass.
       */}
      <div
        ref={rowRef}
        className={cn("flex h-4 flex-wrap gap-x-4 overflow-hidden", overflow.length > 0 && "pr-8")}
      >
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
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger
            aria-label={hiddenActive ? `More topics, ${hiddenActive.name} selected` : "More topics"}
            style={{ left: moreLeft }}
            className={cn(
              "data-popup-open:text-foreground absolute top-0 text-xs leading-4 tracking-widest transition-colors hover:transition-none",
              hiddenActive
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
                onClick={() => setMenuOpen(false)}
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
    void document.fonts.ready.then(update)
    const observer = new ResizeObserver(update)
    observer.observe(row)
    return () => observer.disconnect()
  }, [rowRef, active])

  return state
}
