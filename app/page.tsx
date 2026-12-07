import { Suspense } from "react"
import { Link } from "next-view-transitions"

import { config, getAllPublishedItems, type Item } from "@/lib/github"
import { isKnownTopic, TOPIC_LABELS, topicDisplayName, topicSlug } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { SearchTrigger } from "@/components/search-palette"
import { TopicFilter, type TopicOption } from "@/components/topic-filter"

const LIST_ID = "archive"

export default async function Page() {
  const items = await getAllPublishedItems()
  const topics = topicOptions(items)

  return (
    <>
      <div className="mt-10 flex items-center justify-between gap-2">
        <h1 className="m-0 cursor-default font-semibold">TMT</h1>
        <div className="flex items-center gap-2">
          <SearchTrigger />
          <a
            href={`https://github.com/${config.owner}/${config.repo}/issues/new?template=Blank+issue`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          >
            New
          </a>
        </div>
      </div>
      {/* `useSearchParams` makes the filter client-only on a static page; the box holds its line. */}
      <Suspense fallback={<div className="mt-6 h-4" />}>
        <TopicFilter topics={topics} listId={LIST_ID} />
      </Suspense>
      <style>{topicFilterCss(topics)}</style>
      <article id={LIST_ID}>
        {groupByYear(items).map(([year, yearItems]) => (
          <section key={year} className="mt-8">
            <h2 className="text-foreground/40 border-border m-0 border-b pb-1 text-xs font-medium tracking-widest tabular-nums">
              {year}
            </h2>
            <ul className="mt-2">
              {yearItems.map((item) => (
                <li key={item.id} data-topics={itemTopicSlugs(item)}>
                  <Link href={`/i/${item.number}`} className="group flex items-center gap-1 py-1.5">
                    <span className="text-sm text-slate-700 group-hover:text-slate-900">
                      {item.title}
                    </span>
                    <span className="flex-1 overflow-hidden"></span>
                    <time className="text-foreground/50 group-hover:text-foreground block text-sm tracking-tighter tabular-nums transition-colors group-hover:transition-none">
                      {formatDate(item.createdAt)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </>
  )
}

/** Topics that carry at least one item, the largest first. */
function topicOptions(items: Item[]): TopicOption[] {
  return TOPIC_LABELS.map((label) => ({
    label,
    count: items.filter((item) => item.topics.includes(label)).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ label }) => ({ slug: topicSlug(label), name: topicDisplayName(label) }))
}

function itemTopicSlugs(item: Item): string {
  return item.topics.filter(isKnownTopic).map(topicSlug).join(" ")
}

/**
 * With `data-topic` set on the list, hides the rows without that topic and the years left empty.
 * Generated per topic because CSS cannot compare an attribute against another one.
 */
function topicFilterCss(topics: TopicOption[]): string {
  return topics
    .map(
      ({ slug }) =>
        `#${LIST_ID}[data-topic="${slug}"] li:not([data-topics~="${slug}"]),` +
        `#${LIST_ID}[data-topic="${slug}"] section:not(:has(li[data-topics~="${slug}"])){display:none}`
    )
    .join("")
}

/** Items arrive newest first, so grouping in encounter order already yields years descending. */
function groupByYear(items: Item[]): [string, Item[]][] {
  const groups = new Map<string, Item[]>()

  for (const item of items) {
    const year = new Date(item.createdAt).getFullYear().toString()
    const group = groups.get(year)

    if (group) {
      group.push(item)
    } else {
      groups.set(year, [item])
    }
  }

  return [...groups]
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return (
    date
      // TODO: toLocaleString locale
      .toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
      .replace(/\. /g, ".")
      .slice(0, -1)
  )
}
