import { Link, useParams } from "react-router"
import { useContext, useState } from "react"
import { CharacterRunes } from "../types"
import { RuneType } from "../enums"
import { AppContext } from "../store/app-context"
import { errorChar } from "../k"
import RenderDraw from "./render-draw"
import RuneList from "./rune-list"

const getRandomIndex = (max: number) => Math.floor(Math.random() * max)

enum DrawType {
	Draw,
	Test,
}

const Draw = () => {
	const { char: slug } = useParams()
	const [state] = useContext(AppContext)
	const char = state.characters.find((item) => item.slug === slug) || errorChar
	const startingBag: CharacterRunes = {
		drawn: [],
		inBag: []
	}
	char.runes.forEach((rune) => {
		for (let i = 0; i < rune.count; i++) {
			startingBag.inBag.push(rune.type)
		}
	})
	const [bag, setBag] = useState<CharacterRunes>(startingBag)
	const [drawType, setDrawType] = useState<DrawType | null>(null)

	const draw = (amountToDraw: number) => {
		const amount = Math.min(amountToDraw, bag.inBag.length, 7 - bag.drawn.length)
		if (amount === 0) return

		const newPool = [...bag.inBag]
		const newDrawn: RuneType[] = []
		for (let i = 0; i < amount; i++) {
			const randomIndex = getRandomIndex(newPool.length)
			newDrawn.push(newPool[randomIndex])
			newPool.splice(randomIndex, 1)
		}
		setBag({
			drawn: bag.drawn.concat(newDrawn),
			inBag: newPool,
		})
	}

	const reset = () => {
		setBag({ drawn: [], inBag: [...startingBag.inBag] })
	}

	const exhaust = () => {
		const newDrawn = JSON.parse(JSON.stringify(bag.drawn))
		const l1 = newDrawn.pop()
		const l2 = newDrawn.pop()
		const l3 = newDrawn.pop()
		setBag({
			drawn: [...newDrawn],
			inBag: [...bag.inBag, l1, l2, l3],
		})
	}

	const drawAmount = Math.min(3, 7 - bag.drawn.length)
	const drawDisabled = drawAmount === 0 || bag.inBag.length < drawAmount
	const testDisabled = bag.drawn.length > 0 || bag.inBag.length < 7
	const exhaustDisabled = bag.drawn.length < 3 || bag.drawn.length >= 7

	return (
		<main className="page-content draw-page">
			<nav className="page-nav" aria-label="Page navigation">
				<Link className="text-link" to="/">← All characters</Link>
				<Link className="text-link" to={`/edit/${slug}`}>Edit rune bag <span aria-hidden="true">↗</span></Link>
			</nav>
			<header className="draw-header">
				<div>
					<p className="eyebrow">Your adventure begins</p>
					<h1>{char.name}</h1>
					<p className="page-description">Draw from your rune bag and see where fate leads.</p>
				</div>
				<div className="draw-summary" aria-label="Rune bag status">
					<div><span>In bag</span><strong>{bag.inBag.length}</strong></div>
					<div><span>Drawn</span><strong>{bag.drawn.length}<small> / 7</small></strong></div>
				</div>
			</header>
			<section className="draw-controls" aria-label="Rune actions">
				<div className="action-copy">
					<span className="section-kicker">Take your turn</span>
					<strong>What will fate reveal?</strong>
				</div>
				<div className="action-buttons">
					<button
						disabled={drawDisabled}
						type="button"
						className="button button-primary"
						onClick={() => {
							setDrawType(DrawType.Draw)
							draw(3)
						}}
					>
						<span aria-hidden="true">✦</span> Draw 3
					</button>
					<button
						disabled={testDisabled}
						type="button"
						className="button button-secondary"
						onClick={() => {
							setDrawType(DrawType.Test)
							draw(7)
						}}
					>
						Test 7
					</button>
					<button
						disabled={exhaustDisabled}
						type="button"
						className="button button-quiet"
						onClick={exhaust}
					>
						<span aria-hidden="true">↶</span> Exhaust 3
					</button>
					<button
						type="button"
						className="button button-quiet"
						onClick={reset}
					>
						Reset
					</button>
				</div>
			</section>
			<div className="draw-board">
				<section className="rune-panel drawn-panel" aria-labelledby="drawn-heading" aria-label="Drawn runes">
					<div className="panel-heading">
						<div>
							<span className="section-kicker">Your turn</span>
							<h2 id="drawn-heading">Drawn runes</h2>
						</div>
						<span className="panel-count">{bag.drawn.length} / 7</span>
					</div>
					{drawType === DrawType.Test && bag.drawn.length > 0
						? <RuneList runes={bag.drawn} size={48} />
						: drawType === DrawType.Draw && bag.drawn.length > 0
							? <RenderDraw runes={bag.drawn} />
							: <div className="empty-runes">
								<span className="empty-runes-mark" aria-hidden="true">✧</span>
								<p>Your runes will appear here</p>
								<span>Choose Draw 3 or Test 7 to begin</span>
							</div>}
				</section>
				<section className="rune-panel bag-panel" aria-labelledby="bag-heading">
					<div className="panel-heading">
						<div>
							<span className="section-kicker">Ready when you are</span>
							<h2 id="bag-heading">In the bag</h2>
						</div>
						<span className="panel-count">{bag.inBag.length} runes</span>
					</div>
					{bag.inBag.length > 0
						? <RuneList runes={bag.inBag} size={34} />
						: <p className="bag-empty">The bag is empty. Reset to start again.</p>}
				</section>
			</div>
			<div className="draw-footer">
				<span>Every draw is a new beginning.</span>
				<Link className="text-link" to={`/edit/${slug}`}>Adjust this rune bag</Link>
			</div>
		</main>
	)
}

export default Draw
