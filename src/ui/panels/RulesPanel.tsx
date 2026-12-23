import { GraduationCapIcon } from '@phosphor-icons/react'
import type { Card } from '../../engine'
import { useCopy, type Lang } from '../../i18n'
import { RULES } from '../../i18n/rules'
import { CardRow } from '../cards/PlayingCard'
import { Button } from '../kit/Button'
import { Sheet } from '../kit/Sheet'

const SUITS: Card['suit'][] = ['S', 'H', 'C', 'D']

const exampleCards = (ranks: number[]): Card[] =>
  ranks.map((rank, index) => ({ id: index, rank, suit: rank >= 16 ? 'J' : SUITS[index % 4] }))

interface RulesPanelProps {
  lang: Lang
  /** Missing in an online room, where a practice hand would take you away from your friends. */
  onGuided?: () => void
  onClose: () => void
}

export function RulesPanel({ lang, onGuided, onClose }: RulesPanelProps) {
  const { actions, home, card } = useCopy()
  return (
    <Sheet title={actions.rules} onClose={onClose}>
      {onGuided && (
        <Button className="mt-1" onClick={onGuided}>
          <GraduationCapIcon className="text-lead" aria-hidden="true" />
          {home.guided}
        </Button>
      )}
      {RULES[lang].map((section) => (
        <section key={section.title} className="mt-8 first:mt-2">
          <h3 className="text-lead font-bold">{section.title}</h3>
          <p className="mt-2 text-body text-text-muted">{section.body}</p>
          {section.examples?.map(({ label, ranks }) => {
            const cards = exampleCards(ranks)
            return (
              <figure key={label} className="mt-4">
                <span role="img" aria-label={cards.map(card).join(', ')}>
                  <CardRow cards={cards} />
                </span>
                <figcaption className="mt-1.5 text-small">{label}</figcaption>
              </figure>
            )
          })}
        </section>
      ))}
    </Sheet>
  )
}
