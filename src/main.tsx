import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './app/App'
import './styles/global.css'
import './styles/theme.css'
import './components/layout/Header/adminNavigation.css'
import './components/layout/Header/customerNavigation.css'
import './styles/expandableCards.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>,
)
