import { describe, expect, it } from "vitest";

import type { GraphExpander, Neighbor } from "../../interfaces/graph-expander";
import { SaliencePrioritisedExpansion } from "./salience-prioritised-expansion";

/** Directed adjacency with stated priorities, recording the order in which nodes are expanded. */
class StubExpander implements GraphExpander<string> {
	readonly expanded: string[] = [];

	constructor(
		private readonly links: Readonly<Record<string, readonly string[]>>,
		private readonly priorities: Readonly<Record<string, number>> = {},
	) {}

	getNeighbors(nodeId: string): Promise<Neighbor[]> {
		this.expanded.push(nodeId);
		return Promise.resolve((this.links[nodeId] ?? []).map((targetId) => ({ targetId, relationshipType: "edge" })));
	}

	getDegree(nodeId: string): number {
		return this.calculatePriority(nodeId);
	}

	calculatePriority(nodeId: string): number {
		return this.priorities[nodeId] ?? 1;
	}

	getNode(nodeId: string): Promise<string> {
		return Promise.resolve(nodeId);
	}

	addEdge(): void {
		// The expansion order is all these tests read.
	}
}

const expansionOrder = async (
	expander: StubExpander,
	seeds: string[],
	salience: Record<string, number>,
	frontierOrder?: "global-maximum",
): Promise<string[]> => {
	await new SaliencePrioritisedExpansion(expander, seeds, new Map(Object.entries(salience)), { frontierOrder }).run();
	return expander.expanded;
};

describe("SaliencePrioritisedExpansion order", () => {
	it("expands the more salient node of a frontier first", async () => {
		const expander = new StubExpander({ s: ["dull", "salient"] }, { dull: 1, salient: 5 });
		expect(await expansionOrder(expander, ["s"], { salient: 1 })).toEqual(["s", "salient", "dull"]);
	});

	it("does not let a large degree priority outweigh salience", async () => {
		const expander = new StubExpander({ s: ["dull", "salient"] }, { dull: 1, salient: 5000 });
		expect(await expansionOrder(expander, ["s"], { salient: 1 })).toEqual(["s", "salient", "dull"]);
	});

	it("breaks ties in salience by the lower degree priority", async () => {
		const expander = new StubExpander({ s: ["hub", "leaf"] }, { hub: 9, leaf: 2 });
		expect(await expansionOrder(expander, ["s"], { hub: 3, leaf: 3 })).toEqual(["s", "leaf", "hub"]);
	});

	it("under one shared order, expands the most salient head of any frontier", async () => {
		const expander = new StubExpander({ a: ["a1"], b: ["b1"] });
		expect(await expansionOrder(expander, ["a", "b"], { a: 1, b: 2, b1: 3 }, "global-maximum")).toEqual(["b", "b1", "a", "a1"]);
	});

	it("under one shared order, breaks ties across frontiers by the lower degree priority", async () => {
		const expander = new StubExpander({}, { a: 7, b: 2 });
		expect(await expansionOrder(expander, ["a", "b"], {}, "global-maximum")).toEqual(["b", "a"]);
	});
});
