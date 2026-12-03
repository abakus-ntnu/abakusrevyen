import Markdown from 'react-markdown'

export function PostBody({ body }: { body: string }) {
  return (
    <div className="space-y-4 break-words leading-7 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_h1]:mt-8 [&_h1]:font-heading [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-8 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:font-semibold [&_img]:max-w-full [&_li]:ml-6 [&_ol]:list-decimal [&_pre]:overflow-x-auto [&_ul]:list-disc">
      <Markdown skipHtml components={{
        a: ({ href, title, children }) => href ? <a href={href} title={title}>{children}</a> : <>{children}</>,
        img: ({ src, alt, title }) => src ? <img src={src} alt={alt ?? ''} title={title} /> : null,
      }}>{body}</Markdown>
    </div>
  )
}
