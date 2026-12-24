import { describe, expect, it } from "vitest";

import type { GraphExpander } from "../../interfaces/graph-expander";
import { PathPreservingExpansion } from "./path-preserving-expansion";

/**
 * An undirected expander that records the source of every edge added, in order.
 *
 * @param edges - Undirected edges as pairs of node ids
 */
const createExpander = (edges: ReadonlyArray<readonly [string, string]>): { expander: GraphExpander<unknown>; expandedFrom: string[] } => {
	const adjacency = new Map<string, string[]>();
	for (const [a, b] of edges) {
		adjacency.set(a, [...(adjacency.get(a) ?? []), b]);
		adjacency.set(b, [...(adjacency.get(b) ?? []), a]);
	}
	const expandedFrom: string[] = [];
	const degree = (nodeId: string): number => adjacency.get(nodeId)?.length ?? 0;
	return {
		expandedFrom,
		expander: {
			getNeighbors: async (nodeId) => (adjacency.get(nodeId) ?? []).map((targetId) => ({ targetId, relationshipType: "edge" })),
			getDegree: degree,
			calculatePriority: degree,
			getNode: async (nodeId) => ({ id: nodeId }),
			addEdge: (source) => {
				expandedFrom.push(source);
			},
		},
	};
};

describe("PathPreservingExpansion priority", () => {
	it("should divide degree by one plus the neighbours other frontiers have visited", async () => {
		// x (degree 4) has three neighbours in the frontier of b, so its priority is 4 / 4 = 1; y (degree 2) stays at 2.
		const { expander, expandedFrom } = createExpander([
			["b", "n1"],
			["b", "n2"],
			["b", "n3"],
			["a", "x"],
			["a", "y"],
			["x", "n1"],
			["x", "n2"],
			["x", "n3"],
			["y", "z"],
		]);

		await new PathPreservingExpansion(expander, ["b", "a"]).run();

		expect(expandedFrom.find((source) => source === "x" || source === "y")).toBe("x");
	});
});
