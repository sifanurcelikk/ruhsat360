import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BaslangicEkrani } from './bilesenler/BaslangicEkrani'
import './stil.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BaslangicEkrani />
  </StrictMode>,
)
