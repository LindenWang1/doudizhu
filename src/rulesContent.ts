import type { Lang } from './i18n'

/** In-app rules mirrored from docs/dou-di-zhu-rules.md (classic 叫抢). */
export interface RulesSection {
  id: string
  title: { en: string; zh: string }
  body: { en: string; zh: string }
  examples?: { en: string; zh: string }[]
}

export const RULES_SECTIONS: RulesSection[] = [
  {
    id: 'goal',
    title: { en: 'Players & goal', zh: '人数与目标' },
    body: {
      en: 'Three players. After bidding, one landlord plays alone against two farmers. First empty hand wins for that side.',
      zh: '三人。叫抢结束后一名地主对两名农民。先出完手牌的一方获胜。',
    },
  },
  {
    id: 'deck',
    title: { en: 'Deck & ranks', zh: '牌组与大小' },
    body: {
      en: '54 cards. Rank low→high: 3 4 5 6 7 8 9 10 J Q K A 2 小王 大王. Suits never matter.',
      zh: '一副54张。大小：3→2→小王→大王。花色不影响比较。',
    },
  },
  {
    id: 'deal',
    title: { en: 'Deal', zh: '发牌' },
    body: {
      en: '17 cards each; 3 kitty cards stay face-down until the landlord is set, then the landlord takes them (20) and leads.',
      zh: '每人17张；3张底牌在确定地主后公开并由地主收入（共20张），地主先出。',
    },
  },
  {
    id: 'bid',
    title: { en: 'Bidding (叫抢)', zh: '叫抢地主' },
    body: {
      en: 'Call 叫地主 / pass 不叫. After a call, others may 抢地主 (each grab ×2). Passers cannot grab later. All pass → redeal. Not 1–3 point bidding.',
      zh: '可叫地主或不叫；叫后他人可抢地主（每次×2）。不叫者不能再抢。全不叫则重新发牌。非叫分玩法。',
    },
    examples: [
      {
        en: 'A calls → B grabs → A grabs back → A is landlord, multiplier ×4 from two grabs.',
        zh: 'A叫→B抢→A再抢 → A为地主，因两次抢地主倍数×4。',
      },
    ],
  },
  {
    id: 'play',
    title: { en: 'Play flow', zh: '出牌流程' },
    body: {
      en: 'Lead any legal combo. Followers must play a strictly higher same-type same-length combo, or pass. Two consecutive passes → last player leads again. Bombs/rocket can beat non-bombs.',
      zh: '领出任意合法牌型；跟牌须同型同长度且更大，或不出。连续两家不出则上次出牌者再领出。炸弹/火箭可压非炸弹。',
    },
  },
  {
    id: 'combos',
    title: { en: 'Combinations', zh: '牌型' },
    body: {
      en: 'Singles, pairs, triples, triple+1, triple+pair, straight (≥5, 3–A), pair-chain (≥3), airplane (≥2 triples), airplane with wings, four-with-two (not a bomb), bomb, rocket.',
      zh: '单、对、三张、三带一、三带二、顺子(≥5，3–A)、连对(≥3)、飞机、飞机带翅膀、四带二（非炸弹）、炸弹、火箭。',
    },
    examples: [
      {
        en: 'Straight: 3-4-5-6-7. Cannot include 2 or jokers.',
        zh: '顺子例：34567。不能含2或王。',
      },
      {
        en: 'Airplane + singles: 333444 + 5 + 7.',
        zh: '飞机带单例：333444 + 5 + 7。',
      },
      {
        en: 'Bomb: 9999. Rocket: 小王+大王 (beats all).',
        zh: '炸弹：9999。火箭：小王+大王（最大）。',
      },
      {
        en: 'Four-with-two: 8888 + 3 + 5 — not a bomb; beaten by any bomb.',
        zh: '四带二：8888+3+5 — 不是炸弹，可被炸弹压过。',
      },
    ],
  },
  {
    id: 'compare',
    title: { en: 'Comparison', zh: '比较规则' },
    body: {
      en: 'Same type & length: compare main part only (kickers ignored). Bomb > non-bomb. Higher bomb > lower. Rocket > all. Length must match for straights/chains.',
      zh: '同型同长度比主体（带牌不计）。炸弹大于非炸弹；大炸压小炸；火箭最大。顺子/连对长度须一致。',
    },
  },
  {
    id: 'spring',
    title: { en: 'Spring & scoring', zh: '春天与计分' },
    body: {
      en: 'Spring: landlord wins, farmers played nothing → ×2. Anti-spring: farmers win, landlord only led once → ×2. Also ×2 per bomb/rocket played and per grab. Stake = base × multiplier; landlord ±2×stake vs each farmer.',
      zh: '春天：地主胜且农民未出过牌→×2。反春天：农民胜且地主只出过第一手→×2。每出炸弹/火箭×2，每次抢地主×2。底分×倍数结算。',
    },
  },
]

export function rulesTitle(lang: Lang): string {
  return lang === 'zh' ? '规则说明' : 'Rules'
}
