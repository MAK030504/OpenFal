import EmblaCarousel from 'embla-carousel'

// Defer work until the shelf is visible. The catalog also mounts behind
// the start screen, where carousel widths would otherwise measure zero.
export function mountShelves(root, create = EmblaCarousel) {
  const shelves = new Map()
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || shelves.has(target)) continue
        const el = target.querySelector('.shelf-window')
        const prev = target.querySelector('[data-prev]'),
          next = target.querySelector('[data-next]')
        const carousel = create(el, {
          align: 'start',
          slidesToScroll: 'auto',
          skipSnaps: false,
          watchDrag: (_api, e) => !e.target.closest('button'),
        })
        const update = () => {
          prev.disabled = !carousel.canScrollPrev()
          next.disabled = !carousel.canScrollNext()
          next.parentNode.hidden = prev.disabled && next.disabled
        }
        const instant = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
        prev.onclick = () => carousel.scrollPrev(instant())
        next.onclick = () => carousel.scrollNext(instant())
        carousel.on('select', update).on('reInit', update)
        el.onkeydown = (e) => {
          if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          if (e.key === 'ArrowRight') carousel.scrollNext(instant())
          else carousel.scrollPrev(instant())
        }
        update()
        shelves.set(target, carousel)
        watch.unobserve(target)
      }
    },
    { rootMargin: '500px' },
  )
  for (const s of root.querySelectorAll('.shelf')) watch.observe(s)
  return () => {
    watch.disconnect()
    for (const carousel of shelves.values()) carousel.destroy()
  }
}
