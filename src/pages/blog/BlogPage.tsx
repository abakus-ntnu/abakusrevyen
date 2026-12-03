import { useCallback } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { listPosts, maxPostPage } from '@/features/blog/api/posts'
import { formatPostDate, isPostPreview } from '@/features/blog/post-presentation'
import { useResource } from '@/hooks/use-resource'

export function BlogPage() {
  const [params] = useSearchParams()
  const value = params.get('page')
  const parsedPage = value && /^[1-9]\d*$/.test(value) ? Number(value) : 1
  const page = Number.isSafeInteger(parsedPage) && parsedPage <= maxPostPage ? parsedPage : 1
  const load = useCallback(() => listPosts({ page }), [page])
  const { state, retry } = useResource(load)

  return (
    <PageContainer title="Blogg" intro="Nytt fra Abakusrevyen.">
      {state.status === 'loading' && <p role="status" className="text-muted-foreground">Henter innlegg …</p>}
      {state.status === 'error' && (
        <div role="alert">
          <p>Vi fikk ikke hentet innleggene akkurat nå.</p>
          <button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          {state.data.posts.length === 0 && <p role="status" className="text-muted-foreground">{page === 1 ? 'Det er ingen innlegg ennå.' : 'Det er ingen innlegg på denne siden.'}</p>}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.data.posts.map((post) => (
              <article key={post.id} className="overflow-hidden rounded-lg border bg-card shadow-sm">
                {post.coverImageUrl && <img src={post.coverImageUrl} alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" />}
                <div className="space-y-3 p-6">
                  {isPostPreview(post) && <p className="text-sm font-medium text-primary">Forhåndsvisning</p>}
                  {post.publishedAt && <p className="text-sm text-muted-foreground"><time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time></p>}
                  <h2 className="font-heading text-xl font-semibold"><Link to={`/blogg/${encodeURIComponent(post.slug)}`} className="text-primary hover:underline">{post.title}</Link></h2>
                  {post.excerpt && <p className="text-muted-foreground">{post.excerpt}</p>}
                </div>
              </article>
            ))}
          </div>
          {(page > 1 || state.data.hasNextPage) && (
            <nav aria-label="Sider i bloggen" className="mt-8 flex items-center gap-6">
              {page > 1 && <Link className="font-medium text-primary hover:underline" to={page === 2 ? '/blogg' : `/blogg?page=${page - 1}`}>Forrige side</Link>}
              <span>Side {page}</span>
              {state.data.hasNextPage && page < maxPostPage && <Link className="font-medium text-primary hover:underline" to={`/blogg?page=${page + 1}`}>Neste side</Link>}
            </nav>
          )}
        </>
      )}
    </PageContainer>
  )
}
