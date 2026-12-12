export interface PresetOpening {
  id: string
  name: string
  eco: string
  color: 'white' | 'black'
  pgn: string
}

export const PRESET_OPENINGS: PresetOpening[] = [
  // Play as White
  {
    id: 'preset_italian',
    name: 'Italian Game (Giuoco Piano)',
    eco: 'C50',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. d3 Be7 5. O-O O-O) 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2',
  },
  {
    id: 'preset_london',
    name: 'London System',
    eco: 'D02',
    color: 'white',
    pgn: '1. d4 d5 2. Bf4 Nf6 (2... c5 3. e3 Nc6 4. c3 e6) 3. e3 e6 4. Nf3 Bd6 5. Bg3 O-O 6. Nbd2',
  },
  {
    id: 'preset_queens_gambit',
    name: "Queen's Gambit",
    eco: 'D06',
    color: 'white',
    pgn: '1. d4 d5 2. c4 e6 (2... dxc4 3. e4 e5 4. Nf3 exd4 5. Bxc4) 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 Be7 6. e3',
  },
  {
    id: 'preset_vienna',
    name: 'Vienna Game',
    eco: 'C25',
    color: 'white',
    pgn: '1. e4 e5 2. Nc3 Nc6 (2... Nf6 3. f4 d5 4. fxe5 Nxe4 5. Nf3) 3. Bc4 Nf6 4. d3 Bc5 5. f4 d6',
  },
  {
    id: 'preset_scotch',
    name: 'Scotch Game',
    eco: 'C45',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 (4... Nf6 5. Nxc6 bxc6 6. e5 Qe7) 5. Be3 Qf6 6. c3',
  },
  {
    id: 'preset_ruy_lopez',
    name: 'Ruy Lopez',
    eco: 'C70',
    color: 'white',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 (5... b5 6. Bb3 Be7 7. Re1 O-O) 6. Re1 b5 7. Bb3',
  },

  // Play as Black
  {
    id: 'preset_caro_kann',
    name: 'Caro-Kann Defense',
    eco: 'B12',
    color: 'black',
    pgn: '1. e4 c6 2. d4 d5 3. e5 (3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6) 3... Bf5 4. Nf3 e6 5. Be2 c5',
  },
  {
    id: 'preset_sicilian',
    name: 'Sicilian Defense (Najdorf/Classical)',
    eco: 'B90',
    color: 'black',
    pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 (5... Nc6 6. Bg5 e6 7. Qd2) 6. Be3 e5 7. Nb3',
  },
  {
    id: 'preset_french',
    name: 'French Defense',
    eco: 'C11',
    color: 'black',
    pgn: '1. e4 e6 2. d4 d5 3. Nc3 (3. e5 c5 4. c3 Nc6 5. Nf3 Qb6) 3... Nf6 4. Bg5 Be7 5. e5 Nfd7 6. Bxe7 Qxe7',
  },
  {
    id: 'preset_kings_indian',
    name: "King's Indian Defense",
    eco: 'E62',
    color: 'black',
    pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 (4. Nf3 O-O 5. g3 d6 6. Bg2 Nc6) 4... d6 5. Nf3 O-O 6. Be2 e5',
  },
  {
    id: 'preset_scandinavian',
    name: 'Scandinavian Defense',
    eco: 'B01',
    color: 'black',
    pgn: '1. e4 d5 2. exd5 Qxd5 (2... Nf6 3. d4 Nxd5 4. c4 Nb6 5. Nf3) 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 Bf5',
  },
  {
    id: 'preset_slav',
    name: 'Slav Defense',
    eco: 'D15',
    color: 'black',
    pgn: '1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 (4. e3 Bf5 5. Nc3 e6 6. Nh4 Bg6) 4... dxc4 5. a4 Bf5 6. e3 e6',
  },
]
