import { Route, Routes } from "react-router"
import "./App.css"
import Home from "./components/home"
import Draw from "./components/draw"
import logo from "./assets/logo.jpg"
import Edit from "./components/edit"
import { AppContextProvider } from "./store/context"
import { Link } from "react-router"

const App = () => {
	return (
		<AppContextProvider>
			<div className="app-shell">
				<header className="site-header">
					<Link className="brand-link" to="/" aria-label="Trudvang Legends Rune Draw home">
						<img src={logo} alt="Trudvang Legends" className="logo" />
					</Link>
					<p className="site-caption">A companion for your adventures</p>
				</header>
				<Routes>
					<Route path="/" element={<Home />} />
					<Route path="/draw/:char" element={<Draw />} />
					<Route path="/edit/:char" element={<Edit />} />
				</Routes>
				<footer className="site-footer">Keep your runes close. Trust your fate.</footer>
			</div>
		</AppContextProvider>
	)
}

export default App
