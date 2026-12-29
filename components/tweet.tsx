"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { renderXPost, type XTheme } from "@/lib/x-widgets"

interface TweetProps {
  id: string
}

/**
 * A post on X, drawn by X's own embed script. The server renders only a link to the post, which
 * gives way once the embed is ready and stays when it never is: no JavaScript, a blocked script, a
 * deleted post.
 */
export function Tweet({ id }: TweetProps) {
  const targetRef = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<"pending" | "rendered" | "failed">("pending")
  const theme = React.useSyncExternalStore<XTheme>(subscribeToTheme, readTheme, () => "light")

  React.useEffect(() => {
    const target = targetRef.current
    if (!target) {
      return
    }

    // Drawn out of sight and swapped in when done, so the link, or the embed in the previous
    // theme, stays up until then.
    const slot = document.createElement("div")
    slot.className = "invisible absolute inset-x-0 top-0"
    target.append(slot)
    let cancelled = false

    void renderXPost(id, slot, theme)
      .catch(() => false)
      .then((rendered) => {
        if (cancelled) {
          return
        }
        if (rendered) {
          slot.className = ""
          target.replaceChildren(slot)
          setState("rendered")
        } else {
          slot.remove()
          setState((current) => (current === "rendered" ? current : "failed"))
        }
      })

    return () => {
      cancelled = true
      // A slot already swapped in stays up while its replacement is drawn.
      if (slot.className) {
        slot.remove()
      }
    }
  }, [id, theme])

  return (
    <div
      className={cn(
        "not-prose relative my-6",
        // Holds roughly a short post's height so the text below moves less when the embed appears.
        // Only where scripts run: without them the link is all there will be.
        state === "pending" && "[@media(scripting:enabled)]:min-h-56"
      )}
    >
      {state !== "rendered" && (
        <a
          href={`https://x.com/i/status/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline decoration-1 underline-offset-4"
        >
          X에서 게시물 보기
        </a>
      )}
      <div ref={targetRef} />
    </div>
  )
}

/** The site's theme is the `dark` class on `<html>`, as in `app/globals.css`. */
function readTheme(): XTheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light"
}

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ["class"] })
  return () => observer.disconnect()
}
