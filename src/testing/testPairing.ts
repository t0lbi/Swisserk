import { pairNextRound, pairRoundRobin } from "../pairing"
import type { Tournament } from "../types"

function testSwiss() {
  let playerNames: string[] = []
  for (let i = 0; i < 16; i++) playerNames.push(`redacted ${i}`)


    playerNames = [
    "arda gemci",
    "ali kiyak",
    "kadir ozcoban",
    "kutay kisadere",
    "enes arda ceylan",
    "omer yigit yaman",
    "ruzgar kemal vayic",
    "berke inan tol",
    "omer nalbant",
    "emre polat",
    "korhan kilic",
    "alperen canisen",
    "mir taha cil",
    "efekan kocak",
    "yusuf yaratanakul",
    "tan demir alankus"
  ]


  let __id = 0
  const tournament: Tournament = {
    name: "test swiss",
    topSeedColor: "White",
    players: [
      { TPN: 1, name: playerNames[__id++], elo: 1924, ukd: 0, isActive: true },
      { TPN: 2, name: playerNames[__id++], elo: 1905, ukd: 0, isActive: true },
      { TPN: 3, name: playerNames[__id++], elo: 1900, ukd: 0, isActive: true },
      { TPN: 4, name: playerNames[__id++], elo: 1890, ukd: 0, isActive: true },
      { TPN: 5, name: playerNames[__id++], elo: 1839, ukd: 0, isActive: true },
      { TPN: 6, name: playerNames[__id++], elo: 1822, ukd: 0, isActive: true },
      { TPN: 7, name: playerNames[__id++], elo: 1687, ukd: 0, isActive: true },
      { TPN: 8, name: playerNames[__id++], elo: 1686, ukd: 0, isActive: true },
      { TPN: 9, name: playerNames[__id++], elo: 1554, ukd: 0, isActive: true },
      { TPN: 10, name: playerNames[__id++], elo: 1501, ukd: 0, isActive: true },
      { TPN: 11, name: playerNames[__id++], elo: 1500, ukd: 0, isActive: true },
      { TPN: 12, name: playerNames[__id++], elo: 1400, ukd: 0, isActive: true },
      { TPN: 13, name: playerNames[__id++], elo: 1360, ukd: 0, isActive: true },
      { TPN: 14, name: playerNames[__id++], elo: 1324, ukd: 0, isActive: true },
      { TPN: 15, name: playerNames[__id++], elo: 1218, ukd: 0, isActive: true },
      { TPN: 16, name: playerNames[__id++], elo: 1157, ukd: 0, isActive: true }
    ],
    rounds: [],
    tournamentType: "Swiss"
  }
  const roundResults: string[] = [
    "00101010",
    "20100010",
    "21001001",
    "00101110",
    "20101011",
    "01011012"
  ]
  for (let r = 0; r < 6; r++) {
    let idx = 0
    const str = roundResults[r]
    const pairings = pairNextRound(tournament)
    console.log(`\n=== Round ${r+1} ===`)
    for (const p of pairings.pairings) {
      if (p.black === null) {
        console.log(`Board ${p.board}: #${tournament.players[p.white-1].name} (${p.result})`)
      } else {
        p.result = "1/2-1/2"
        if (str[idx] === "1") p.result = "1-0"
        if (str[idx] === "0") p.result = "0-1"
        idx++
        console.log(`Board ${p.board}: #${tournament.players[p.white-1].name} vs #${tournament.players[p.black-1].name} -> ${p.result}`)
      }
    }
    tournament.rounds.push(pairings)
  }
}

export function testRoundRobin() {


  const tournament: Tournament = {
    name: "test round robin",
    topSeedColor: "White",
    players: [
      { TPN: 1, name: "P1", elo: 2000, ukd: 0, isActive: true },
      { TPN: 2, name: "P2", elo: 1900, ukd: 0, isActive: true },
      { TPN: 3, name: "P3", elo: 1800, ukd: 0, isActive: true },
      { TPN: 4, name: "P4", elo: 1700, ukd: 0, isActive: true },
      { TPN: 5, name: "P5", elo: 1600, ukd: 0, isActive: true },
      { TPN: 6, name: "P6", elo: 1500, ukd: 0, isActive: true },
      { TPN: 7, name: "P7", elo: 1400, ukd: 0, isActive: true }
    ],
    rounds: [],
    tournamentType: "RoundRobin"
  }

  const grrr = pairRoundRobin(tournament, true)
  for (let r = 0; r < grrr.length; r++) {
    const pairings = grrr[r]
    console.log(`\n=== Round ${r+1} ===`)
    for (const p of pairings.pairings) {
      if (p.black === null) {
        console.log(`Board ${p.board}: #${p.white} [BYE]`)
      } else {
        console.log(`Board ${p.board}: #${p.white} vs #${p.black}`)
      }
    }
  }
}

testSwiss()