// types/eco.ts

export interface EcoStats {
  treesPlanted: number
  orders:       number
  ecoScore:     number
}

export interface GlobalEcoStats {
  totalTins:     number
  totalPlants:   number
  activeGrowers: number
}

export interface LeaderboardEntry {
  rank:        number
  points:      number
  plantsCount: number
  user: {
    name:  string | null
    image: string | null
  }
}

export interface UserRank {
  points: number
  rank:   number | null
}
