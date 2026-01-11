import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import{ MessageProvider } from './Context/usemessagecontext.jsx'
import { BlockProvider } from './Context/BlockContext.jsx'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MessageProvider>
    <BlockProvider>
      <App />
    </BlockProvider>
    </MessageProvider>
  </StrictMode>

)

