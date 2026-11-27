export type TaskKind = 'calc' | 'classify' | 'checklist' | 'graph'
export type TaskSummary = { id: string; title: string; kind: TaskKind; difficulty: string; done: boolean; attempts: number }
export type LectureView = {
  id: string
  number: number
  title: string
  quizTotal: number
  quizCorrect: number
  tasks: TaskSummary[]
}
export type SectionView = { id: string; course: string; title: string; notes: string; lectures: LectureView[] }

export type QuestionView = { id: string; prompt: string; options: string[]; answered: boolean; correct: boolean }
export type QuizView = { section: string; lecture: string; lectureTitle: string; questions: QuestionView[] }
export type AnswerResult = { correct: boolean; correctIndex: number; explanation: string }

export type TaskView = {
  section: string
  lecture: string
  lectureTitle: string
  id: string
  title: string
  kind: TaskKind
  difficulty: string
  statement: string
  hints: string[]
  parts: { id: string; label: string; unit: string }[]
  categories: string[]
  items: { id: string; text: string }[]
  passMark: number
  components: { id: string; label: string }[]
  done: boolean
}

/** A diagram: nodes are instances of components, edges are directed. */
export type Diagram = {
  nodes: { id: string; type: string; label: string }[]
  edges: { from: string; to: string }[]
}
/** Answers are keyed by part id (calc), or item id (classify: the category; checklist: "true" when ticked). */
export type Answers = Record<string, string>
export type CheckResponse = {
  passed: boolean
  items: { id: string; description: string; passed: boolean; detail: string }[]
}
export type SolutionView = { explanation: string; answers: Answers; graph: Diagram | null }

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (body?.message) message = body.message
      else if (body?.error) message = body.error
    } catch {
      /* no JSON body */
    }
    throw new Error(message)
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

const enc = encodeURIComponent

export const api = {
  overview: () => request<SectionView[]>('/api/arch/overview'),
  quiz: (s: string, l: string) => request<QuizView>(`/api/arch/quiz/${enc(s)}/${enc(l)}`),
  answer: (s: string, l: string, q: string, choice: number) =>
    request<AnswerResult>(`/api/arch/quiz/${enc(s)}/${enc(l)}/${enc(q)}/answer`, {
      method: 'POST',
      body: JSON.stringify({ choice }),
    }),
  task: (s: string, l: string, t: string) => request<TaskView>(`/api/arch/tasks/${enc(s)}/${enc(l)}/${enc(t)}`),
  submit: (s: string, l: string, t: string, answers: Answers, graph?: Diagram) =>
    request<CheckResponse>(`/api/arch/tasks/${enc(s)}/${enc(l)}/${enc(t)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, graph }),
    }),
  solution: (s: string, l: string, t: string) =>
    request<SolutionView>(`/api/arch/tasks/${enc(s)}/${enc(l)}/${enc(t)}/solution`),
}
