import type { Tournament, Player, Round, MatchResult, TieBreaker } from "./types"
import { pairNextRound, pairRoundRobin } from "./pairing"
import { generateRanking } from "./ranking"

const STORAGE_KEY: string = "swisserk-storage"

export function createEmptyTournament(): Tournament {
  return {
    name: "New Tournament",
    players: [],
    rounds: [],
    topSeedColor: "White",
    tournamentType: "Swiss"
  }
}

export function normalizeTournament(raw: unknown): Tournament | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>
  if (!Array.isArray(obj.players) || !Array.isArray(obj.rounds)) return null
  const tournamentType =
    obj.tournamentType === "Swiss" ||
    obj.tournamentType === "RoundRobin" ||
    obj.tournamentType === "DoubleRoundRobin"
      ? obj.tournamentType
      : "Swiss"
  const topSeedColor =
    obj.topSeedColor === "White" || obj.topSeedColor === "Black"
      ? obj.topSeedColor
      : "White"
  const players: Player[] = obj.players.map((p, idx) => {
    const item = (p && typeof p === "object" ? p : {}) as Record<string, unknown>
    return {
      TPN: typeof item.TPN === "number" ? item.TPN : idx + 1,
      name: typeof item.name === "string" ? item.name : `Player ${idx + 1}`,
      elo: typeof item.elo === "number" && !Number.isNaN(item.elo) ? item.elo : 0,
      ukd: typeof item.ukd === "number" && !Number.isNaN(item.ukd) ? item.ukd : 0,
      isActive: typeof item.isActive === "boolean" ? item.isActive : true
    }
  })
  return {
    name: typeof obj.name === "string" ? obj.name : "New Tournament",
    players,
    rounds: obj.rounds as Round[],
    topSeedColor,
    tournamentType
  }
}

export function loadTournament(): Tournament {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw === null) return createEmptyTournament()
  try {
    const parsed = normalizeTournament(JSON.parse(raw))
    return parsed ?? createEmptyTournament()
  } catch {
    return createEmptyTournament()
  }
}

export function saveTournament(tournament: Tournament): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tournament))
}

export function setTournamentName(tournament: Tournament, name: string): void {
  tournament.name = name
}

export function setTournamentType(
  tournament: Tournament,
  tournamentType: Tournament["tournamentType"]
): void {
  if (hasStarted(tournament)) return
  tournament.tournamentType = tournamentType
}

export function toggleTopSeedColor(tournament: Tournament): string {
  if (tournament.topSeedColor === "Black") {
    tournament.topSeedColor = "White"
    return "White"
  } else {
    tournament.topSeedColor = "Black"
    return "Black"
  }
}

export function hasStarted(tournament: Tournament): boolean {
  return tournament.rounds.length > 0
}

export function countActivePlayers(tournament: Tournament): number {
  let count = 0
  for (const p of tournament.players) {
    if (p.isActive) count++
  }
  return count
}

export function newPlayer(
  tournament: Tournament,
  name: string = "New Player",
  elo: number = 0,
  ukd: number = 0
): void {
  const tpn = tournament.players.length + 1
  tournament.players.push({
    TPN: tpn,
    name: name.trim() || `Player ${tpn}`,
    elo: Number.isFinite(elo) ? elo : 0,
    ukd: Number.isFinite(ukd) ? ukd : 0,
    isActive: true
  })
  for (const r of tournament.rounds) {
    r.pairings.push({
      board: r.pairings.length + 1,
      white: tpn,
      black: null,
      result: null
    })
  }
}

export function removePlayer(tournament: Tournament, tpn: number): void {
  if (hasStarted(tournament)) return
  tournament.players.splice(tpn - 1, 1)
  for (let i = 0; i < tournament.players.length; i++) {
    tournament.players[i].TPN = i + 1
  }
}

export function toggleActivity(tournament: Tournament, tpn: number): void {
  if (tournament.players[tpn - 1].isActive === true) {
    tournament.players[tpn - 1].isActive = false
  } else {
    tournament.players[tpn - 1].isActive = true
  }
}

export function editName(tournament: Tournament, name: string, tpn: number): void {
  tournament.players[tpn - 1].name = name
}

export function editELO(tournament: Tournament, elo: number, tpn: number): void {
  tournament.players[tpn - 1].elo = Number.isFinite(elo) ? elo : 0
}

export function editUKD(tournament: Tournament, ukd: number, tpn: number): void {
  tournament.players[tpn - 1].ukd = Number.isFinite(ukd) ? ukd : 0
}

export function sortPlayers(tournament: Tournament): void {
  if (hasStarted(tournament)) return
  tournament.players.sort(
    (a: Player, b: Player) => Math.max(b.elo, b.ukd) - Math.max(a.elo, a.ukd)
  )
  for (let i = 0; i < tournament.players.length; i++) {
    tournament.players[i].TPN = i + 1
  }
}

export function hasUnfinishedMatch(tournament: Tournament): boolean {
  if (tournament.rounds.length === 0) {
    return false
  } else {
    const r: Round = tournament.rounds[tournament.rounds.length - 1]
    for (let i = 0; i < r.pairings.length; i++) {
      if (r.pairings[i].black !== null && r.pairings[i].result === null) {
        return true
      }
    }
    return false
  }
}

export function pairNextMatch(tournament: Tournament): void {
  if (countActivePlayers(tournament) < 2) return
  if (tournament.tournamentType === "Swiss") {
    if (hasUnfinishedMatch(tournament)) return
    tournament.rounds.push(pairNextRound(tournament))
  } else if (tournament.tournamentType === "RoundRobin") {
    if (hasStarted(tournament)) return
    tournament.rounds = pairRoundRobin(tournament, false)
  } else if (tournament.tournamentType === "DoubleRoundRobin") {
    if (hasStarted(tournament)) return
    tournament.rounds = pairRoundRobin(tournament, true)
  }
}

export function setMatchResult(
  tournament: Tournament,
  roundIndex: number,
  board: number,
  result: MatchResult
): void {
  const round = tournament.rounds[roundIndex]
  if (!round) return
  for (let i = 0; i < round.pairings.length; i++) {
    if (round.pairings[i].board === board && round.pairings[i].black !== null) {
      round.pairings[i].result = result
      return
    }
  }
}

export function deleteLastRound(tournament: Tournament): void {
  if (tournament.rounds.length === 0) return
  if (tournament.tournamentType === "Swiss") {
    tournament.rounds.pop()
  } else {
    tournament.rounds = []
  }
}

export function getRankingAtRound(tournament: Tournament, roundCount: number): TieBreaker[] {
  return generateRanking({
    ...tournament,
    rounds: tournament.rounds.slice(0, roundCount)
  })
}

export function getScoresAtRound(tournament: Tournament, roundCount: number): Record<number, number> {
  const ranking = getRankingAtRound(tournament, roundCount)
  const scores: Record<number, number> = {}
  for (const tb of ranking) {
    scores[tb.TPN] = tb.PTS
  }
  return scores
}
