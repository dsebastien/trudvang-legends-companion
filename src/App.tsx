import { lazy } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router'
import './App.css'
import logo from './assets/logo.jpg'
import Campaigns from './components/campaigns'
import Heroes from './components/heroes'
import Journal from './components/journal'
import LazyPage from './components/lazy-page'
import Manage from './components/manage'
import NewCampaign from './components/new-campaign'
import Play from './components/play'
import { AppContextProvider } from './store/context'
import type { AppData } from './types'

// The share pages and their QR code library load on demand, out of the main bundle.
const SharePage = lazy(() =>
    import('./components/share').then((module) => ({ default: module.SharePage }))
)
const SharedCampaign = lazy(() =>
    import('./components/share').then((module) => ({ default: module.SharedCampaign }))
)

const App = ({ initialData }: { initialData?: AppData | undefined }) => (
    <AppContextProvider initialData={initialData}>
        <div className='app-shell'>
            <header className='site-header'>
                <Link className='brand-link' to='/' aria-label='Trudvang Legends Companion home'>
                    <img src={logo} alt='Trudvang Legends' className='logo' />
                </Link>
                <p className='site-caption'>A companion for your adventures</p>
                <nav className='site-nav' aria-label='Main'>
                    <NavLink className='site-nav-link' to='/heroes'>
                        Heroes
                    </NavLink>
                </nav>
            </header>
            <Routes>
                <Route path='/' element={<Campaigns />} />
                <Route path='/heroes' element={<Heroes />} />
                <Route path='/new' element={<NewCampaign />} />
                <Route path='/c/:campaignId' element={<Play />} />
                <Route path='/c/:campaignId/manage' element={<Manage />} />
                <Route path='/c/:campaignId/journal' element={<Journal />} />
                <Route
                    path='/c/:campaignId/share'
                    element={
                        <LazyPage>
                            <SharePage />
                        </LazyPage>
                    }
                />
                <Route
                    path='/share/:payload'
                    element={
                        <LazyPage>
                            <SharedCampaign />
                        </LazyPage>
                    }
                />
                <Route path='*' element={<Navigate to='/' replace />} />
            </Routes>
            <footer className='site-footer'>Keep your runes close. Trust your fate.</footer>
        </div>
    </AppContextProvider>
)

export default App
