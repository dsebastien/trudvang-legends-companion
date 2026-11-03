import { Link, useParams } from "react-router"
import RuneCount from "./rune-count"
import { ActionType, RuneType } from "../enums"
import { useContext } from "react"
import { AppContext } from "../store/app-context"
import { errorChar } from "../k"

const Edit = () => {
	const { char: slug } = useParams()
	const [state, dispatch] = useContext(AppContext)
	const char = state.characters.find((item) => item.slug === slug) || errorChar

	const onAdd = (type: RuneType) => {
		dispatch({
			type: ActionType.AddRune,
			payload: {
				target: char.name,
				type
			},
		})
	}

	const onRemove = (type: RuneType) => {
		dispatch({
			type: ActionType.RemoveRune,
			payload: {
				target: char.name,
				type,
			},
		})
	}

	const onReset = () => {
		dispatch({
			type: ActionType.ResetCharacter,
			payload: {
				target: char.name,
			},
		})
	}

	return (
		<main className="page-content edit-page">
			<nav className="page-nav" aria-label="Page navigation">
				<Link className="text-link" to={`/draw/${slug}`}>← Back to draw</Link>
				<Link className="text-link" to="/">All characters</Link>
			</nav>
			<header className="page-intro edit-intro">
				<p className="eyebrow">Make it your own</p>
				<h1>{char.name}</h1>
				<p className="page-description">Adjust the runes in this character's bag.</p>
			</header>
			<section className="edit-panel" aria-labelledby="edit-heading">
				<div className="panel-heading">
					<div>
						<span className="section-kicker">Rune inventory</span>
						<h2 id="edit-heading">Rune bag</h2>
					</div>
					<button
						type="button"
						className="button button-quiet reset-button"
						onClick={onReset}
					>
						Reset to default
					</button>
				</div>
				<div className="edit-rune-grid">
					{char.runes.map((rune) => (
						<div key={rune.type} className="edit-rune-card">
							<button
								type="button"
								className="rune-adjust-button"
								aria-label={`Remove ${rune.type} rune`}
								onClick={() => onRemove(rune.type)}
							>
								<span aria-hidden="true">−</span>
							</button>
							<div className="edit-rune-count">
								<RuneCount rune={rune} size={48} />
								<span className="edit-rune-name">{rune.type}</span>
							</div>
							<button
								type="button"
								className="rune-adjust-button"
								aria-label={`Add ${rune.type} rune`}
								onClick={() => onAdd(rune.type)}
							>
								<span aria-hidden="true">+</span>
							</button>
						</div>
					))}
				</div>
				<p className="edit-hint">Changes are saved automatically on this device.</p>
			</section>
			<div className="edit-footer">
				<Link className="button button-primary" to={`/draw/${slug}`}>Return to your draw <span aria-hidden="true">→</span></Link>
			</div>
		</main>
	)
}

export default Edit
