import type { Tournament, Player, Round } from "./types"
import { pairNextRound, pairRoundRobin } from "./pairing"
const STORAGE_KEY:string = "swisserk-storage"

export function createEmptyTournament(): Tournament {
  return {
    name: "New Tournament",
    players: [],
    rounds: [],
    topSeedColor: "Black",
    tournamentType: "Swiss"
  };
}

export function loadTournament(): Tournament {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return createEmptyTournament();
  try {
    return JSON.parse(raw) as Tournament;
  } catch {
    return createEmptyTournament();
  }
}

export function saveTournament(tournament: Tournament): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tournament));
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

export function newPlayer(tournament: Tournament): void {
  tournament.players.push({
    TPN: tournament.players.length + 1,
    name: "Niglibyos Kurod",
    elo: 1661,
    ukd: 1324,
    isActive: true
  })
}

export function toggleActivity(tournament: Tournament, tpn: number): void {
  if (tournament.players[tpn-1].isActive === true) {
    tournament.players[tpn-1].isActive = false
  } else {
    tournament.players[tpn-1].isActive = true
  }
}

export function editName(tournament: Tournament, name: string, tpn: number): void {
  tournament.players[tpn-1].name = name
}

export function editELO(tournament: Tournament, elo: number, tpn: number): void {
  tournament.players[tpn-1].elo = elo
}

export function editUKD(tournament: Tournament, ukd: number, tpn: number): void {
  tournament.players[tpn-1].ukd = ukd
}

export function sortPlayers(tournament: Tournament): void {
  tournament.players.sort((a: Player, b: Player) => Math.max(a.elo, a.ukd) - Math.max(b.elo, b.ukd))
  for (let i = 0; i < tournament.players.length; i++) {
    tournament.players[i].TPN = i + 1
  }
}

export function hasUnfinishedMatch(tournament: Tournament): boolean {
  if (tournament.rounds.length === 0) {
    return true
  } else {
    const r: Round = tournament.rounds[tournament.rounds.length - 1]
    for (let i = 0; i < r.pairings.length; i++) {
      if (r.pairings[i].black !== null && r.pairings[i].result === null) {
        return false
      }
    }
    return true
  }
}

export function pairNextMatch(tournament: Tournament): void {
  if (tournament.tournamentType === "Swiss") {
    if (hasUnfinishedMatch(tournament)) return
    tournament.rounds.push(pairNextRound(tournament))
  } else if (tournament.tournamentType === "RoundRobin") {
    tournament.rounds = pairRoundRobin(tournament, false)
  } else if (tournament.tournamentType === "DoubleRoundRobin") {
    tournament.rounds = pairRoundRobin(tournament, true)
  }
}