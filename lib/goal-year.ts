// Utilitários para o campo "ano" das metas

export const MIN_GOAL_YEAR = 2000
export const MAX_GOAL_YEAR = 2100

export function getCurrentYear(): number {
  return new Date().getFullYear()
}

/** Anos oferecidos no cadastro: ano atual + próximos 2 (inclui o ano da meta, se for outro). */
export function getGoalYearOptions(extraYear?: number | null): number[] {
  const current = getCurrentYear()
  const years = new Set([current, current + 1, current + 2])
  if (extraYear) years.add(extraYear)
  return Array.from(years).sort((a, b) => a - b)
}

export function parseGoalYear(value: unknown): number | null {
  const year = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10)
  if (!Number.isInteger(year) || year < MIN_GOAL_YEAR || year > MAX_GOAL_YEAR) return null
  return year
}

/**
 * Ano efetivo de uma meta: usa o campo `year` quando existe;
 * metas antigas (sem `year`) caem no ano do prazo ou, sem prazo, no ano de criação.
 */
export function resolveGoalYear(goal: { year?: unknown; deadline?: string | null; createdAt?: string }): number | null {
  const explicit = parseGoalYear(goal.year)
  if (explicit) return explicit
  if (goal.deadline) return new Date(goal.deadline).getFullYear()
  if (goal.createdAt) return new Date(goal.createdAt).getFullYear()
  return null
}

/** Limites do campo de prazo (input date) para o ano escolhido. */
export function getDeadlineBounds(year: number, notBeforeToday = false) {
  const today = new Date().toISOString().split('T')[0]
  const start = `${year}-01-01`
  return {
    min: notBeforeToday && today > start ? today : start,
    max: `${year}-12-31`,
  }
}

export function isDeadlineInYear(deadline: string, year: number): boolean {
  return deadline.slice(0, 4) === String(year)
}
