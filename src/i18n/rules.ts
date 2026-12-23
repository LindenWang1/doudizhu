import type { Lang } from './index'

export interface RulesSection {
  title: string
  body: string
  /** Example plays, as ranks. */
  examples?: { label: string; ranks: number[] }[]
}

const EXAMPLES = {
  triple: [9, 9, 9, 4],
  straight: [3, 4, 5, 6, 7],
  pairs: [5, 5, 6, 6, 7, 7],
  airplane: [3, 3, 3, 4, 4, 4, 8, 11],
  four: [8, 8, 8, 8, 3, 5],
  bomb: [9, 9, 9, 9],
  rocket: [16, 17],
}

export const RULES: Record<Lang, RulesSection[]> = {
  en: [
    {
      title: 'What you’re trying to do',
      body: 'One player is the landlord and plays alone. The other two are farmers and play as a team. Whoever empties their hand first wins it for their side.',
    },
    {
      title: 'The cards',
      body: 'From low to high: 3 4 5 6 7 8 9 10 J Q K A 2, then the small joker and the big joker. Suits don’t matter. Everyone gets 17 cards and three stay face down as the kitty.',
    },
    {
      title: 'Choosing the landlord',
      body: 'Take turns to call landlord or decline. Once someone calls, the others can grab it, and the caller gets one chance to grab it back. Each grab doubles the stake. If you declined to call you can’t grab later. If nobody calls, the cards are dealt again. The landlord picks up the kitty and leads.',
    },
    {
      title: 'Taking turns',
      body: 'Lead any legal play. The others have to beat it with the same shape and the same number of cards, or pass. After two passes in a row, the last player to put cards down leads again. Passing doesn’t stop you from playing later.',
    },
    {
      title: 'What you can play',
      body: 'Singles, pairs and three of a kind all work, and so do the longer plays below. Straights need five or more cards, pairs in a row need three or more pairs, and an airplane is two or more triples in a row. None of these runs can include a 2 or a joker.',
      examples: [
        { label: 'Three with one', ranks: EXAMPLES.triple },
        { label: 'Straight', ranks: EXAMPLES.straight },
        { label: 'Pairs in a row', ranks: EXAMPLES.pairs },
        { label: 'Airplane with singles', ranks: EXAMPLES.airplane },
        { label: 'Four with two', ranks: EXAMPLES.four },
      ],
    },
    {
      title: 'Cards that ride along',
      body: 'A triple can carry one card or one pair. Four of a kind can carry two different cards or two different pairs. Only the main cards count when you compare. Riding cards can’t repeat the main rank, and both jokers can’t ride on the same play.',
    },
    {
      title: 'Bombs and the rocket',
      body: 'Four of a kind on its own is a bomb. It beats every other shape and any lower bomb. Both jokers together are the rocket, which beats everything. Four with two isn’t a bomb.',
      examples: [
        { label: 'Bomb', ranks: EXAMPLES.bomb },
        { label: 'Rocket', ranks: EXAMPLES.rocket },
      ],
    },
    {
      title: 'Scoring',
      body: 'The stake starts at 1 and doubles for each grab, bomb and rocket. It doubles again for a spring, when the farmers never get to play, and for a counter-spring, when the landlord only plays once and loses. Each farmer wins or loses the stake, and the landlord wins or loses twice that.',
    },
  ],
  zh: [
    { title: '怎么算赢', body: '一人当地主，单独对两个农民。农民是一队。谁先把牌出完，谁那边就赢。' },
    { title: '牌的大小', body: '从小到大：3 4 5 6 7 8 9 10 J Q K A 2 小王 大王，花色不分大小。每人发 17 张，留三张底牌扣在桌上。' },
    {
      title: '叫地主和抢地主',
      body: '轮流选择叫地主或不叫。有人叫了，其他人可以抢，叫的人还有一次机会抢回来。每抢一次倍数翻一倍。选了不叫的人后面不能再抢。没人叫就重新发牌。地主拿走底牌，并且先出。',
    },
    { title: '轮流出牌', body: '先出的人可以出任何牌型。后面的人要用同样牌型、同样张数、更大的牌来压，或者不出。连着两家不出，最后出牌的人重新领出。这次不出，后面还可以再出。' },
    {
      title: '可以出什么',
      body: '单张、对子、三张都可以，还有下面这些。顺子至少五张，连对至少三对，飞机是两个以上相连的三张。这几种都不能有 2 和王。',
      examples: [
        { label: '三带一', ranks: EXAMPLES.triple },
        { label: '顺子', ranks: EXAMPLES.straight },
        { label: '连对', ranks: EXAMPLES.pairs },
        { label: '飞机带单', ranks: EXAMPLES.airplane },
        { label: '四带二', ranks: EXAMPLES.four },
      ],
    },
    { title: '带牌', body: '三张可以带一张单牌或一个对子。四张可以带两张不同的单牌或两个不同的对子。比大小只看主牌。带的牌不能和主牌同点数，大小王不能一起被带。' },
    {
      title: '炸弹和火箭',
      body: '四张一样的牌单独出就是炸弹，能压其他牌型和更小的炸弹。大小王一起出是火箭，什么都能压。四带二不算炸弹。',
      examples: [
        { label: '炸弹', ranks: EXAMPLES.bomb },
        { label: '火箭', ranks: EXAMPLES.rocket },
      ],
    },
    { title: '算分', body: '倍数从 1 开始，每次抢地主、每个炸弹和火箭都翻一倍。农民一张没出叫春天，地主只出过第一手就输叫反春天，也各翻一倍。每个农民赢或输这个数，地主赢或输两倍。' },
  ],
}
