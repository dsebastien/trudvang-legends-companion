import { RuneType } from "../enums"
import DisplayedRune from "./displayed-rune"

const RenderDraw = ({ runes }: { runes: RuneType[] }) => (
	<div className="drawn-rune-grid">
		{runes.map((dr, index) => {
			const cName = `drawn-rune-card ${index >= runes.length - 3 ? "is-recent" : "is-muted"}`
			return (
				<div key={`drawn_displayed_rune_${index}`} className={cName}>
					<DisplayedRune type={dr} size={50} />
				</div>
			)
		})}
	</div>
)

export default RenderDraw
