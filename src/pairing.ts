import type { MatchResult, Tournament, Color, Round } from "./types"

interface PlayerInfo {
  TPN: number,
  score: number,
  colorDiff: number,
  colors: Color[],
  hadBye: boolean
}

interface ColorPref {
  color: Color,
  strength: "absolute" | "strong" | "mild" | "none"
}

function getScoreDelta(result: MatchResult, isWhite: boolean): number {
  if (result === "1-0" || result === "+--") return isWhite ? 1 : 0
  if (result === "0-1" || result === "--+") return isWhite ? 0 : 1
  if (result === "2-0") return isWhite ? 2 : 0
  if (result === "0-2") return isWhite ? 0 : 2
  if (result === "1/2-1/2") return 0.5
  if (result === "BYE") return isWhite ? 1 : 0
  return 0
}

function isPlayedGame(result: MatchResult): boolean {
  return  result === "1-0" ||
          result === "0-1" ||
          result === "1/2-1/2" ||
          result === "2-0" ||
          result === "0-2"
}

function getColorPref(p: PlayerInfo): ColorPref {
  const n = p.colors.length
  const lastTwoSame = n >= 2 && p.colors[n - 1] === p.colors[n - 2]

  if (p.colorDiff >= 2 || (lastTwoSame && p.colors[n - 1] === "White")) {
    return { color: "Black", strength: "absolute" }
  }
  if (p.colorDiff <= -2 || (lastTwoSame && p.colors[n - 1] === "Black")) {
    return { color: "White", strength: "absolute" }
  }
  if (p.colorDiff === 1) return { color: "Black", strength: "strong" }
  if (p.colorDiff === -1) return { color: "White", strength: "strong" }
  if (n > 0) {
    return { color: p.colors[n - 1] === "White" ? "Black" : "White", strength: "mild" }
  }
  return { color: null, strength: "none" }
}

function canPlay(a: PlayerInfo, b: PlayerInfo, crossTable: MatchResult[][]): boolean {
  if (crossTable[a.TPN][b.TPN] != null) return false

  const prefA = getColorPref(a)
  const prefB = getColorPref(b)

  return !(prefA.strength === "absolute" 
      && prefB.strength === "absolute" 
      && prefA.color === prefB.color)
}

function assignColors(a: PlayerInfo, b: PlayerInfo, boardIndex: number, topSeedColor: Color): [PlayerInfo, PlayerInfo] {
  const prefA = getColorPref(a)
  const prefB = getColorPref(b)
  const rankA = prefA.strength === "absolute" ? 3 :
                prefA.strength === "strong" ? 2 :
                prefA.strength === "mild" ? 1 : 0
  const rankB = prefB.strength === "absolute" ? 3 :
                prefB.strength === "strong" ? 2 :
                prefB.strength === "mild" ? 1 : 0

  if (prefA.color !== prefB.color) {
    if (prefA.color === "White" || prefB.color === "Black") return [a, b]
    if (prefA.color === "Black" || prefB.color === "White") return [b, a]
  }

  if (rankA >= rankB) {
    if (prefA.color === "White") return [a, b]
    if (prefA.color === "Black") return [b, a]
  } else {
    if (prefB.color === "White") return [b, a]
    if (prefB.color === "Black") return [a, b]
  }

  return ((boardIndex % 2 === 0) === (topSeedColor === "White")) ? [a, b] : [b, a]
}

function pairPenalty(white: PlayerInfo, black: PlayerInfo): number {
  let penalty = 0
  const prefW = getColorPref(white)
  const prefB = getColorPref(black)

  if (prefW.color === "Black") penalty += prefW.strength === "strong" ? 1001 : 1000
  if (prefB.color === "White") penalty += prefB.strength === "strong" ? 1001 : 1000

  return penalty
}

function pairAllBrackets(brackets: PlayerInfo[][], crossTable: MatchResult[][], topSeedColor: Color): [PlayerInfo, PlayerInfo][] | null {
  let bestPairs: [PlayerInfo, PlayerInfo][] | null = null
  let bestPenalty = 1000000000
  let steps = 50000

  function dfs(bracketIdx: number, remaining: PlayerInfo[], pairs: [PlayerInfo, PlayerInfo][], penalty: number): void {
    if (steps <= 0 || penalty >= bestPenalty) return
    steps--

    if (remaining.length <= 1) {
      if (bracketIdx === brackets.length - 1) {
        if (remaining.length === 0) {
          bestPenalty = penalty
          bestPairs = []
          for (const x of pairs) {
            bestPairs.push(x)
          }
        }
        return
      }

      const nextRemaining: PlayerInfo[] = []
      if (remaining.length === 1) nextRemaining.push(remaining[0])
      for (const p of brackets[bracketIdx + 1]) {
        nextRemaining.push(p)
      }

      dfs(bracketIdx + 1, nextRemaining, pairs, penalty)
      return
    }

    const player = remaining[0]
    const isDownfloater = remaining.length > 1 && player.score > remaining[1].score
    const mid = isDownfloater ? 1 : Math.floor(remaining.length / 2)

    const candidates: number[] = []
    for (let i = mid; i < remaining.length; i++) candidates.push(i)
    for (let i = mid - 1; i > 0; i--) candidates.push(i)

    for (const idx of candidates) {
      const opponent = remaining[idx]
      if (!canPlay(player, opponent, crossTable)) continue

      const [white, black] = assignColors(player, opponent, pairs.length, topSeedColor)
      const nextPenalty = penalty + pairPenalty(white, black)

      const nextRemaining: PlayerInfo[] = []
      for (let i = 1; i < remaining.length; i++) {
        if (i !== idx) nextRemaining.push(remaining[i])
      }

      pairs.push([white, black])
      dfs(bracketIdx, nextRemaining, pairs, nextPenalty)
      pairs.pop()

      if (bestPenalty === 0) break
    }
  }

  if (brackets.length === 0) return []
  const _temp: PlayerInfo[] = []
  for (const x of brackets[0]) {
    _temp.push(x)
  }
  dfs(0, _temp, [], 0)
  return bestPairs
}

export function pairNextRound(tournament: Tournament): Round {
  const N: number = tournament.players.length
  const info: PlayerInfo[] = []
  const crossTable: MatchResult[][] = []

  for (let i = 0; i < N+1; i++) {
    info.push({
      TPN: i,
      score: 0,
      colorDiff: 0,
      colors: [],
      hadBye: false
    })
    crossTable.push([])
    for (let j = 0; j < N+1; j++) {
      crossTable[i].push(null)
    }
  }

  for (const round of tournament.rounds) {
    for (const pair of round.pairings) {
      const white = info[pair.white]

      if (pair.black === null) {
        if (white && pair.result === "BYE") {
          white.hadBye = true
          white.score += getScoreDelta(pair.result, true)
        }
        continue
      }

      const black = info[pair.black]

      crossTable[pair.white][pair.black] = pair.result
      crossTable[pair.black][pair.white] = pair.result

      white.score += getScoreDelta(pair.result, true)
      black.score += getScoreDelta(pair.result, false)

      if (isPlayedGame(pair.result)) {
        white.colorDiff += 1
        white.colors.push("White")
        black.colorDiff -= 1
        black.colors.push("Black")
      }
    }
  }

  const ordered: PlayerInfo[] = []
  const unpaired: PlayerInfo[] = []

  for (const p of tournament.players) {
    if (p.isActive) ordered.push(info[p.TPN])
    else unpaired.push(info[p.TPN])
  }
  ordered.sort((a: PlayerInfo, b: PlayerInfo) => (b.score !== a.score) ? (b.score - a.score) : (a.TPN - b.TPN))
  unpaired.sort((a: PlayerInfo, b: PlayerInfo) => (b.score !== a.score) ? (b.score - a.score) : (a.TPN - b.TPN))

  let byePlayer: PlayerInfo | null = null
  if (ordered.length % 2 === 1) {
    let byeIndex = -1
    for (let i = ordered.length - 1; i >= 0; i--) {
      if (!ordered[i].hadBye) {
        byeIndex = i
        break
      }
    }
    if (byeIndex === -1) {
      byeIndex = ordered.length - 1
      console.error("Everyone had bye?!")
    }
    byePlayer = ordered[byeIndex]
    for (let i = byeIndex; i < ordered.length - 1; i++) {
      ordered[i] = ordered[i + 1]
    }
    ordered.pop()
  }

  const brackets: PlayerInfo[][] = []
  for (const p of ordered) {
    if (brackets.length>0 && brackets[brackets.length-1][0].score === p.score) {
      brackets[brackets.length-1].push(p)
    } else {
      brackets.push([p])
    }
  }

  let pairs = pairAllBrackets(brackets, crossTable, tournament.topSeedColor)

  while (pairs === null && brackets.length > 1) {
    const last = brackets.pop()
    if (!last) break
    const prev = brackets[brackets.length - 1]
    for (const p of last) prev.push(p)
    pairs = pairAllBrackets(brackets, crossTable, tournament.topSeedColor)
  }

  if (pairs === null) {
    throw new Error("valid pairing does not exist")
  }

  const round: Round = { pairings: [] }
  const pairings = round.pairings
  let board = 1

  for (const [white, black] of pairs) {
    pairings.push({
      board: board,
      white: white.TPN,
      black: black.TPN,
      result: null
    })
    board++
  }

  if (byePlayer !== null) {
    pairings.push({
      board: board,
      white: byePlayer.TPN,
      black: null,
      result: "BYE"
    })
    board++
  }

  for (const p of unpaired) {
    pairings.push({
      board: board,
      white: p.TPN,
      black: null,
      result: null
    })
    board++
  }

  return round
}

export function pairRoundRobin(tournament: Tournament, doubleRoundRobin: boolean = false): Round[] {
  const players: number[] = []
  for (const x of tournament.players) {
    if (x.isActive) players.push(x.TPN)
  }
  const isOdd = players.length % 2 === 1
  if (isOdd) {
    players.push(-1)
  }
  const M = players.length
  const rounds: Round[] = []

  for (let r = 0; r < M-1; r++) {
    const round: Round = { pairings: [] }
    let boardId = 1
    for (let k = 1; k < M / 2; k++) {
      const left = players[k]
      const right = players[M-1-k]
      if (k % 2 === 1) {
        round.pairings.push({
          board: boardId,
          white: left,
          black: right,
          result: null
        })
      } else {
        round.pairings.push({
          board: boardId,
          white: right,
          black: left,
          result: null
        })
      }
      boardId++
    }

    if (isOdd) {
      round.pairings.push({
        board: boardId,
        white: players[0],
        black: null,
        result: "BYE"
      })
    } else {
      if (r % 2 === 0) {
        round.pairings.push({
          board: boardId,
          white: players[0],
          black: players[M-1],
          result: null
        })
      } else {
        round.pairings.push({
          board: boardId,
          white: players[M-1],
          black: players[0],
          result: null
        })
      }
    }
    rounds.push(round)

    const first = players[0]
    for (let i = 0; i < M - 2; i++) {
      players[i] = players[i + 1]
    }
    players[M-2] = first
  }

  if (doubleRoundRobin) {
    for (let r = 0; r < M-1; r++) {
      const mirrored: Round = { pairings: [] }
      for (const x of rounds[r].pairings) {
        if (x.black === null) {
          mirrored.pairings.push({
            board: x.board,
            white: x.white,
            black: null,
            result: "BYE"
          })
        } else {
          mirrored.pairings.push({
            board: x.board,
            white: x.black,
            black: x.white,
            result: null
          })
        }
      }
      rounds.push(mirrored)
    }
  }

  return rounds
}