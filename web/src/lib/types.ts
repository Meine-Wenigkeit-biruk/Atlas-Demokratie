export type GovLevel = 'eu' | 'bund' | 'land' | 'kommune' | 'schule'
export type ProposalLevel = 'schule' | 'kommune' | 'land' | 'bund'

export interface Team {
  id: number
  nickname: string
  avatar: string
  color: string
  xp: number
}

export interface ClassInfo {
  id: number
  name: string
  join_code: string
  school: string
  unlock_all: boolean
  level5_open: boolean
}

export interface BadgeInfo {
  code: string
  title: string
  description: string
  icon: string | null
}

export interface LevelProgress {
  level: number
  key: string
  title: string
  subtitle: string
  answered: number
  correct: number
  passed: boolean
  unlocked: boolean
}

export interface Progress {
  levels: LevelProgress[]
  xp: number
  rank: number
  xp_in_rank: number
  xp_per_rank: number
  badges: BadgeInfo[]
}

export interface Me {
  team: Team
  classroom: ClassInfo
  progress: Progress
}

export interface Tile {
  id: number
  code: string
  name: string
  kind: string
  x: number
  y: number
  emoji: string | null
  capital: string | null
}

export interface LevelMap {
  level: number
  tiles: Tile[]
  solved: number[]
}

export type QuestionType = 'pick_region' | 'mcq' | 'who_decides'

export interface Question {
  id: number
  level: number
  type: QuestionType
  prompt: string
  options: string[] | { region_ids: number[] }
  difficulty: number
  icon?: string | null
}

export interface AnswerResult {
  correct: boolean
  explanation: string
  correct_answer: { region_ids?: number[]; labels?: string[]; index?: number; label?: string; level?: string }
  points: { base: number; time: number; streak: number; total: number }
  streak: number
  xp: number
  rank: number
  xp_in_rank: number
  new_badges: BadgeInfo[]
  level: { level: number; answered: number; correct: number; passed: boolean }
  newly_unlocked: number[]
}

export type ProposalStatus =
  | 'draft'
  | 'voting'
  | 'rejected_by_class'
  | 'open_for_support'
  | 'submitted'
  | 'in_review'
  | 'accepted'
  | 'declined'

export interface ProposalEvent {
  id: number
  kind: string
  note: string | null
  created_at: string
}

export interface PollInfo {
  id: number
  status: 'open' | 'closed'
  votes_cast: number
  eligible: number
}

export interface PollResult {
  yes: number
  no: number
  abstain: number
  passed: boolean
}

export interface Proposal {
  id: number
  title: string
  problem: string
  wish: string
  status: ProposalStatus
  classroom_id: number
  classroom_name: string
  responsible_level: ProposalLevel | null
  responsible_body: string | null
  competence_id: number | null
  competence_icon: string | null
  quorum: number
  support_count: number
  decision_reason: string | null
  created_at: string
  submitted_at: string | null
  decided_at: string | null
  poll: PollInfo | null
  result: PollResult | null
  my_vote_cast: boolean
  supported_by_my_class: boolean
  is_own_class: boolean
  events?: ProposalEvent[]
}

export interface Idea {
  icon: string
  title: string
  problem: string
  wish: string
  competence_id: number | null
}

export interface LeaderEntry {
  id: number
  nickname: string
  avatar: string
  color: string
  xp: number
  rank: number
}

export interface RecentAnswer {
  id: number
  nickname: string
  avatar: string
  color: string
  correct: boolean
  level: number
  prompt: string
  type: QuestionType
}

export interface Snapshot {
  classroom: ClassInfo
  teams: LeaderEntry[]
  recent: RecentAnswer[]
  proposals: Proposal[]
}

export interface TeacherTeam extends LeaderEntry {
  levels: Record<string, { answered: number; correct: number }>
}

export interface TeacherOverview {
  classroom: ClassInfo
  teams: TeacherTeam[]
  devices: number
  proposals: Proposal[]
}

export interface AvatarCatalog {
  animals: { key: string; emoji: string; name: string }[]
  colors: { key: string; name: string; hex: string }[]
}

export interface ClassPublic extends ClassInfo {
  taken: { avatar: string; color: string }[]
}

export interface AdminTable {
  name: string
  count: number
  columns: string[]
  rows: unknown[][]
}

export interface AdminDump {
  database: string
  server: string
  tables: AdminTable[]
}
