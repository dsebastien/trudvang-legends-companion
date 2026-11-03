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
		<>
			<div className="row text-white text-center">
				<h1 className="">{char.name}</h1>
			</div>
			<div className="row text-white text-center mb-4">
				<div className="col-3">
					<button
						disabled={drawDisabled}
						type="button"
						className="btn btn-primary"
						onClick={() => {
							setDrawType(DrawType.Draw)
							draw(3)
						}}
					>
						Draw
					</button>
				</div>
				<div className="col-3">
					<button
						disabled={testDisabled}
						type="button"
						className="btn btn-primary"
						onClick={() => {
							setDrawType(DrawType.Test)
							draw(7)
						}}
					>
						Test
					</button>
				</div>
				<div className="col-3">
					<button
						disabled={exhaustDisabled}
						type="button"
						className="btn btn-info"
						onClick={() => exhaust()}
					>
						Exhaust
					</button>
				</div>
				<div className="col-3">
					<button
						type="button"
						className="btn btn-secondary"
						onClick={() => reset()}
					>
						Reset
					</button>
				</div>
			</div>
			<div className="row text-white text-center m-2">
				<div className="col-12">
					<h2>Drawn Runes</h2>
				</div>
			</div>
			{drawType === DrawType.Test && <RuneList runes={bag.drawn} size={40} />}
			{drawType === DrawType.Draw && <RenderDraw runes={bag.drawn} />}
			<div className="row text-white text-center m-2 mt-4">
				<div className="col-12">
					<h2>In the Bag</h2>
				</div>
			</div>
			<div className="row text-white text-center m-2">
				<RuneList runes={bag.inBag} size={25} />
			</div>
			<div className="row text-center m-4">
				<Link
					className="text-white link-underline link-underline-opacity-0"
					to={`/edit/${slug}`}
				>
					Edit
				</Link>
			</div>
			<div className="row text-center m-4">
				<Link
					className="text-white link-underline link-underline-opacity-0"
					to="/"
				>
					Back
				</Link>
			</div>
		</>
	)
}

export default Draw
