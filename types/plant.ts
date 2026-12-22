// types/plant.ts

export type PlantStage = "SEEDED" | "SPROUT" | "GROWING" | "MATURE"

export interface GrowthLog {
  id:        string
  plantId:   string
  userId:    string
  note:      string | null
  image:     string | null
  createdAt: string
}

export interface Reminder {
  id:        string
  userId:    string
  plantId:   string
  time:      string
  createdAt: string
  plant?: {
    id:       string
    seedType: string
    stage:    PlantStage
    qrCode:   string
  }
}

export interface Plant {
  id:        string
  userId:    string
  productId: string | null
  seedType:  string
  qrCode:    string
  stage:     PlantStage
  createdAt: string
  product: {
    id:       string
    name:     string
    slug:     string
    seedType: string
  } | null
  growthLogs: GrowthLog[]
  reminders?: Reminder[]
}

export interface PublicPlantScan {
  seedType: string
  stage: PlantStage
  product: { name: string } | null
}

export interface PlantSummary {
  id:        string
  seedType:  string
  stage:     PlantStage
  qrCode:    string
  createdAt: string
}

export interface RegisterPlantInput {
  qrCode: string
}

export interface AddGrowthLogInput {
  plantId: string
  note?:   string | null
  image?:  string | null
}

export interface SetReminderInput {
  plantId: string
  time:    string  // ISO date string
}

export type QRScanResponse =
  | { plant: Plant, isOwner: true }
  | { plant: PublicPlantScan, isOwner: false, tin?: never }
  | { plant: null, isOwner: false, tin: { seedType: string, product: { name: string } } }
