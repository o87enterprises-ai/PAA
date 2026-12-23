import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { DemoBar } from './demo/DemoBar'
import { installDemo } from './demo/install'
import { A11yProvider } from './lib/a11y'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import '@fontsource/eb-garamond/latin-400.css'
import '@fontsource/eb-garamond/latin-500.css'
import '@fontsource/eb-garamond/latin-400-italic.css'
import '@fontsource/jost/latin-300.css'
import '@fontsource/jost/latin-400.css'
import '@fontsource/jost/latin-500.css'
import './styles/tailwind.css'
import { registerSW } from 'virtual:pwa-register'

registerSW({ immediate: true })

// The demo is one file opened from disk, so it routes with the # part of the address
const Router = import.meta.env.VITE_DEMO ? HashRouter : BrowserRouter
if (import.meta.env.VITE_DEMO) installDemo()

const queryClient = new QueryClient()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <A11yProvider>
        <Router>
          <App />
          {import.meta.env.VITE_DEMO && <DemoBar />}
        </Router>
      </A11yProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
