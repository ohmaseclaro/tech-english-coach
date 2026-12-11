export type TechEnglishMistake = {
  original: string
  fix: string
  category: string
  severity: string
  why: string
}

export type TechEnglishCard =
  | { status: 'pending'; at: number }
  | {
      status: 'done'
      score: number | null
      ideal: string
      mistakes: TechEnglishMistake[]
      more: number
      tip: string
      terms: string[]
    }

declare module 'claude-code' {
  interface PluginState {
    'tech-english-coach': { card: StateFamily<TechEnglishCard | null> }
  }
}
