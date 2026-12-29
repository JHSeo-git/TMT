/**
 * X's official embed script. Posts are drawn by X itself rather than from data this site fetches:
 * `cdn.syndication.twimg.com`, which react-tweet reads, started answering 403 for every post in
 * December 2026.
 */

/** Where the documented `platform.x.com` address redirects to, uncached. */
const WIDGETS_SRC = "https://platform.twitter.com/widgets.js"

export type XTheme = "light" | "dark"

interface XWidgets {
  ready: (callback: (twttr: XWidgets) => void) => void
  widgets: {
    /** Resolves without an element when X has no such post to show. */
    createTweet: (
      id: string,
      target: HTMLElement,
      options: { theme: XTheme; dnt: boolean; lang: string }
    ) => Promise<HTMLElement | undefined>
  }
}

declare global {
  interface Window {
    twttr?: XWidgets
  }
}

let widgets: Promise<XWidgets> | undefined

/**
 * Adds the script on first use and shares it between every embed, across client-side navigation
 * too. A failed load is forgotten, so an embed on the next page tries again.
 */
function loadXWidgets(): Promise<XWidgets> {
  widgets ??= new Promise<XWidgets>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = WIDGETS_SRC
    script.async = true
    script.onload = () => {
      if (window.twttr) {
        window.twttr.ready(resolve)
      } else {
        reject(new Error("widgets.js loaded without defining twttr"))
      }
    }
    script.onerror = () => {
      script.remove()
      reject(new Error("widgets.js failed to load"))
    }
    document.head.append(script)
  }).catch((error: unknown) => {
    widgets = undefined
    throw error
  })

  return widgets
}

/** Draws a post into `target` and reports whether X had one to draw. */
export async function renderXPost(id: string, target: HTMLElement, theme: XTheme) {
  const twttr = await loadXWidgets()
  const element = await twttr.widgets.createTweet(id, target, { theme, dnt: true, lang: "ko" })
  return element !== undefined
}
