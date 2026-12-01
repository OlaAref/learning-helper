import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {useArea} from './router'
import {useTheme} from './shared/theme'
import Home from './home/Home'
import NotionApp from './notion/NotionApp'
import DbLabApp from './dblab/DbLabApp'
import ArchApp from './arch/ArchApp'
import DbVisualApp from './db_visual/DbVisualApp'
import ArchVisualApp from './arch_visual/ArchVisualApp'

// Each project keeps its own cache, so refreshing one never refetches the other's service.
const notionQueries = new QueryClient()
const dbLabQueries = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } } })
const archQueries = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } } })

export default function App() {
  const [theme, toggleTheme] = useTheme()
  const area = useArea()

  if (area === 'notion') {
    return (
      <QueryClientProvider client={notionQueries}>
        <NotionApp theme={theme} onToggleTheme={toggleTheme} />
      </QueryClientProvider>
    )
  }
  if (area === 'db') {
    return (
      <QueryClientProvider client={dbLabQueries}>
        <DbLabApp theme={theme} onToggleTheme={toggleTheme} />
      </QueryClientProvider>
    )
  }
  if (area === 'arch') {
    return (
      <QueryClientProvider client={archQueries}>
        <ArchApp theme={theme} onToggleTheme={toggleTheme} />
      </QueryClientProvider>
    )
  }
  if (area === 'db-visual') {
    // runs entirely in the browser: no service, so no query client
    return <DbVisualApp theme={theme} onToggleTheme={toggleTheme}/>
  }
  if (area === 'arch-visual') {
    // runs entirely in the browser: no service, so no query client
    return <ArchVisualApp theme={theme} onToggleTheme={toggleTheme}/>
  }
  return <Home theme={theme} onToggleTheme={toggleTheme} />
}
