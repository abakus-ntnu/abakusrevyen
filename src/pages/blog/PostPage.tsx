import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { getPost } from '@/features/blog/api/posts'
import { PostBody } from '@/features/blog/post-body'
import { formatPostDate, isPostPreview } from '@/features/blog/post-presentation'
import { useResource } from '@/hooks/use-resource'

export function PostPage() {
  const { slug = '' } = useParams()
  const load = useCallback(() => getPost(slug), [slug])
  const { state, retry } = useResource(load)

  if (state.status === 'loading') {
    return <PageContainer title="Blogg"><p role="status" className="text-muted-foreground">Henter innlegg …</p></PageContainer>
  }

  if (state.status === 'error') {
    return <PageContainer title="Blogg"><div role="alert"><p>Vi fikk ikke hentet innlegget akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button></div></PageContainer>
  }

  const post = state.data
  if (!post) {
    return <PageContainer title="Fant ikke innlegget" intro="Innlegget finnes ikke, eller er ikke tilgjengelig."><Link to="/blogg" className="font-medium text-primary hover:underline">Tilbake til bloggen</Link></PageContainer>
  }

  return (
    <PageContainer title={post.title} intro={post.excerpt}>
      <article className="max-w-3xl">
        {isPostPreview(post) && <p className="mb-3 text-sm font-medium text-primary">Forhåndsvisning</p>}
        <div className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {post.authorName && <span>{post.authorName}</span>}
          {post.publishedAt && <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>}
        </div>
        {post.coverImageUrl && <img src={post.coverImageUrl} alt="" className="mb-8 w-full rounded-lg object-cover" />}
        <PostBody body={post.body} />
        <Link to="/blogg" className="mt-10 inline-block font-medium text-primary hover:underline">Tilbake til bloggen</Link>
      </article>
    </PageContainer>
  )
}
