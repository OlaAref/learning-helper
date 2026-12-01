import type {Lesson} from '../types'
import {section2} from './s02'
import {section3} from './s03'

export interface Section {
    id: string
    title: string
    short: string
    lessons: Lesson[]
}

/** Sections of the course that have visual lessons, in course order. */
export const sections: Section[] = [section2, section3]

export const lessons: Lesson[] = sections.flatMap((s) => s.lessons)

export const findLesson = (id: string): Lesson | undefined => lessons.find((l) => l.id === id)

export const sectionOf = (l: Lesson): Section => sections.find((s) => s.lessons.includes(l))!
