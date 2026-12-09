import type { Tournament, TieBreaker, CrossTableRow } from "./types"

function comparePlayers(a: TieBreaker, b: TieBreaker): number {
  if (a.PTS !== b.PTS) return b.PTS - a.PTS
  if (a.DE !== b.DE) return b.DE - a.DE
  if (a.BH_C1 !== b.BH_C1) return b.BH_C1 - a.BH_C1
  if (a.SB !== b.SB) return b.SB - a.SB
  if (a.AOB !== b.AOB) return b.AOB - a.AOB
  if (a.WIN !== b.WIN) return b.WIN - a.WIN
  return b.LOT - a.LOT
}

function getDelta(res: string | null): number {
  if (res === "BYE" || res === "1" || res === "+") return 1
  if (res === "1/2") return 0.5
  if (res === "2") return 2
  return 0
}
function isPlayed(res: string | null): boolean {
  return !(res === null
      || res === "BYE"
      || res === "+"
      || res === "-")
}

function calculatePTS(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {
  for (const x of tiebreaks) {
    for (const res of crossTable[x.TPN - 1].results) {
      x.PTS += getDelta(res)
    }
  }
}
function recurseWithinGroup(g: number[], k: number, tiebreaks: TieBreaker[], crossTable: CrossTableRow[]) {
  if (g.length === 0) return
  if (g.length === 1) {
    tiebreaks[g[0]].DE = k
    return
  }
  const groupTPNs: number[] = []
  for (const x of g) {
    groupTPNs.push(tiebreaks[x].TPN)
  }
  const s: number[] = []
  const u: number[] = []
  let loser_candidate = 0
  let winner_candidate = 0
  for (let id = 0; id < g.length; id++) {
    s.push(0)
    u.push(g.length - 1)
    const row = crossTable[tiebreaks[g[id]].TPN - 1]
    for (let i = 0; i < row.opponents.length; i++) {
      if (row.results[i] !== null && groupTPNs.includes(row.opponents[i])) {
        s[id] += getDelta(row.results[i])
        u[id]--
      }
    }
    if (s[id] > s[winner_candidate]) winner_candidate = id
    if (s[id]+u[id] < s[loser_candidate]+u[loser_candidate]) loser_candidate = id
  }
  for (let id = 0; id <= g.length; id++) {
    if (id === g.length) {
      tiebreaks[g[loser_candidate]].DE = k
      g[loser_candidate] = g[g.length-1]
      g.pop()
      recurseWithinGroup(g, k+1, tiebreaks, crossTable)
      return
    }
    if (id === loser_candidate) continue
    if (s[id] <= s[loser_candidate]+u[loser_candidate]) break
  }
  for (let id = 0; id <= g.length; id++) {
    if (id === g.length) {
      const winner = g[winner_candidate]
      g[winner_candidate] = g[g.length-1]
      g.pop()
      const g2: number[] = []
      for (const x of g) if (x !== winner) g2.push(x)
      recurseWithinGroup(g, k, tiebreaks, crossTable)
      let mx = 0
      for (const x of g2) {
        if (tiebreaks[x].DE > mx) mx = tiebreaks[x].DE
      }
      tiebreaks[winner].DE = mx+1
      return
    }
    if (id === winner_candidate) continue
    if (s[id] + u[id] >= s[winner_candidate]) break
  }
  for (const x of g) {
    tiebreaks[x].DE = k
  }
}
function calculateDE(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {//WARNING: berserk icin u[id]*=2 olcak? tartismak lazim 
  const g: number[] = []
  for (let i = 0; i < tiebreaks.length; i++) {
    if (i > 0 && tiebreaks[i-1].PTS !== tiebreaks[i].PTS) {
      recurseWithinGroup(g, 0, tiebreaks, crossTable)
      g.length = 0
    }
    g.push(i)
  }
  recurseWithinGroup(g, 0, tiebreaks, crossTable)
}
function calculateBH(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {
  if (tiebreaks.length === 0) return
  const scores: number[] = []
  for (let i = 0; i < tiebreaks.length+1; i++) {
    scores.push(0)
  }
  for (const x of tiebreaks) {
    scores[x.TPN] = x.PTS
  }
  const medianScore: number = tiebreaks[Math.floor(tiebreaks.length/2)].PTS
  for (const x of tiebreaks) {
    let mn = 10000
    const row = crossTable[x.TPN - 1]
    for (let i = 0; i < row.opponents.length; i++) {
      if (row.results[i] === null) continue
      const opp = row.opponents[i]
      if (opp !== -1) {
        x.BH += scores[opp]
        if (scores[opp] < mn) mn = scores[opp]
      } else {
        if (medianScore < x.PTS) x.BH += medianScore
        else x.BH += x.PTS
        if (medianScore < mn) mn = medianScore
        if (x.PTS < mn) mn = x.PTS
      }
    }
    x.BH_C1 = x.BH
    if (mn !== 10000) x.BH_C1 -= mn
  }
}
function calculateSB(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {
  const scores: number[] = []
  for (let i = 0; i < tiebreaks.length+1; i++) {
    scores.push(0)
  }
  for (const x of tiebreaks) {
    scores[x.TPN] = x.PTS
  }
  for (const x of tiebreaks) {
    const row = crossTable[x.TPN - 1]
    for (let i = 0; i < row.opponents.length; i++) {
      const opp = row.opponents[i]
      if (opp !== -1) {
        x.SB += scores[opp] * getDelta(row.results[i])
      }
    }
  }
}
function calculateAOB(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {
  const BHz: number[] = []
  for (let i = 0; i < tiebreaks.length+1; i++) {
    BHz.push(0)
  }
  for (const x of tiebreaks) {
    BHz[x.TPN] = x.BH
  }
  for (const x of tiebreaks) {
    let played = 0
    const row = crossTable[x.TPN - 1]
    for (let i = 0; i < row.opponents.length; i++) {
      const opp = row.opponents[i]
      if (isPlayed(row.results[i]) && opp !== -1) {
        played++
        x.AOB += BHz[opp]
      }
    }
    if (played > 0) x.AOB = Math.round(x.AOB/played*10)/10
  }
}
function calculateWIN(tiebreaks: TieBreaker[], crossTable: CrossTableRow[]): void {
  for (const x of tiebreaks) {
    const row = crossTable[x.TPN - 1]
    for (let i = 0; i < row.opponents.length; i++) {
      if (getDelta(row.results[i]) > 0.5 && row.opponents[i] !== -1) x.WIN++//WARNING: oynanmis ekleyip eklememe tartismak lazim
    }
  }
}
function randomPermutation(N: number): number[] {
  const P: number[] = []
  for (let i = 0; i < N; i++) {
    P.push(i)
  }
  for (let i = N - 1; i >= 0; i--) {
    let j = Math.floor(Math.random() * (i+1))
    if (j == N) j--
    const c = P[i]
    P[i] = P[j]
    P[j] = c
  }
  return P
}
function calculateLOT(tiebreaks: TieBreaker[]): void {
  let tiedCount = 0
  for (let i = 1; i < tiebreaks.length; i++) {
    if (comparePlayers(tiebreaks[i-1], tiebreaks[i]) === 0) {
      tiedCount++
    } else {
      if (tiedCount > 0) {
        const randomLOT: number[] = randomPermutation(tiedCount + 1)
        for (let j = 0; j <= tiedCount; j++) {
          tiebreaks[i-j-1].LOT = randomLOT[j]
        }
      }
      tiedCount = 0
    }
  }
  if (tiedCount > 0) {
    const randomLOT: number[] = randomPermutation(tiedCount + 1)
    for (let j = 0; j <= tiedCount; j++) {
      tiebreaks[tiebreaks.length-j-1].LOT = randomLOT[j]
    }
  }
}
function sortPlayers(tiebreaks: TieBreaker[]): void {
  tiebreaks.sort(comparePlayers)
}
  


export function generateRanking(tournament: Tournament): TieBreaker[] {
  const tiebreaks: TieBreaker[] = []
  const crossTable = generateInitialCrossTable(tournament)

  for (const x of tournament.players) {
    tiebreaks.push({
      TPN: x.TPN,
      PTS: 0,
      DE: 0,
      BH: 0,
      BH_C1: 0,
      SB: 0,
      AOB: 0,
      WIN: 0,
      LOT: 0
    })
  }

  calculatePTS(tiebreaks, crossTable)
  sortPlayers(tiebreaks)
  calculateDE(tiebreaks, crossTable)
  calculateBH(tiebreaks, crossTable)
  calculateSB(tiebreaks, crossTable)
  calculateAOB(tiebreaks, crossTable)
  calculateWIN(tiebreaks, crossTable)
  sortPlayers(tiebreaks)
  calculateLOT(tiebreaks)
  sortPlayers(tiebreaks)
  return tiebreaks
}

export function generateInitialCrossTable(tournament: Tournament): CrossTableRow[] {
  const ct: CrossTableRow[] = []
  for (let i = 0; i < tournament.players.length; i++) {
    ct.push({
      id: i+1,
      colors: [],
      opponents: [],
      results: []
    })
  }
  for (const r of tournament.rounds) {
    for (const m of r.pairings) {
      if (m.black === null) {
        ct[m.white-1].colors.push(null)
        ct[m.white-1].opponents.push(-1)
        ct[m.white-1].results.push(m.result)
      } else {
        ct[m.white-1].colors.push((m.result !== null && (m.result[0] === "-" || m.result[0] === "+")) ? null : "White")
        ct[m.black-1].colors.push((m.result !== null && (m.result[0] === "-" || m.result[0] === "+")) ? null : "Black")
        ct[m.white-1].opponents.push(m.black)
        ct[m.black-1].opponents.push(m.white)
        if (m.result === null) {
          ct[m.white-1].results.push(null)
          ct[m.black-1].results.push(null)
        } else if (m.result === "1/2-1/2") {
          ct[m.white-1].results.push("1/2")
          ct[m.black-1].results.push("1/2")
        } else {
          ct[m.white-1].results.push(m.result[0])
          ct[m.black-1].results.push(m.result[2])
        }
      }
    }
  }
  return ct
}

export function generateCrossTable(tournament: Tournament, precomputedRanking?: TieBreaker[]): CrossTableRow[] {
  const ct = generateInitialCrossTable(tournament)
  const ranking = precomputedRanking ?? generateRanking(tournament)
  const rank: number[] = []
  for (let i = 0; i < tournament.players.length+1; i++) {
    rank.push(0)
  }
  for (let i = 0; i < ranking.length; i++) {
    rank[ranking[i].TPN] = i+1
  }
  for (const x of ct) {
    x.id = rank[x.id]
    for (let i = 0; i < x.opponents.length; i++) {
      if (x.opponents[i] !== -1) {
        x.opponents[i] = rank[x.opponents[i]]
      }
    }
  }
  ct.sort((a: CrossTableRow, b: CrossTableRow) => a.id - b.id)
  return ct
}