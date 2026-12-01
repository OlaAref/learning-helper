import type {Lesson} from '../types';
import {isolation} from './isolation';

/** Sidebar structure. A lesson without `lesson` is listed as "soon". */
export interface SectionEntry {
    id: string;
    title: string;
    lesson?: Lesson;
}

export interface Section {
    title: string;
    entries: SectionEntry[];
}

export const sections: Section[] = [
    {
        title: 'ACID',
        entries: [
            {id: 'atomicity', title: 'Atomicity'},
            {id: 'consistency', title: 'Consistency'},
            {id: 'isolation', title: 'Isolation', lesson: isolation},
            {id: 'durability', title: 'Durability'},
        ],
    },
];

export const lessons: Lesson[] = sections.flatMap((s) => s.entries.flatMap((e) => (e.lesson ? [e.lesson] : [])));

export const findLesson = (id: string): Lesson | undefined => lessons.find((l) => l.id === id);
