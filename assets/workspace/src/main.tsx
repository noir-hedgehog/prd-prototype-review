import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './components/review.css'
import { Review } from './components/review'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Review>
      <App />
    </Review>
  </StrictMode>,
)
