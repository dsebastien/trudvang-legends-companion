import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import './App.css'
import logo from './assets/logo.jpg'
import Campaigns from './components/campaigns'
import Journal from './components/journal'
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
            </header>
            <Routes>
                <Route path='/' element={<Campaigns />} />
                <Route path='/new' element={<NewCampaign />} />
                <Route path='/c/:campaignId' element={<Play />} />
                <Route path='/c/:campaignId/manage' element={<Manage />} />
                <Route path='/c/:campaignId/journal' element={<Journal />} />
                <Route
                    path='/c/:campaignId/share'
                    element={
                        <Suspense fallback={<main className='page-content' />}>
                            <SharePage />
                        </Suspense>
                    }
                />
                <Route
                    path='/share/:payload'
                    element={
                        <Suspense fallback={<main className='page-content' />}>
                            <SharedCampaign />
                        </Suspense>
                    }
                />
                <Route path='*' element={<Navigate to='/' replace />} />
            </Routes>
            <footer className='site-footer'>Keep your runes close. Trust your fate.</footer>
        </div>
    </AppContextProvider>
)

export default App
