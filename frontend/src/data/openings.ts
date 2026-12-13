export interface OpeningTheory {
  idea: string
  plans: string[]
}

export interface PresetOpening {
  id: string
  name: string
  eco: string
  color: 'white' | 'black'
  pgn: string
  theory: OpeningTheory
}

export const PRESET_OPENINGS: PresetOpening[] = [
  // Play as White
  {
    id: 'preset_italian',
    name: 'Italian Game (Giuoco Piano)',
    eco: 'C50',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. d3 Be7 5. O-O O-O) 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2',
    theory: {
      idea: 'Develop rapidly toward f7 and build a classical pawn center with c3 and d4 while keeping the light-squared bishop active on the a2-g8 diagonal.',
      plans: [
        'Support d4 with c2-c3 or play d3 and maneuver Nb1-d2-f1-g3 in slower Giuoco Pianissimo lines.',
        'Target the sensitive f7 square and dark squares on the kingside once castled.',
        'Drop the c4-bishop back to b3/c2 if challenged by ...Na5 or ...d5.',
      ],
    },
  },
  {
    id: 'preset_london',
    name: 'London System',
    eco: 'D02',
    color: 'white',
    pgn: '1. d4 d5 2. Bf4 Nf6 (2... c5 3. e3 Nc6 4. c3 e6) 3. e3 e6 4. Nf3 Bd6 5. Bg3 O-O 6. Nbd2',
    theory: {
      idea: 'Establish a resilient dark-square pyramid (d4, e3, c3) with the bishop outside the pawn chain on f4/g3, aiming for harmonious development and e5 outpost control.',
      plans: [
        'Anchor the e5 square with Nf3, Bd3, and Nbd2 while keeping c2-c3 ready against ...c5 or ...Qb6.',
        'Retreat Bf4 to g3 after ...Bd6 so ...Bxg3 opens the h-file toward Black’s castled king.',
        'Expand on the kingside with Ne5, f4, or h4-h5 if Black plays passively.',
      ],
    },
  },
  {
    id: 'preset_queens_gambit',
    name: "Queen's Gambit",
    eco: 'D06',
    color: 'white',
    pgn: '1. d4 d5 2. c4 e6 (2... dxc4 3. e4 e5 4. Nf3 exd4 5. Bxc4) 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 Be7 6. e3',
    theory: {
      idea: 'Use the c4 flank pawn to undermine Black’s d5 stronghold, gaining central space, open lines on the queenside, and an e4 break or minority attack.',
      plans: [
        'Pressure d5 immediately with Nc3, Bg5, Qb3, and cxd5 to fight for central superiority.',
        'In Carlsbad structures (after cxd5 exd5), launch a queenside minority attack with b4-b5 to create a backward c6 pawn.',
        'Prepare an e3-e4 central advance after completing kingside castling and placing rooks on c1 and e1.',
      ],
    },
  },
  {
    id: 'preset_vienna',
    name: 'Vienna Game',
    eco: 'C25',
    color: 'white',
    pgn: '1. e4 e5 2. Nc3 Nc6 (2... Nf6 3. f4 d5 4. fxe5 Nxe4 5. Nf3) 3. Bc4 Nf6 4. d3 Bc5 5. f4 d6',
    theory: {
      idea: 'Hold back Nf3 on move two so White can strike quickly on the kingside with f2-f4 while controlling the d5 and e4 central squares with Nc3 and Bc4.',
      plans: [
        'Play f2-f4 (often after d3 and Bc4) to open the f-file for the rook after kingside castling.',
        'Answer an early ...Nf6 with Bc4 and d3, or challenge the center immediately if Black plays ...Bc5.',
        'Jump a knight to a4 to eliminate Black’s strong c5 bishop or clamp down on d5 with Nd5.',
      ],
    },
  },
  {
    id: 'preset_scotch',
    name: 'Scotch Game',
    eco: 'C45',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 (4... Nf6 5. Nxc6 bxc6 6. e5 Qe7) 5. Be3 Qf6 6. c3',
    theory: {
      idea: 'Challenge Black’s e5 pawn immediately on move three with d4, seizing open central files and active piece play at the cost of allowing early simplification.',
      plans: [
        'Use the e4 space advantage and unblocked central diagonals for rapid piece coordination (Be3, c3, Qd2, O-O-O or O-O).',
        'Reinforce the d4 knight with c2-c3 or exchange on c6 to saddle Black with doubled c-pawns.',
        'Push f2-f4 in middlegame structures to seize kingside attacking chances and open the f-file.',
      ],
    },
  },
  {
    id: 'preset_ruy_lopez',
    name: 'Ruy Lopez',
    eco: 'C70',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 (5... b5 6. Bb3 Be7 7. Re1 O-O) 6. Re1 b5 7. Bb3',
    theory: {
      idea: 'Apply long-term pressure against Black’s e5 pawn by targeting its c6 defender, then construct a broad center with c3, d4, and a classic Nb1-d2-f1-g3 maneuver.',
      plans: [
        'Preserve the light-squared bishop via a4-b3-c2 after ...a6 and ...b5, keeping eyes on d5 and f7.',
        'Defend e4 with Re1 so White can play c3 and d4 without losing the center.',
        'Route Nb1-d2-f1-g3 (or e3) to build pressure on Black’s kingside.',
      ],
    },
  },

  // Play as Black
  {
    id: 'preset_caro_kann',
    name: 'Caro-Kann Defense',
    eco: 'B12',
    color: 'black',
    pgn: '1. e4 c6 2. d4 d5 3. e5 (3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6) 3... Bf5 4. Nf3 e6 5. Be2 c5',
    theory: {
      idea: 'Prepare ...d5 with 1...c6 so Black develops the light-squared bishop cleanly to f5/g4 outside the pawn chain and fights for a rock-solid endgame structure.',
      plans: [
        'Develop ...Bf5 before playing ...e6 so the bishop never gets trapped behind Black’s own pawns.',
        'Strike at White’s central pawn chain with ...c5 and ...Nc6 (plus ...Qb6 pressing b2 and d4).',
        'Aim for healthy pawn majority play on the queenside in simplified endgames.',
      ],
    },
  },
  {
    id: 'preset_sicilian',
    name: 'Sicilian Defense (Najdorf/Classical)',
    eco: 'B90',
    color: 'black',
    pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 (5... Nc6 6. Bg5 e6 7. Qd2) 6. Be3 e5 7. Nb3',
    theory: {
      idea: 'Trade a flank c-pawn for White’s central d-pawn to create an asymmetrical fight with the half-open c-file and powerful queenside counterplay.',
      plans: [
        'Place rooks on c8 and expand on the queenside with ...a6, ...b5, and ...Bb7/c4 outposts.',
        'Control the d5 and e5 squares dynamically with ...e5 or ...e6/...d5 breaks.',
        'Challenge White’s c3 knight and e4 pawn via ...Nc6-a5-c4 or ...Qc7 and ...Be6.',
      ],
    },
  },
  {
    id: 'preset_french',
    name: 'French Defense',
    eco: 'C11',
    color: 'black',
    pgn: '1. e4 e6 2. d4 d5 3. Nc3 (3. e5 c5 4. c3 Nc6 5. Nf3 Qb6) 3... Nf6 4. Bg5 Be7 5. e5 Nfd7 6. Bxe7 Qxe7',
    theory: {
      idea: 'Build a resilient pawn chain on d5 and e6, provoking White to overextend e4-e5 and then attacking the base (d4) and head (e5) of that chain.',
      plans: [
        'Pressure d4 relentlessly with ...c5, ...Nc6, and ...Qb6.',
        'Attack the tip of White’s center with ...f6 (especially after short castling) to open the f-file.',
        'Solve the light-squared c8 bishop via ...b6/...Ba6 to trade off White’s good bishop, or reposition via ...Bd7-e8.',
      ],
    },
  },
  {
    id: 'preset_kings_indian',
    name: "King's Indian Defense",
    eco: 'E62',
    color: 'black',
    pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 (4. Nf3 O-O 5. g3 d6 6. Bg2 Nc6) 4... d6 5. Nf3 O-O 6. Be2 e5',
    theory: {
      idea: 'Concede early central territory to White, fianchetto the dark-squared bishop on g7, castle fast, and launch an explosive kingside attack once the center closes.',
      plans: [
        'Strike the center with ...e5 (after O-O) or ...c5 depending on White’s setup.',
        'If White closes with d4-d5, regroup ...Ne8/h5 and break with ...f5-f4 followed by ...g5-g4.',
        'Use the g7 bishop as a laser on the h8-a1 diagonal or transfer it toward f8/h6 when needed.',
      ],
    },
  },
  {
    id: 'preset_scandinavian',
    name: 'Scandinavian Defense',
    eco: 'B01',
    color: 'black',
    pgn: '1. e4 d5 2. exd5 Qxd5 (2... Nf6 3. d4 Nxd5 4. c4 Nb6 5. Nf3) 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 Bf5',
    theory: {
      idea: 'Immediately eliminate White’s e4 pawn on move one, creating an open central structure where Black secures ...c6/...e6 stability and fast minor-piece harmony.',
      plans: [
        'Retreat Qa5-c7 safely while setting up a rock-solid Caro-style light-square shield (...c6, ...e6, ...Bf5/g4).',
        'Develop quickly and castle either queenside (...O-O-O) for sharp piece play or kingside for solidity.',
        'Target White’s d4 pawn and keep the d5 square clear for Black’s pieces.',
      ],
    },
  },
  {
    id: 'preset_slav',
    name: 'Slav Defense',
    eco: 'D15',
    color: 'black',
    pgn: '1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 (4. e3 Bf5 5. Nc3 e6 6. Nh4 Bg6) 4... dxc4 5. a4 Bf5 6. e3 e6',
    theory: {
      idea: 'Support d5 with ...c6 rather than ...e6 so Black keeps the c8-h3 diagonal open for the light-squared bishop before locking in a solid central triangle.',
      plans: [
        'Bring the c8 bishop out to f5 or g4 before sealing the position with ...e6.',
        'Watch for timely ...dxc4 captures followed by ...b5 or ...Bb4 when White neglects c4.',
        'Break cleanly in the center with ...c5 or ...e5 once development and castling are complete.',
      ],
    },
  },
]

export function findOpeningTheory(eco?: string | null, openingName?: string | null): PresetOpening | null {
  const normName = (openingName || '').toLowerCase()
  const normEco = (eco || '').trim().toUpperCase()
  if (!normName && !normEco) return null

  // 1. Match by keyword in opening name first (most accurate for sub-variations)
  const nameHints: Array<{ keywords: string[]; id: string }> = [
    { keywords: ['italian', 'giuoco piano', 'evans gambit'], id: 'preset_italian' },
    { keywords: ['london'], id: 'preset_london' },
    { keywords: ["queen's gambit", 'queens gambit', 'qgd', 'qga'], id: 'preset_queens_gambit' },
    { keywords: ['vienna'], id: 'preset_vienna' },
    { keywords: ['scotch'], id: 'preset_scotch' },
    { keywords: ['ruy lopez', 'spanish'], id: 'preset_ruy_lopez' },
    { keywords: ['caro-kann', 'caro kann'], id: 'preset_caro_kann' },
    { keywords: ['sicilian'], id: 'preset_sicilian' },
    { keywords: ['french'], id: 'preset_french' },
    { keywords: ["king's indian", 'kings indian'], id: 'preset_kings_indian' },
    { keywords: ['scandinavian'], id: 'preset_scandinavian' },
    { keywords: ['slav', 'semi-slav'], id: 'preset_slav' },
  ]
  for (const hint of nameHints) {
    if (hint.keywords.some((kw) => normName.includes(kw))) {
      return PRESET_OPENINGS.find((o) => o.id === hint.id) ?? null
    }
  }

  // 2. Fallback by ECO code family
  if (normEco) {
    const exact = PRESET_OPENINGS.find((o) => o.eco.toUpperCase() === normEco)
    if (exact) return exact
    if (normEco.startsWith('B1')) return PRESET_OPENINGS.find((o) => o.id === 'preset_caro_kann') ?? null
    if (normEco >= 'B20' && normEco <= 'B99') return PRESET_OPENINGS.find((o) => o.id === 'preset_sicilian') ?? null
    if (normEco === 'B01') return PRESET_OPENINGS.find((o) => o.id === 'preset_scandinavian') ?? null
    if (normEco >= 'C00' && normEco <= 'C19') return PRESET_OPENINGS.find((o) => o.id === 'preset_french') ?? null
    if (normEco >= 'C25' && normEco <= 'C29') return PRESET_OPENINGS.find((o) => o.id === 'preset_vienna') ?? null
    if (normEco === 'C45') return PRESET_OPENINGS.find((o) => o.id === 'preset_scotch') ?? null
    if (normEco >= 'C50' && normEco <= 'C59') return PRESET_OPENINGS.find((o) => o.id === 'preset_italian') ?? null
    if (normEco >= 'C60' && normEco <= 'C99') return PRESET_OPENINGS.find((o) => o.id === 'preset_ruy_lopez') ?? null
    if (normEco >= 'D10' && normEco <= 'D19') return PRESET_OPENINGS.find((o) => o.id === 'preset_slav') ?? null
    if (normEco >= 'D06' && normEco <= 'D69') return PRESET_OPENINGS.find((o) => o.id === 'preset_queens_gambit') ?? null
    if (normEco >= 'E60' && normEco <= 'E99') return PRESET_OPENINGS.find((o) => o.id === 'preset_kings_indian') ?? null
  }

  return null
}
