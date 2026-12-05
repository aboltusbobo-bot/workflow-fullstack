// SEO-хелпер для публичных страниц: уникальные title/description,
// canonical и Open Graph для каждой страницы.

export function useSeo(options: {
  title: string
  description: string
  path: string
  image?: string
  type?: 'website' | 'article'
}) {
  const config = useRuntimeConfig()
  const siteUrl: string = config.public.siteUrl
  const url = `${siteUrl}${options.path}`
  const image = `${siteUrl}${options.image ?? '/img/og-cover.webp'}`

  useSeoMeta({
    title: options.title,
    description: options.description,
    ogTitle: options.title,
    ogDescription: options.description,
    ogType: options.type ?? 'website',
    ogUrl: url,
    ogImage: image,
    ogSiteName: 'WorkFlow',
    twitterCard: 'summary_large_image',
    twitterTitle: options.title,
    twitterDescription: options.description,
    twitterImage: image,
  })
  useHead({
    link: [{ rel: 'canonical', href: url }],
    htmlAttrs: { lang: 'ru' },
  })
}
