import type {Player} from '../../shared/visual/player'
import type {AnimatedDiagram} from '../types'
import {ChartStage} from './chart'
import {SequenceStage} from './sequence'
import {SortStage} from './sort'
import {TopologyStage} from './topology'

export interface Stage {
    /** Draw the story as it stands after `from` events, then animate events [from, to). */
    play(from: number, to: number): Promise<void>
}

export function createStage(host: HTMLElement, d: AnimatedDiagram, p: Player): Stage {
    switch (d.kind) {
        case 'topology':
            return new TopologyStage(host, d.story, p)
        case 'sequence':
            return new SequenceStage(host, d.story, p)
        case 'sort':
            return new SortStage(host, d.story, p)
        case 'chart':
            return new ChartStage(host, d.story, p)
    }
}
