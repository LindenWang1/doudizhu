# Dou Di Zhu Rules in This Game

These are the call-and-grab rules (叫地主 / 抢地主) most people know from playing online in
mainland China. The engine in `src/engine/` follows this page, and so does the website.

## Players and Cards

Three people play. One becomes the landlord (地主) and plays alone against two farmers (农民).
The first player to run out of cards wins the hand for their side.

One 54-card deck, from low to high: 3 4 5 6 7 8 9 10 J Q K A 2, small joker, big joker. Suits
never matter. Everyone gets 17 cards and three stay face down as the kitty (底牌).

## Choosing the Landlord

1. A random seat starts. Each player in turn calls (叫地主) or declines (不叫).
2. After the first call, the players who have not declined may each grab (抢地主) once. If
   anyone grabs, the caller gets one chance to grab it back.
3. The last player to call or grab is the landlord.
4. Each grab doubles the stake.
5. If all three decline, the cards are dealt again.

The landlord shows the kitty to everyone, picks it up and leads with 20 cards.

## Playing

The leader plays any legal combination. Each player after that beats it with the same shape and
the same number of cards, or passes. Passing never stops you from playing later in the trick.
After two passes in a row, the last player to put cards down leads again.

| Shape | 中文 | What it is |
| --- | --- | --- |
| Single | 单张 | One card |
| Pair | 对子 | Two of a rank. Two jokers are the rocket. |
| Triple | 三张 | Three of a rank |
| Triple with one | 三带一 | A triple and any one other card |
| Triple with a pair | 三带二 | A triple and a pair |
| Straight | 顺子 | Five or more ranks in a row |
| Pairs in a row | 连对 | Three or more pairs in a row |
| Airplane | 飞机 | Two or more triples in a row |
| Airplane with wings | 飞机带翅膀 | An airplane with one single, or one pair, for each triple |
| Four with two | 四带二 | Four of a rank with two different singles or two different pairs |
| Bomb | 炸弹 | Four of a rank on their own |
| Rocket | 火箭 | Both jokers |

Straights, pairs in a row and airplanes run from 3 up to the ace. A 2 or a joker can never be
part of the run.

Only the main cards are compared: the triple, the four, or the top of the run. A bomb beats
every other shape and any lower bomb. The rocket beats everything. Four with two is not a bomb.

### Cards That Ride Along

House rules differ here, so this is what the game does:

- A riding card never has the same rank as the main cards. 8888 with 55 as two singles is not
  a legal play, and neither is 88885555.
- The two jokers never ride on the same play.
- An airplane's loose singles may happen to match each other, so 333444 with 77 is legal.

## Scoring

The stake starts at 1. It doubles for each grab, each bomb, each rocket and for a spring.

- Spring (春天): the landlord wins and neither farmer played a card.
- Counter-spring (反春天): the farmers win and the landlord only played once.

Each farmer wins or loses the stake. The landlord wins or loses twice the stake.

## Optional Rules

Both are off to begin with and can be turned on in Settings.

- Doubling (加倍): once the landlord is known, each player may double the stake.
- Open hand (明牌): the landlord plays with their cards face up.

## Sources

[Pagat](https://www.pagat.com/climbing/doudizhu.html) for the shapes and riding cards, and
[QQ Game](https://game.qq.com/help/rule105.html) for call and grab.
