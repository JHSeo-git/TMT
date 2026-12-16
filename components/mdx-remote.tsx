import { createCompiler } from "@fumadocs/mdx-remote"
import { remarkImage } from "fumadocs-core/mdx-plugins"
import { Tweet as ReactTweet } from "react-tweet"
import recmaMdxHtmlOverride from "recma-mdx-html-override"
import rehypeKatex from "rehype-katex"
import remarkMath from "remark-math"

import { rehypeCodeOptions } from "@/lib/rehype-code-options"
import { cn } from "@/lib/utils"

import { Zoom } from "./zoom"

function getVideoMimeType(src: string): string {
  const extension = src.split(".").pop()?.toLowerCase().split("?")[0]

  const mimeTypes: Record<string, string> = {
    mp4: "video/mp4",
    webm: "video/webm",
    ogg: "video/ogg",
    ogv: "video/ogg",
    mov: "video/quicktime",
    avi: "video/x-msvideo",
    mkv: "video/x-matroska",
    m4v: "video/x-m4v",
  }

  return mimeTypes[extension ?? ""] ?? "video/mp4"
}

// Element overrides receive their children through `props`, which these a11y rules cannot see.
// oxlint-disable jsx-a11y/heading-has-content, jsx-a11y/anchor-has-content
export const components = {
  h1: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h1 className={cn("mt-2 scroll-m-20 text-2xl font-bold", className)} {...props} />
  ),
  h2: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2
      className={cn(
        "mt-14 mb-7 scroll-m-20 text-xl font-semibold tracking-tight first:mt-0",
        className
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3
      className={cn("mt-14 mb-7 scroll-m-20 text-lg font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  h4: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h4
      className={cn("mt-8 scroll-m-20 text-base font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  h5: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h5
      className={cn("mt-8 scroll-m-20 text-sm font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  h6: ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h6
      className={cn("mt-8 scroll-m-20 text-sm font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  a: ({ className, ...props }: React.HTMLAttributes<HTMLAnchorElement>) => (
    <a
      className={cn(
        "font-medium wrap-break-word underline decoration-1 underline-offset-4",
        className
      )}
      {...props}
    />
  ),
  p: ({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p className={cn("leading-7 not-first:mt-6", className)} {...props} />
  ),
  // ul: ({ className, ...props }: React.HTMLAttributes<HTMLUListElement>) => (
  //   <ul
  //     className={cn("my-6 mt-4 list-disc pl-6 [li_>_&]:m-0 [li_>_&]:list-[circle]", className)}
  //     {...props}
  //   />
  // ),
  // ol: ({ className, ...props }: React.HTMLAttributes<HTMLOListElement>) => (
  //   <ol className={cn("my-3 list-decimal pl-6 [li_>_&]:m-0", className)} {...props} />
  // ),
  // li: ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => (
  //   <li
  //     className={cn("mt-2 marker:text-zinc-500 dark:marker:text-zinc-700", className)}
  //     {...props}
  //   />
  // ),
  blockquote: ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => (
    <blockquote className={cn("mt-6 border-l-2 pl-6 italic", className)} {...props} />
  ),
  img: ({
    className,
    alt,
    src,
    loading = "lazy",
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement>) => {
    return (
      <Zoom wrapElement="span">
        {/* oxlint-disable-next-line nextjs/no-img-element */}
        <img className={cn(className)} alt={alt} src={src} loading={loading} {...props} />
      </Zoom>
    )
  },
  video: ({
    className,
    src,
    autoPlay = true,
    loop = true,
    muted = true,
    controls = true,
    playsInline = true,
    ...props
  }: React.VideoHTMLAttributes<HTMLVideoElement>) => {
    return (
      // Item videos are muted by default and none of them has a caption track.
      // oxlint-disable-next-line jsx-a11y/media-has-caption
      <video
        className={cn(
          "relative left-1/2 my-4 block h-auto w-screen -translate-x-1/2 rounded-md border",
          className
        )}
        src={src}
        autoPlay={autoPlay}
        loop={loop}
        controls={controls}
        muted={muted}
        playsInline={playsInline}
        {...props}
      >
        {typeof src === "string" && (
          <>
            <source src={src} type={getVideoMimeType(src)} />
            <p className="text-muted-foreground text-sm">
              Your browser does not support the video tag.
            </p>
          </>
        )}
      </video>
    )
  },
  hr: ({ ...props }: React.HTMLAttributes<HTMLHRElement>) => (
    <hr className="border-t-border mx-auto my-14 w-10 border-t md:my-12" {...props} />
  ),
  Tweet: (props: React.ComponentProps<typeof ReactTweet>) => <ReactTweet {...props} />,
}
// oxlint-enable jsx-a11y/heading-has-content, jsx-a11y/anchor-has-content

export const compiler = createCompiler({
  rehypeCodeOptions,
  remarkPlugins: [
    [remarkMath, { singleDollarTextMath: false }],
    [remarkImage, { onError: "ignore" }],
  ],
  // KaTeX must render math fences before the preset's syntax highlighter sees them.
  rehypePlugins: (v) => [rehypeKatex, ...v],
  recmaPlugins: [
    [
      recmaMdxHtmlOverride,
      {
        tags: ["img", "video"],
      },
    ],
  ],
})
