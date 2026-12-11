import type { TechEnglishMistake } from '../types'

export type Card = {
  score: number | null
  ideal: string
  mistakes: TechEnglishMistake[]
  more: number
  tip: string
  terms: string[]
}

export const MARKER: string
export function prose(text: string): string
export function skipReason(text: string): string | null
export function graderPrompt(rubric: string, message: string, target?: string): { system: string; rules: string; prompt: string }
export function scoreOf(mistakes: { category: string; severity: string }[]): number
export function toCard(raw: unknown, message: string): Card
export function cardText(card: Card, target?: string): string
