import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DilekceEkrani } from './bilesenler/DilekceEkrani'
import './stil.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DilekceEkrani />
  </StrictMode>,
)
