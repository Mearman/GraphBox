import { describe, expect, it } from "vitest";

import { CrossSeedAffinityExpansion } from "../../experiments/baselines/cross-seed-affinity";
import { DegreeSurpriseExpansion } from "../../experiments/baselines/degree-surprise";
import type { GraphExpander, Neighbor } from "../../interfaces/graph-expander";
import { DegreePrioritisedExpansion } from "./degree-prioritised-expansion";
import { EntropyGuidedExpansion } from "./entropy-guided-expansion";
import type { FrontierOrder } from "./frontier-order";
import { HeterogeneityAwareExpansion } from "./heterogeneity-aware-expansion";
import { IntelligentDelayedTermination } from "./intelligent-delayed-termination";
import { MultiFrontierAdaptiveExpansion } from "./multi-frontier-adaptive-expansion";
import {
	CoverageThresholdStrategy,
	FullPairwiseStrategy,
	MinimalPathsStrategy,
	OverlapBasedExpansion,
	PhysicalMeetingStrategy,
} from "./overlap-based";
import { PathPreservingExpansion } from "./path-preserving-expansion";
import { PriorityQueue } from "./priority-queue";
import { RetrospectiveSalienceExpansion } from "./retrospective-salience-expansion";
import { SaliencePrioritisedExpansion } from "./salience-prioritised-expansion";

/** Undirected graph that records the order in which nodes are expanded. */
class RecordingExpander implements GraphExpander<string> {
	readonly expanded: string[] = [];
	/** Sources of the edges added, in order. Unlike `getNeighbors`, which some priorities also call, only an expansion adds an edge. */
	readonly edgeSources: string[] = [];
	private readonly adjacency = new Map<string, Set<string>>();

	constructor(links: ReadonlyArray<readonly [string, string]>) {
		for (const [a, b] of links) {
			this.neighboursOf(a).add(b);
			this.neighboursOf(b).add(a);
		}
	}

	private neighboursOf(id: string): Set<string> {
		const found = this.adjacency.get(id) ?? new Set<string>();
		this.adjacency.set(id, found);
		return found;
	}

	getNeighbors(nodeId: string): Promise<Neighbor[]> {
		this.expanded.push(nodeId);
		return Promise.resolve([...this.neighboursOf(nodeId)].map((targetId) => ({ targetId, relationshipType: "edge" })));
	}

	getDegree(nodeId: string): number {
		return this.neighboursOf(nodeId).size;
	}

	calculatePriority(nodeId: string): number {
		return this.getDegree(nodeId);
	}

	getNode(nodeId: string): Promise<string> {
		return Promise.resolve(nodeId);
	}

	addEdge(source: string): void {
		if (this.edgeSources.at(-1) !== source) this.edgeSources.push(source);
	}
}

/** A seed "a0" at the end of a chain of low-degree nodes, and a hub seed "h" with many leaves. */
const hubAndChain = (): RecordingExpander =>
	new RecordingExpander([
		...Array.from({ length: 6 }, (_, index): [string, string] => [`a${index}`, `a${index + 1}`]),
		...Array.from({ length: 6 }, (_, index): [string, string] => ["h", `leaf${index}`]),
	]);

type Run = (expander: RecordingExpander, seeds: string[], shared: boolean) => { run: () => Promise<unknown> };

const order = (shared: boolean): { frontierOrder: FrontierOrder } => ({ frontierOrder: shared ? "global-minimum" : "in-turn" });

const overlapConfig = () => ({
	overlapDetection: new PhysicalMeetingStrategy(),
	termination: new FullPairwiseStrategy(),
	n1Handling: new CoverageThresholdStrategy(),
	betweenGraph: new MinimalPathsStrategy(),
});

/**
 * Every priority-ordered multi-seed expansion, under its default order or its previous rule.
 * @param x
 * @param s
 * @param shared
 */
const METHODS: ReadonlyArray<readonly [string, Run]> = [
	["DegreePrioritisedExpansion", (x, s, shared) => new DegreePrioritisedExpansion(x, s, undefined, Infinity, order(shared))],
	["EntropyGuidedExpansion", (x, s, shared) => new EntropyGuidedExpansion(x, s, order(shared))],
	["HeterogeneityAwareExpansion", (x, s, shared) => new HeterogeneityAwareExpansion(x, s, order(shared))],
	["IntelligentDelayedTermination", (x, s, shared) => new IntelligentDelayedTermination(x, s, order(shared))],
	["MultiFrontierAdaptiveExpansion", (x, s, shared) => new MultiFrontierAdaptiveExpansion(x, s, order(shared))],
	["OverlapBasedExpansion", (x, s, shared) => new OverlapBasedExpansion(x, s, { ...overlapConfig(), ...order(shared) })],
	["PathPreservingExpansion", (x, s, shared) => new PathPreservingExpansion(x, s, order(shared))],
	["RetrospectiveSalienceExpansion", (x, s, shared) => new RetrospectiveSalienceExpansion(x, s, order(shared))],
	["SaliencePrioritisedExpansion", (x, s, shared) => new SaliencePrioritisedExpansion(x, s, new Map(), { frontierOrder: shared ? "global-maximum" : "in-turn" })],
	["CrossSeedAffinityExpansion", (x, s, shared) => new CrossSeedAffinityExpansion(x, s, { frontierOrder: shared ? "sequential" : "in-turn" })],
	["DegreeSurpriseExpansion", (x, s, shared) => new DegreeSurpriseExpansion(x, s, { frontierOrder: shared ? "sequential" : "in-turn" })],
];

describe("frontier order", () => {
	it.each(METHODS)("%s takes the seed frontiers in turn by default", async (_name, create) => {
		const expander = hubAndChain();
		await create(expander, ["a0", "h"], false).run();
		expect(expander.edgeSources.slice(0, 2)).toEqual(["a0", "h"]);
	});

	it("can still use one shared queue, under which the hub seed waits for the whole chain", async () => {
		const expander = hubAndChain();
		await new DegreePrioritisedExpansion(expander, ["a0", "h"], undefined, Infinity, { frontierOrder: "global-minimum" }).run();
		expect(expander.expanded.indexOf("h")).toBeGreaterThan(expander.expanded.indexOf("a5"));
	});

	it("expands every seed under a node limit", async () => {
		const expander = hubAndChain();
		await new DegreePrioritisedExpansion(expander, ["a0", "h"], 4).run();
		expect(expander.expanded).toContain("h");
	});

	it("skips a frontier with nothing left", async () => {
		const expander = new RecordingExpander([["a0", "a1"], ["b0", "b1"], ["b1", "b2"], ["b2", "b3"]]);
		await new DegreePrioritisedExpansion(expander, ["a0", "b0"]).run();
		expect(expander.expanded).toEqual(["a0", "b0", "a1", "b1", "b2", "b3"]);
	});

	it("pops equal priorities in insertion order", () => {
		const queue = new PriorityQueue<string>();
		const items = ["a", "b", "c", "d", "e", "f"];
		for (const item of items) queue.push(item, 1);
		expect(items.map(() => queue.pop())).toEqual(items);
	});
});
