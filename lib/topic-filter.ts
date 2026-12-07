import { TOPIC_LABELS, topicSlug } from "./labels"

/**
 * How the list's topic filter is applied. The chosen topic lives on `<html data-topic>`, and the
 * CSS below hides what does not match it — the rows are server-rendered, so no item data has to
 * reach the client for this.
 */

/** The list element the filter CSS is scoped to. */
export const TOPIC_LIST_ID = "archive"

const slugs = TOPIC_LABELS.map(topicSlug)

/**
 * Applies `?topic=` on `/` while the HTML is still parsing, before the rows exist; waiting for the
 * filter to hydrate would paint all 400-odd rows first on a direct load of a filtered URL. It lives
 * at the top of the root layout's `<body>` because the layout persists across navigation, so React
 * never renders it on the client, where a script would not run. Client-side navigation is handled
 * by `TopicFilter`. Only a known slug is ever written, so the query string cannot reach the CSS.
 */
export const TOPIC_FROM_URL_SCRIPT = `(function(){if(location.pathname!=="/")return;var t=new URLSearchParams(location.search).get("topic");if(${JSON.stringify(slugs)}.indexOf(t)>-1)document.documentElement.dataset.topic=t})()`

/**
 * With `data-topic` set, hides the rows without that topic and the years left empty. Generated per
 * topic because CSS cannot compare one attribute against another.
 */
export const TOPIC_FILTER_CSS = slugs
  .map(
    (slug) =>
      `html[data-topic="${slug}"] #${TOPIC_LIST_ID} li:not([data-topics~="${slug}"]),` +
      `html[data-topic="${slug}"] #${TOPIC_LIST_ID} section:not(:has(li[data-topics~="${slug}"])){display:none}`
  )
  .join("")
