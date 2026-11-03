import { runeOrder } from "../k";
import { RenderRuneProps } from "../types";
import DisplayedRune from "./displayed-rune";
import { groupRunes } from "./utils";

const RuneList = ({ runes, size }: RenderRuneProps) => {
	const groupedRunes = groupRunes(runes);
	return (
		<div className="rune-list">
			{runeOrder.map((runeType) => {
				const runeCount = groupedRunes[runeType]
				if (runeCount === 0) return ''
				return (
					<div key={runeType} className="rune-group" aria-label={`${runeType} runes`}>
						{[...Array(runeCount)].map((_, index) => (
							<DisplayedRune key={`${runeType}-${index}`} type={runeType} size={size} />
						))}
					</div>
				);
			})}
		</div>
	);
};

export default RuneList;
