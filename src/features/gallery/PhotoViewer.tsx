import type { Dispatch, RefObject } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { viewerReducer, ViewerState } from '@/features/gallery/viewer-state'

type ViewerAction = Parameters<typeof viewerReducer>[1]

export function PhotoViewer({ viewer, dispatch, triggerRef }: {
  viewer: ViewerState
  dispatch: Dispatch<ViewerAction>
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const photo = viewer?.album.photos[viewer.index]

  return (
    <Dialog.Root open={viewer !== null} onOpenChange={(open) => { if (!open) dispatch({ type: 'close' }) }}>
      {viewer && photo && (
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/95" />
          <Dialog.Content
            className="fixed inset-0 z-50 flex flex-col text-white"
            aria-modal="true"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              triggerRef.current?.focus()
            }}
            onKeyDown={(event) => {
              if (viewer.zoomed && event.target instanceof HTMLElement && event.target.dataset.photoViewport) return
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault()
                dispatch({ type: event.key === 'ArrowLeft' ? 'previous' : 'next' })
              }
            }}
          >
            <Dialog.Title className="sr-only">Bilde fra {viewer.album.title}</Dialog.Title>
            <Dialog.Description className="sr-only">
              Bruk piltastene for å bla mellom bilder og Escape for å lukke.
            </Dialog.Description>
            <div className="flex items-center justify-between gap-3 p-3 sm:p-5">
              <span aria-live="polite" className="text-sm">{viewer.index + 1} / {viewer.album.photos.length}</span>
              <div className="flex gap-2">
                <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-white/15" onClick={() => dispatch({ type: 'toggle-zoom' })} aria-label={viewer.zoomed ? 'Zoom ut' : 'Zoom inn'}>
                  {viewer.zoomed ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}
                </button>
                <Dialog.Close asChild>
                  <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-white/15" aria-label="Lukk bildevisning"><X aria-hidden="true" /></button>
                </Dialog.Close>
              </div>
            </div>
            <div
              data-photo-viewport="true"
              tabIndex={viewer.zoomed ? 0 : undefined}
              aria-label={viewer.zoomed ? 'Forstørret bilde, bla for å se mer' : undefined}
              className="flex min-h-0 flex-1 overflow-auto"
            >
              <img
                src={photo.url}
                alt={photo.altText ?? `Bilde fra ${viewer.album.title}`}
                className={viewer.zoomed ? 'm-auto h-auto w-[200%] max-w-none shrink-0 self-start' : 'm-auto max-h-full max-w-full object-contain'}
              />
            </div>
            <div className="flex min-h-16 items-center justify-center gap-4 p-3">
              <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-white/15 disabled:opacity-40" aria-label="Forrige bilde" disabled={viewer.index === 0} onClick={() => dispatch({ type: 'previous' })}><ChevronLeft aria-hidden="true" /></button>
              {photo.caption && <p className="text-center text-sm">{photo.caption}</p>}
              <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-white/15 disabled:opacity-40" aria-label="Neste bilde" disabled={viewer.index === viewer.album.photos.length - 1} onClick={() => dispatch({ type: 'next' })}><ChevronRight aria-hidden="true" /></button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  )
}
