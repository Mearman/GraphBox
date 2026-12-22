/**
 * How a multi-seed expansion chooses which seed frontier expands next.
 */

import type { PriorityQueue } from "./priority-queue";

/**
 * - `"in-turn"`: seed frontiers take turns in seed order, a frontier with nothing left being skipped, and each expands its own lowest-priority node, ties by the order queued.
 * - `"global-minimum"`: the frontier holding the lowest priority of any queue expands next, ties by seed order. A seed whose nodes never rank lowest may never be expanded.
 */
export type FrontierOrder = "in-turn" | "global-minimum";

/** Options shared by the multi-seed expansions. */
export interface FrontierOrderOptions {
	/** How the next frontier is chosen (default `"in-turn"`). */
	frontierOrder?: FrontierOrder;
}

/**
 * Selector that takes the frontiers in turn.
 *
 * @param count - Number of frontiers
 * @param hasNodes - Whether frontier `index` has anything left to expand
 * @returns A function giving the index of the next frontier with nodes, or -1 if none has any
 */
export const takeTurns = (count: () => number, hasNodes: (index: number) => boolean): (() => number) => {
	let turn = 0;
	return () => {
		const n = count();
		for (let offset = 0; offset < n; offset++) {
			const index = (turn + offset) % n;
			if (hasNodes(index)) {
				turn = (index + 1) % n;
				return index;
			}
		}
		return -1;
	};
};

/**
 * Selector of the frontier whose head leaves first across all queues: lowest priority, then lowest tie-break.
 *
 * @param frontiers - The frontiers, in seed order; full ties go to the earlier seed
 * @returns A function giving the chosen index, or -1 if every queue is empty
 */
export const takeBestHead = (
	frontiers: ReadonlyArray<{ frontier: PriorityQueue<string> }>,
): (() => number) => () => {
	let best: { index: number; priority: number; tieBreak: number } | undefined;
	for (const [index, { frontier }] of frontiers.entries()) {
		if (frontier.length === 0) continue;
		const priority = frontier.peekPriority();
		const tieBreak = frontier.peekTieBreak();
		if (!best || (priority - best.priority || tieBreak - best.tieBreak) < 0) {
			best = { index, priority, tieBreak };
		}
	}
	return best?.index ?? -1;
};

/**
 * The selector for a priority-queue expansion under `order`.
 *
 * @param frontiers - The frontiers, in seed order
 * @param order - How to choose between them
 * @returns A function giving the index of the next frontier to expand, or -1 if all are empty
 */
export const frontierSelector = (
	frontiers: ReadonlyArray<{ frontier: PriorityQueue<string> }>,
	order: FrontierOrder = "in-turn",
): (() => number) =>
	order === "in-turn"
		? takeTurns(() => frontiers.length, (index) => frontiers[index].frontier.length > 0)
		: takeBestHead(frontiers);
