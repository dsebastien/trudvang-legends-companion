import { Link } from "react-router"
import { Character } from "../types"
import RuneCount from "./rune-count"
import { AppContext } from "../store/app-context"
import { useContext } from "react"

const CharacterItem = ({ item }: { item: Character }) => {
	return (
		<li className="character-card">
			<Link className="character-link" to={`/draw/${item.slug}`}>
				<div className="character-card-heading">
					{item.name}
					<span className="character-card-action" aria-hidden="true">
						Choose character <span>→</span>
					</span>
				</div>
			</Link>
			<div className="character-rune-grid" aria-label={`${item.name} rune bag`}>
				{item.runes.map((rune) => (
					<div key={rune.type} className="character-rune">
						<RuneCount rune={rune} />
					</div>
				))}
			</div>
		</li>
	)
}

const Home = () => {
	const [state] = useContext(AppContext)

	return (
		<main className="page-content">
			<section className="page-intro">
				<p className="eyebrow">The rune keeper</p>
				<h1>Choose your hero</h1>
				<p className="page-description">
					Select a character to prepare their rune bag and begin your draw.
				</p>
			</section>
			<div className="roster-heading">
				<h2>Character roster</h2>
				<span>{state.characters.length} heroes</span>
			</div>
			<ul className="character-grid">
				{state.characters.map((item) => (
					<CharacterItem key={item.slug} item={item} />
				))}
			</ul>
		</main>
	)
}

export default Home
