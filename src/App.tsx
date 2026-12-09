import { useState, type FormEvent, type ChangeEvent } from "react"
import metuLogo from "./img/METU-Chess-Logo.png"
import type {
  Tournament,
  Player,
  TieBreaker,
  CrossTableRow,
  MatchResult
} from "./types"
import { generateRanking, generateInitialCrossTable, generateCrossTable } from "./ranking"
import {
  createEmptyTournament,
  normalizeTournament,
  loadTournament,
  saveTournament,
  setTournamentName,
  setTournamentType,
  toggleTopSeedColor,
  hasStarted,
  countActivePlayers,
  newPlayer,
  removePlayer,
  toggleActivity,
  editName,
  editELO,
  editUKD,
  sortPlayers,
  hasUnfinishedMatch,
  pairNextMatch,
  setMatchResult,
  deleteLastRound,
  getRankingAtRound,
  getScoresAtRound
} from "./UIHelper"

type Tab =
  | "players"
  | "pairings"
  | "standings"
  | "crossTableInitial"
  | "crossTableFinal"

const RESULT_OPTIONS: Exclude<MatchResult, "BYE" | null>[] = [
  "1-0",
  "1/2-1/2",
  "0-1",
  "2-0",
  "0-2",
  "+--",
  "--+",
  "---"
]

function maxRating(p: Player): number {
  return Math.max(p.elo, p.ukd)
}

function formatCrossTableCell(row: CrossTableRow, roundIndex: number): string {
  if (roundIndex >= row.opponents.length) return "-"
  const res = row.results[roundIndex]
  const opp = row.opponents[roundIndex]
  const col = row.colors[roundIndex]
  if (res === "BYE") return "BYE"
  if (opp === -1) return "-"
  const colChar = col ? col[0] : "-"
  return `${opp}${colChar}${res ?? "-"}`
}

function splitResult(result: MatchResult): [string, string] {
  if (result === null || result === "BYE") return ["", ""]
  if (result === "1/2-1/2") return ["1/2", "1/2"]
  return [result[0], result[2]]
}

export default function App() {
  const [tournament, setTournament] = useState<Tournament>(loadTournament)
  const [activeTab, setActiveTab] = useState<Tab>("players")
  const [selectedRound, setSelectedRound] = useState<number>(() =>
    Math.max(1, tournament.rounds.length)
  )
  const [standingsRound, setStandingsRound] = useState<number>(() =>
    Math.max(1, tournament.rounds.length)
  )
  const [selectedBoard, setSelectedBoard] = useState<number | null>(1)

  const [newName, setNewName] = useState<string>("")
  const [newElo, setNewElo] = useState<string>("0")
  const [newUkd, setNewUkd] = useState<string>("0")

  function update(fn: (t: Tournament) => void): Tournament | null {
    const next = structuredClone(tournament)
    try {
      fn(next)
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err))
      return null
    }
    setTournament(next)
    saveTournament(next)
    return next
  }

  const started = hasStarted(tournament)
  const activeCount = countActivePlayers(tournament)
  const roundCount = tournament.rounds.length
  const activeRoundIndex =
    roundCount > 0 ? Math.min(Math.max(1, selectedRound), roundCount) - 1 : 0
  const currentPairings =
    roundCount > 0 ? tournament.rounds[activeRoundIndex].pairings : []

  const effectiveSelectedBoard =
    currentPairings.some(
      (p) => p.board === selectedBoard && p.black !== null
    )
      ? selectedBoard
      : null

  const effectiveStandingsRound =
    roundCount > 0 ? Math.min(Math.max(1, standingsRound), roundCount) : 0

  function getPlayer(tpn: number): Player {
    return (
      tournament.players[tpn - 1] ?? {
        TPN: tpn,
        name: `Player ${tpn}`,
        elo: 0,
        ukd: 0,
        isActive: false
      }
    )
  }

  function handleAddPlayer(e: FormEvent) {
    e.preventDefault()
    if (newName.trim() === "") return
    const eloNum = Number(newElo) || 0
    const ukdNum = Number(newUkd) || 0
    const next = update((t) => newPlayer(t, newName, eloNum, ukdNum))
    if (next) {
      setNewName("")
      setNewElo("0")
      setNewUkd("0")
    }
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = normalizeTournament(JSON.parse(text))
      if (!parsed) {
        alert("Invalid tournament JSON file.")
        e.target.value = ""
        return
      }
      if (
        (tournament.players.length > 0 || tournament.rounds.length > 0) &&
        !window.confirm("Replace current tournament with imported JSON?")
      ) {
        e.target.value = ""
        return
      }
      setTournament(parsed)
      saveTournament(parsed)
      const latest = Math.max(1, parsed.rounds.length)
      setSelectedRound(latest)
      setStandingsRound(latest)
      const firstPlayable =
        parsed.rounds[latest - 1]?.pairings.find((p) => p.black !== null)
          ?.board ?? null
      setSelectedBoard(firstPlayable)
    } catch {
      alert("Could not parse JSON file.")
    }
    e.target.value = ""
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(tournament, null, 2)], {
      type: "application/json"
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    const slug = tournament.name.trim().toLowerCase().replace(/\s+/g, "_") || "tournament"
    a.download = `${slug}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleResetTournament() {
    if (!window.confirm("Erase the entire tournament and start fresh?")) return
    const empty = createEmptyTournament()
    setTournament(empty)
    saveTournament(empty)
    setSelectedRound(1)
    setStandingsRound(1)
    setSelectedBoard(null)
    setActiveTab("players")
  }

  function handlePairNext() {
    if (activeCount < 2) {
      alert("At least 2 active players are required to pair.")
      return
    }
    const prevRounds = tournament.rounds.length
    const next = update((t) => pairNextMatch(t))
    if (next && next.rounds.length > prevRounds) {
      const targetRound =
        next.tournamentType === "Swiss" ? next.rounds.length : 1
      setSelectedRound(targetRound)
      setStandingsRound(next.rounds.length)
      const firstPlayable =
        next.rounds[targetRound - 1]?.pairings.find((p) => p.black !== null)
          ?.board ?? null
      setSelectedBoard(firstPlayable)
      setActiveTab("pairings")
    }
  }

  function handleDeleteLastRound() {
    if (tournament.rounds.length === 0) return
    const msg =
      tournament.tournamentType === "Swiss"
        ? `Delete Round ${tournament.rounds.length}?`
        : "Clear all generated rounds?"
    if (!window.confirm(msg)) return
    const next = update((t) => deleteLastRound(t))
    if (next) {
      const latest = Math.max(1, next.rounds.length)
      setSelectedRound(latest)
      setStandingsRound(latest)
      const firstPlayable =
        next.rounds[latest - 1]?.pairings.find((p) => p.black !== null)
          ?.board ?? null
      setSelectedBoard(firstPlayable)
    }
  }

  function handleSelectRound(roundNum: number) {
    setSelectedRound(roundNum)
    const pairings = tournament.rounds[roundNum - 1]?.pairings ?? []
    const firstPlayable = pairings.find((p) => p.black !== null)?.board ?? null
    setSelectedBoard(firstPlayable)
  }

  const scoresBeforeRound =
    activeTab === "pairings" && roundCount > 0
      ? getScoresAtRound(tournament, activeRoundIndex)
      : {}

  const standingsData: TieBreaker[] =
    activeTab === "standings"
      ? getRankingAtRound(tournament, effectiveStandingsRound)
      : []

  const crossTableRanking: TieBreaker[] =
    activeTab === "crossTableInitial" || activeTab === "crossTableFinal"
      ? generateRanking(tournament)
      : []

  const tbByTpn = new Map<number, TieBreaker>()
  for (const tb of crossTableRanking) {
    tbByTpn.set(tb.TPN, tb)
  }

  const initialCT: CrossTableRow[] =
    activeTab === "crossTableInitial"
      ? generateInitialCrossTable(tournament)
      : []

  const finalCT: CrossTableRow[] =
    activeTab === "crossTableFinal"
      ? generateCrossTable(tournament, crossTableRanking)
      : []

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          paddingBottom: "8px",
          borderBottom: "1px solid #000"
        }}
      >
        <img
          src={metuLogo}
          alt="METU Chess Club"
          style={{ height: "52px", width: "auto" }}
        />
        <span style={{ fontSize: "18px" }}>
          <b>Swisserk</b> | METU Chess Club
        </span>
      </div>

      <h1>{tournament.name || "Untitled Tournament"}</h1>

      <p>
        Tournament Name:{" "}
        <input
          type="text"
          value={tournament.name}
          onChange={(e) => update((t) => setTournamentName(t, e.target.value))}
        />{" "}
        Format:{" "}
        <select
          value={tournament.tournamentType}
          disabled={started}
          onChange={(e) =>
            update((t) =>
              setTournamentType(
                t,
                e.target.value as Tournament["tournamentType"]
              )
            )
          }
        >
          <option value="Swiss">Swiss</option>
          <option value="RoundRobin">Round Robin</option>
          <option value="DoubleRoundRobin">Double Round Robin</option>
        </select>{" "}
        Top Seed Color:{" "}
        <button
          disabled={started}
          onClick={() => update((t) => toggleTopSeedColor(t))}
        >
          {tournament.topSeedColor ?? "White"}
        </button>{" "}
        <button onClick={handleExportJson}>Export JSON</button>{" "}
        <button onClick={handleResetTournament}>Reset</button>
      </p>

      <p>
        Players: <b>{tournament.players.length}</b> (Active: <b>{activeCount}</b>) | Rounds:{" "}
        <b>{roundCount}</b>
      </p>

      <hr />

      <p>
        <button
          onClick={() => setActiveTab("players")}
          disabled={activeTab === "players"}
        >
          1. Players ({tournament.players.length})
        </button>{" "}
        <button
          onClick={() => setActiveTab("pairings")}
          disabled={activeTab === "pairings"}
        >
          2. Pairings ({roundCount})
        </button>{" "}
        <button
          onClick={() => setActiveTab("standings")}
          disabled={activeTab === "standings"}
        >
          3. Standings
        </button>{" "}
        <button
          onClick={() => setActiveTab("crossTableInitial")}
          disabled={activeTab === "crossTableInitial"}
        >
          4. Cross Table (Initial)
        </button>{" "}
        <button
          onClick={() => setActiveTab("crossTableFinal")}
          disabled={activeTab === "crossTableFinal"}
        >
          5. Cross Table (Final)
        </button>
      </p>

      <hr />

      {activeTab === "players" && (
        <div>
          <fieldset>
            <legend>Add Player</legend>
            <form onSubmit={handleAddPlayer}>
              Name:{" "}
              <input
                type="text"
                value={newName}
                placeholder="Player name"
                onChange={(e) => setNewName(e.target.value)}
              />{" "}
              ELO:{" "}
              <input
                type="number"
                value={newElo}
                onChange={(e) => setNewElo(e.target.value)}
              />{" "}
              UKD:{" "}
              <input
                type="number"
                value={newUkd}
                onChange={(e) => setNewUkd(e.target.value)}
              />{" "}
              <button
                type="submit"
                disabled={newName.trim() === ""}
              >
                Add
              </button>
            </form>

            <p>
              Import JSON:{" "}
              <input type="file" accept=".json" onChange={handleImportJson} />
            </p>
          </fieldset>

          <p>
            <button
              disabled={started || tournament.players.length < 2}
              onClick={() => update((t) => sortPlayers(t))}
            >
              Sort by Max Rating
            </button>{" "}
            {!started && (
              <button disabled={activeCount < 2} onClick={handlePairNext}>
                {tournament.tournamentType === "Swiss"
                  ? "Start Tournament (Pair Round 1)"
                  : "Start Tournament (Generate All Rounds)"}
              </button>
            )}
          </p>

          <table border={1} cellPadding={4}>
            <thead>
              <tr>
                <th>No.</th>
                <th>Name</th>
                <th>UKD</th>
                <th>ELO</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {tournament.players.map((p) => (
                <tr key={p.TPN}>
                  <td>{p.TPN}</td>
                  <td>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) =>
                        update((t) => editName(t, e.target.value, p.TPN))
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={p.ukd}
                      onChange={(e) =>
                        update((t) =>
                          editUKD(t, Number(e.target.value) || 0, p.TPN)
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={p.elo}
                      onChange={(e) =>
                        update((t) =>
                          editELO(t, Number(e.target.value) || 0, p.TPN)
                        )
                      }
                    />
                  </td>
                  <td>
                    <button
                      onClick={() => update((t) => toggleActivity(t, p.TPN))}
                    >
                      {p.isActive ? "Leave Tournament" : "Join Tournament"}
                    </button>
                    {!started && (
                      <>
                        {" "}
                        <button
                          onClick={() => update((t) => removePlayer(t, p.TPN))}
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {tournament.players.length === 0 && (
                <tr>
                  <td colSpan={5}>No players yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "pairings" && (
        <div>
          <p>
            Rounds:{" "}
            {tournament.rounds.map((_, idx) => {
              const roundNum = idx + 1
              return (
                <span key={roundNum}>
                  <button
                    onClick={() => handleSelectRound(roundNum)}
                    disabled={activeRoundIndex + 1 === roundNum}
                  >
                    R{roundNum}
                  </button>{" "}
                </span>
              )
            })}
            {tournament.tournamentType === "Swiss" ? (
              <>
                <button
                  disabled={activeCount < 2 || hasUnfinishedMatch(tournament)}
                  onClick={handlePairNext}
                >
                  Pair Round {roundCount + 1}
                </button>
                {roundCount > 0 && (
                  <>
                    {" "}
                    <button onClick={handleDeleteLastRound}>
                      Delete Last Round
                    </button>
                  </>
                )}
              </>
            ) : !started ? (
              <button disabled={activeCount < 2} onClick={handlePairNext}>
                Generate All Rounds
              </button>
            ) : (
              <button onClick={handleDeleteLastRound}>Clear Rounds</button>
            )}
          </p>

          {roundCount > 0 ? (
            <>
              <p>
                Selected Board: <b>{effectiveSelectedBoard ?? "-"}</b> | Result:{" "}
                {RESULT_OPTIONS.map((res) => (
                  <span key={res}>
                    <button
                      disabled={effectiveSelectedBoard === null}
                      onClick={() => {
                        if (effectiveSelectedBoard === null) return
                        update((t) =>
                          setMatchResult(
                            t,
                            activeRoundIndex,
                            effectiveSelectedBoard,
                            res
                          )
                        )
                      }}
                    >
                      {res}
                    </button>{" "}
                  </span>
                ))}
                <button
                  disabled={effectiveSelectedBoard === null}
                  onClick={() => {
                    if (effectiveSelectedBoard === null) return
                    update((t) =>
                      setMatchResult(
                        t,
                        activeRoundIndex,
                        effectiveSelectedBoard,
                        null
                      )
                    )
                  }}
                >
                  Clear
                </button>
              </p>

              <table border={1} cellPadding={4}>
                <thead>
                  <tr>
                    <th>Board</th>
                    <th>No.</th>
                    <th>White</th>
                    <th>Max Rating</th>
                    <th>Score</th>
                    <th>Result</th>
                    <th>Score</th>
                    <th>Max Rating</th>
                    <th>Black</th>
                    <th>No.</th>
                  </tr>
                </thead>
                <tbody>
                  {currentPairings.map((pair) => {
                    const white = getPlayer(pair.white)
                    const black =
                      pair.black !== null ? getPlayer(pair.black) : null
                    const [whiteRes, blackRes] = splitResult(pair.result)
                    const isSelected =
                      black !== null && effectiveSelectedBoard === pair.board

                    return (
                      <tr
                        key={pair.board}
                        onClick={() => {
                          if (black !== null) setSelectedBoard(pair.board)
                        }}
                      >
                        <td>
                          {black !== null ? (
                            <button
                              onClick={() => setSelectedBoard(pair.board)}
                              disabled={isSelected}
                            >
                              {isSelected ? <b>[{pair.board}]</b> : pair.board}
                            </button>
                          ) : (
                            pair.board
                          )}
                        </td>
                        <td>{white.TPN}</td>
                        <td>{white.name}</td>
                        <td>{maxRating(white)}</td>
                        <td>{scoresBeforeRound[white.TPN] ?? 0}</td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "center",
                              gap: "4px"
                            }}
                          >
                            <div>{whiteRes}</div>
                            <div>-</div>
                            <div>{blackRes}</div>
                          </div>
                        </td>
                        {black === null ? (
                          <>
                            <td></td>
                            <td></td>
                            <td>{pair.result === "BYE" ? "BYE" : "-"}</td>
                            <td></td>
                          </>
                        ) : (
                          <>
                            <td>{scoresBeforeRound[black.TPN] ?? 0}</td>
                            <td>{maxRating(black)}</td>
                            <td>{black.name}</td>
                            <td>{black.TPN}</td>
                          </>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </>
          ) : (
            <p>No rounds paired yet.</p>
          )}
        </div>
      )}

      {activeTab === "standings" && (
        <div>
          {roundCount > 0 && (
            <p>
              After Round:{" "}
              {tournament.rounds.map((_, idx) => {
                const roundNum = idx + 1
                return (
                  <span key={roundNum}>
                    <button
                      onClick={() => setStandingsRound(roundNum)}
                      disabled={effectiveStandingsRound === roundNum}
                    >
                      R{roundNum}
                    </button>{" "}
                  </span>
                )
              })}
            </p>
          )}

          <table border={1} cellPadding={4}>
            <thead>
              <tr>
                <th>Rank</th>
                <th>No.</th>
                <th>Name</th>
                <th>Max Rating</th>
                <th>PTS</th>
                <th>DE</th>
                <th>BH</th>
                <th>BH_C1</th>
                <th>SB</th>
                <th>AOB</th>
                <th>WIN</th>
                <th>LOT</th>
              </tr>
            </thead>
            <tbody>
              {standingsData.map((tb, idx) => {
                const player = getPlayer(tb.TPN)
                return (
                  <tr key={tb.TPN}>
                    <td>{idx + 1}</td>
                    <td>{tb.TPN}</td>
                    <td>{player.name}</td>
                    <td>{maxRating(player)}</td>
                    <td>
                      <b>{tb.PTS}</b>
                    </td>
                    <td>{tb.DE}</td>
                    <td>{tb.BH}</td>
                    <td>{tb.BH_C1}</td>
                    <td>{tb.SB}</td>
                    <td>{tb.AOB}</td>
                    <td>{tb.WIN}</td>
                    <td>{tb.LOT}</td>
                  </tr>
                )
              })}
              {standingsData.length === 0 && (
                <tr>
                  <td colSpan={12}>No players yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "crossTableInitial" && (
        <div>
          <table border={1} cellPadding={4}>
            <thead>
              <tr>
                <th>No.</th>
                <th>Name</th>
                <th>Max Rating</th>
                {Array.from({ length: roundCount }, (_, i) => (
                  <th key={i + 1}>R{i + 1}</th>
                ))}
                <th>PTS</th>
                <th>DE</th>
                <th>BH</th>
                <th>BH_C1</th>
                <th>SB</th>
                <th>AOB</th>
                <th>WIN</th>
                <th>LOT</th>
              </tr>
            </thead>
            <tbody>
              {initialCT.map((row) => {
                const player = getPlayer(row.id)
                const tb = tbByTpn.get(player.TPN)
                return (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{player.name}</td>
                    <td>{maxRating(player)}</td>
                    {Array.from({ length: roundCount }, (_, i) => (
                      <td key={i + 1}>{formatCrossTableCell(row, i)}</td>
                    ))}
                    <td>
                      <b>{tb?.PTS ?? 0}</b>
                    </td>
                    <td>{tb?.DE ?? 0}</td>
                    <td>{tb?.BH ?? 0}</td>
                    <td>{tb?.BH_C1 ?? 0}</td>
                    <td>{tb?.SB ?? 0}</td>
                    <td>{tb?.AOB ?? 0}</td>
                    <td>{tb?.WIN ?? 0}</td>
                    <td>{tb?.LOT ?? 0}</td>
                  </tr>
                )
              })}
              {initialCT.length === 0 && (
                <tr>
                  <td colSpan={11 + roundCount}>No players yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "crossTableFinal" && (
        <div>
          <table border={1} cellPadding={4}>
            <thead>
              <tr>
                <th>Rank</th>
                <th>No.</th>
                <th>Name</th>
                <th>Max Rating</th>
                {Array.from({ length: roundCount }, (_, i) => (
                  <th key={i + 1}>R{i + 1}</th>
                ))}
                <th>PTS</th>
                <th>DE</th>
                <th>BH</th>
                <th>BH_C1</th>
                <th>SB</th>
                <th>AOB</th>
                <th>WIN</th>
                <th>LOT</th>
              </tr>
            </thead>
            <tbody>
              {finalCT.map((row, idx) => {
                const tb = crossTableRanking[idx]
                const player = getPlayer(tb.TPN)
                return (
                  <tr key={tb.TPN}>
                    <td>{row.id}</td>
                    <td>{player.TPN}</td>
                    <td>{player.name}</td>
                    <td>{maxRating(player)}</td>
                    {Array.from({ length: roundCount }, (_, i) => (
                      <td key={i + 1}>{formatCrossTableCell(row, i)}</td>
                    ))}
                    <td>
                      <b>{tb.PTS}</b>
                    </td>
                    <td>{tb.DE}</td>
                    <td>{tb.BH}</td>
                    <td>{tb.BH_C1}</td>
                    <td>{tb.SB}</td>
                    <td>{tb.AOB}</td>
                    <td>{tb.WIN}</td>
                    <td>{tb.LOT}</td>
                  </tr>
                )
              })}
              {finalCT.length === 0 && (
                <tr>
                  <td colSpan={12 + roundCount}>No players yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
