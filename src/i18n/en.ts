import type { Card, Combo, ComboKind, Difficulty, SelectionProblem, SeatAction } from '../engine'
import { rankLabel } from '../engine/deck'

const SUITS: Record<Card['suit'], string> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs', J: 'joker' }

const COMBOS: Record<ComboKind, string> = {
  single: 'a single',
  pair: 'a pair',
  triple: 'three of a kind',
  triple_single: 'three with one',
  triple_pair: 'three with a pair',
  straight: 'a straight',
  pair_chain: 'pairs in a row',
  airplane: 'an airplane',
  airplane_singles: 'an airplane with singles',
  airplane_pairs: 'an airplane with pairs',
  four_two_singles: 'four with two',
  four_two_pairs: 'four with two pairs',
  bomb: 'a bomb',
  rocket: 'the rocket',
}

const ACTIONS: Record<Exclude<SeatAction['type'], 'play'>, string> = {
  call: 'Call',
  pass_call: 'No call',
  grab: 'Grab',
  pass_grab: 'No grab',
  double: 'Double',
  pass_double: 'No double',
  pass: 'Pass',
}

const PROBLEMS: Record<SelectionProblem, string> = {
  empty: 'Pick some cards first.',
  not_a_shape: 'Those cards don’t make a legal play together.',
  wrong_shape: 'You need the same shape and number of cards, or a bomb.',
  too_low: 'That’s the right shape, but it’s too low.',
}

const cardName = (card: Card) => {
  if (card.rank === 17) return 'big joker'
  if (card.rank === 16) return 'small joker'
  return `${rankLabel(card.rank)} of ${SUITS[card.suit]}`
}

const signed = (points: number) => (points > 0 ? `+${points}` : String(points).replace('-', '−'))

export const en = {
  htmlLang: 'en',
  otherLanguage: '中文',
  title: 'Dou Di Zhu',
  names: ['You', 'Ox', 'Hare'] as [string, string, string],
  signed,

  home: {
    pitch: 'One landlord, two farmers and a race to empty your hand.',
    deal: 'Deal me in',
    resume: 'Back to your hand',
    newHand: 'Deal a new hand',
    daily: 'Today’s deal',
    dailyWaiting: 'Everyone gets the same cards. See how you do.',
    dailyDone: (points: string) => `You scored ${points} today. Play it again for fun.`,
    level: 'How tough should they be?',
    website: 'Learn to play',
  },
  levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' } satisfies Record<Difficulty, string>,
  levelNotes: {
    easy: 'They play whatever fits and forget who’s on their side.',
    normal: 'They look after their hand and help their partner.',
    hard: 'They picture the hidden cards and try each play out first.',
  } satisfies Record<Difficulty, string>,

  table: {
    home: 'Leave the table',
    kitty: 'Kitty',
    kittyHidden: 'Kitty, face down until someone is landlord',
    stake: 'Stake',
    stakeTimes: (stake: number) => `×${stake}`,
    landlord: 'Landlord',
    farmer: 'Farmer',
    cardsLeft: (count: number) => (count === 1 ? '1 card' : `${count} cards`),
    points: 'pts',
    thinking: (name: string) => `${name} is thinking`,
    unseen: 'Cards you haven’t seen yet',
    unseenRank: (rank: string, count: number) => `${rank}: ${count}`,
    hand: 'Your hand',
    openHand: (name: string) => `${name}’s open hand`,
    daily: 'Today’s deal',
  },
  actions: {
    call: 'Call landlord',
    pass_call: 'Not this time',
    grab: 'Grab it',
    pass_grab: 'Let it go',
    double: 'Double',
    pass_double: 'Keep it',
    play: 'Play',
    pass: 'Pass',
    hint: 'Hint',
    clear: 'Put back',
    sort: 'Sort by suit',
    sortRank: 'Sort by rank',
    group: 'Group',
    ungroup: 'Ungroup',
    groupLeft: 'Move group left',
    groupRight: 'Move group right',
    takeBack: 'Take back',
    react: 'React',
    rules: 'Rules',
    settings: 'Settings',
    history: 'Your record',
    close: 'Close',
  },
  prompts: {
    call: 'Want to be the landlord?',
    grab: (name: string) => `${name} called. Grab it and the stake doubles.`,
    grabBack: (name: string) => `${name} grabbed it from you. Take it back?`,
    double: 'Double the stake?',
    lead: 'Your lead. Play anything you like.',
    follow: (name: string, combo: string) => `Beat ${name}’s ${combo}, or pass.`,
    noAnswer: 'Nothing in your hand beats that.',
    passLooksBetter: 'You can beat it, but passing looks better.',
    kittyYours: 'You’re the landlord, so the kitty is yours. You lead.',
  },
  problems: PROBLEMS,
  tips: {
    call: 'The landlord takes three extra cards and plays alone against the other two. Call when you hold twos, jokers or a bomb.',
    grab: 'Grabbing makes you the landlord instead. Every grab doubles the points at stake.',
    lead: 'Tap cards to pick them up, or drag across a few. Get rid of long, low groups early.',
    follow: 'Match the shape and the number of cards with something higher. Bombs beat any shape.',
    partner: 'That was your partner. You win together, so it’s often best to pass.',
    dismiss: 'Got it',
  },
  acted: ACTIONS,
  said: (name: string, action: SeatAction) =>
    action.type === 'play'
      ? `${name}: ${COMBOS[action.combo.kind]}, ${action.combo.cards.map(cardName).join(', ')}`
      : `${name}: ${ACTIONS[action.type]}`,
  card: cardName,
  combo: (combo: Combo) => COMBOS[combo.kind],
  comboNoArticle: (combo: Combo) => COMBOS[combo.kind].replace(/^(an?|the) /, ''),
  moments: { bomb: 'Bomb', rocket: 'Rocket' },

  result: {
    won: 'You won',
    lost: 'You lost',
    landlordWon: 'The landlord got away with it.',
    farmersWon: 'The farmers beat the landlord.',
    base: 'Base',
    grabs: (count: number) => (count === 1 ? '1 grab' : `${count} grabs`),
    doubles: (count: number) => (count === 1 ? '1 double' : `${count} doubles`),
    bombs: (count: number) => (count === 1 ? '1 bomb' : `${count} bombs`),
    spring: 'Spring: the farmers never played',
    anti: 'Counter-spring: the landlord only led once',
    total: 'Stake',
    left: 'Left in hand',
    again: 'Next hand',
    same: 'Play these cards again',
    share: 'Copy your result',
    shared: 'Copied',
  },

  settings: {
    title: 'Settings',
    game: 'The game',
    look: 'Look and sound',
    help: 'Playing',
    language: 'Language',
    level: 'Computer players',
    nextDeal: 'Changes here start with the next hand.',
    pace: 'Their speed',
    paces: { slow: 'Relaxed', normal: 'Steady', fast: 'Quick' },
    allowDouble: 'Offer to double after bidding',
    openHand: 'Landlord plays with an open hand',
    takeBacks: 'Let me take back a turn',
    cloth: 'Tablecloth',
    cloths: { indigo: 'Indigo', tea: 'Tea green', madder: 'Madder red' },
    sound: 'Sounds',
    voice: 'Say the plays out loud',
    reducedMotion: 'Less movement',
    highContrast: 'Stronger contrast',
    showCounter: 'Show unseen cards',
    dragSelect: 'Drag to pick several cards',
    tips: 'Show tips as I play',
    shortcuts: 'Keyboard shortcuts',
    shortcutList: [
      ['H', 'Hint'],
      ['Enter', 'Play, call or grab'],
      ['N', 'Pass'],
      ['Esc', 'Put cards back'],
      ['S', 'Change the sorting'],
      ['G', 'Group picked cards'],
      ['U', 'Take back a turn'],
      ['1 to 5', 'React'],
    ] as [string, string][],
    names: 'Names at the table',
    nameFor: (name: string) => `Name for ${name}`,
    seed: 'Deal number',
    seedHelp: 'Share this number and someone else can play the same cards.',
    seedOpen: 'Deal it',
    seedCopy: 'Copy',
    seedInvalid: 'A deal number is a whole number between 0 and 4294967295.',
    resetScores: 'Set scores back to zero',
  },
  history: {
    title: 'Your record',
    empty: 'Finish a hand and it’ll show up here.',
    won: (wins: number, games: number) => `${wins} of ${games} won`,
    asLandlord: (wins: number, games: number) => `${wins} of ${games} as landlord`,
    streak: (now: number, best: number) => `${now} in a row now, ${best} at best`,
    clear: 'Clear your record',
    clearSure: 'This can’t be undone. Clear it?',
    clearYes: 'Yes, clear it',
    clearNo: 'Keep it',
    daily: 'Daily',
  },
  emotes: { nice: 'Nice one', haha: 'Haha', oof: 'Oof', grr: 'Grr', bravo: 'Bravo' },
  share: (date: string, role: string, points: string) =>
    `Dou Di Zhu, deal of ${date}: played as ${role.toLowerCase()}, ${points} points`,
}

export type Copy = typeof en
