import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installNetworkMonitor } from './lib/netmon'
import './index.css'

// 페이지가 그려지기 전에 요청 감시를 켜서, 앱이 만드는 모든 요청을 센다.
installNetworkMonitor()

// 이미 방문한 뒤에는 인터넷이 끊겨도 앱 껍데기가 열리도록 한다(대화는 저장하지 않는다).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* 등록 실패는 조용히 넘긴다 */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
