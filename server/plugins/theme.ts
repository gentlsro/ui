import { useRuntimeConfig, useServerHooks } from 'nuxt/server'

export default function theme() {
  const { theme } = useRuntimeConfig().public

  // Set theme & lang
  useServerHooks().hook('render:html', html => {
    html.head.push(`
      <script>
        (function () {
          const cookieByName = (document.cookie || '')
            .split(';')
            .reduce((agg, splitCookie) => {
              const [key, value] = splitCookie.split('=')

              if (!key || !value) {
                return agg
              }

              agg[key.trim()] = value.trim()

              return agg
            }, {})

          // A theme the page sets for itself (the server sets data-page-theme on <html>) wins over every other
          const pageTheme = document.documentElement.getAttribute('data-page-theme')
          const manualTheme = ${!theme || theme === 'auto'} ? '' : '${theme}'
          const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          const setting = pageTheme || manualTheme || cookieByName.theme || (prefersDark ? 'dark' : 'light')
          cookieByName.theme = setting

          document.documentElement.setAttribute('class', setting)
        })()
      </script>
    `)
  })
}
