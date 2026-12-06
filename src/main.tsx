import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installNetworkMonitor } from './lib/netmon'
import './index.css'

// 페이지가 그려지기 전에 요청 감시를 켜서, 앱이 만드는 모든 요청을 센다.
installNetworkMonitor()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
