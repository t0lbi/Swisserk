export type Color = "White" | "Black" | null
export type MatchResult = "1-0" | "0-1" | "1/2-1/2" | "2-0" | "0-2" | "+--" | "--+" | "---" | "BYE" | null

export interface Player {
  TPN: number,
  name: string,
  elo: number,
  ukd: number,
  isActive: boolean
}
  
export interface TieBreaker {
  TPN: number,
  PTS: number,
  DE: number,
  BH: number,
  BH_C1: number,
  SB: number,
  AOB: number,
  WIN: number,
  LOT: number
}

export interface CrossTableRow {
  id: number,
  colors: Color[],
  opponents: number[],
  results: (string|null)[]
}

export interface Pairing {
  board: number,
  white: number,
  black: number | null,
  result: MatchResult
}

export interface Round {
  pairings: Pairing[]
}

export interface CrossTable {
  players: Player[],
  opponents: (number | null)[][],
  results: string[][]
}

export interface Tournament {
  name: string,
  players: Player[],
  rounds: Round[],
  topSeedColor: Color
  tournamentType: "Swiss" | "RoundRobin" | "DoubleRoundRobin"
}