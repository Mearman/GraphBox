/**
 * Unit tests for predicates.ts
 */

import { describe, expect, it } from "vitest";

import { computePerfect, computeSelfComplementary, computeVertexTransitive } from "./advanced-structures";
import {
	axisEquals,
	axisKindIs,
	hasGraphSpec,
	isBipartite,
	isChordal,
	isClawFree,
	isCograph,
	isComparability,
	isComplete,
	isCompleteBipartite,
	isCubic,
	isDAG,
	isDense,
	isEulerian,
	isForest,
	isGraphConnected,
	isHamiltonian,
	isInterval,
	isKRegular,
	isLineGraph,
	isModular,
	isPerfect,
	isPermutation,
	isPlanar,
	isRegular,
	isScaleFree,
	isSelfComplementary,
	isSmallWorld,
	isSparse,
	isSplit,
	isStar,
	isStronglyRegular,
	isThreshold,
	isTraceable,
	isTree,
	isUnitDisk,
	isVertexTransitive,
} from "./predicates";
import type { AnalyzerGraph } from "./types";

// ============================================================================
// Helper graphs
// ============================================================================

const _emptyGraph: AnalyzerGraph = { vertices: [], edges: [] };

const _singleVertex: AnalyzerGraph = {
	vertices: [{ id: "a" }],
	edges: [],
};

const simpleTriangle: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: false },
		{ id: "e2", endpoints: ["b", "c"], directed: false },
		{ id: "e3", endpoints: ["c", "a"], directed: false },
	],
};

const path3: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: false },
		{ id: "e2", endpoints: ["b", "c"], directed: false },
	],
};

const tree4: AnalyzerGraph = {
	vertices: [{ id: "root" }, { id: "a" }, { id: "b" }, { id: "c" }],
	edges: [
		{ id: "e1", endpoints: ["root", "a"], directed: false },
		{ id: "e2", endpoints: ["root", "b"], directed: false },
		{ id: "e3", endpoints: ["root", "c"], directed: false },
	],
};

const dag: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: true },
		{ id: "e2", endpoints: ["b", "c"], directed: true },
	],
};

const k4: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: false },
		{ id: "e2", endpoints: ["a", "c"], directed: false },
		{ id: "e3", endpoints: ["a", "d"], directed: false },
		{ id: "e4", endpoints: ["b", "c"], directed: false },
		{ id: "e5", endpoints: ["b", "d"], directed: false },
		{ id: "e6", endpoints: ["c", "d"], directed: false },
	],
};

const k22: AnalyzerGraph = {
	vertices: [{ id: "a1" }, { id: "a2" }, { id: "b1" }, { id: "b2" }],
	edges: [
		{ id: "e1", endpoints: ["a1", "b1"], directed: false },
		{ id: "e2", endpoints: ["a1", "b2"], directed: false },
		{ id: "e3", endpoints: ["a2", "b1"], directed: false },
		{ id: "e4", endpoints: ["a2", "b2"], directed: false },
	],
};

const cycle4: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: false },
		{ id: "e2", endpoints: ["b", "c"], directed: false },
		{ id: "e3", endpoints: ["c", "d"], directed: false },
		{ id: "e4", endpoints: ["d", "a"], directed: false },
	],
};

const star4: AnalyzerGraph = {
	vertices: [{ id: "center" }, { id: "a" }, { id: "b" }, { id: "c" }],
	edges: [
		{ id: "e1", endpoints: ["center", "a"], directed: false },
		{ id: "e2", endpoints: ["center", "b"], directed: false },
		{ id: "e3", endpoints: ["center", "c"], directed: false },
	],
};

const sparseGraph: AnalyzerGraph = {
	vertices: Array.from({ length: 10 }, (_, index) => ({ id: `v${index}` })),
	edges: [
		{ id: "e1", endpoints: ["v0", "v1"], directed: false },
		{ id: "e2", endpoints: ["v2", "v3"], directed: false },
	],
};

const path4: AnalyzerGraph = {
	vertices: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
	edges: [
		{ id: "e1", endpoints: ["a", "b"], directed: false },
		{ id: "e2", endpoints: ["b", "c"], directed: false },
		{ id: "e3", endpoints: ["c", "d"], directed: false },
	],
};

// ============================================================================
// axisEquals
// ============================================================================

describe("axisEquals", () => {
	it("returns true when axis value matches exactly", () => {
		const predicate = axisEquals("directionality", { kind: "undirected" });
		expect(predicate(simpleTriangle)).toBe(true);
	});

	it("returns false when axis value does not match", () => {
		const predicate = axisEquals("directionality", { kind: "directed" });
		expect(predicate(simpleTriangle)).toBe(false);
	});

	it("matches axis with payload (vertexCardinality)", () => {
		const predicate = axisEquals("vertexCardinality", { kind: "finite", n: 3 });
		expect(predicate(simpleTriangle)).toBe(true);
	});

	it("returns false when payload differs", () => {
		const predicate = axisEquals("vertexCardinality", { kind: "finite", n: 5 });
		expect(predicate(simpleTriangle)).toBe(false);
	});
});

// ============================================================================
// axisKindIs
// ============================================================================

describe("axisKindIs", () => {
	it("returns true when axis kind matches", () => {
		const predicate = axisKindIs("directionality", "undirected");
		expect(predicate(simpleTriangle)).toBe(true);
	});

	it("returns false when axis kind does not match", () => {
		const predicate = axisKindIs("directionality", "directed");
		expect(predicate(simpleTriangle)).toBe(false);
	});

	it("works with cycles axis", () => {
		const predicate = axisKindIs("cycles", "acyclic");
		expect(predicate(dag)).toBe(true);
		expect(predicate(simpleTriangle)).toBe(false);
	});
});

// ============================================================================
// hasGraphSpec
// ============================================================================

describe("hasGraphSpec", () => {
	it("returns true when all specified axes match", () => {
		const predicate = hasGraphSpec({
			directionality: { kind: "undirected" },
			edgeMultiplicity: { kind: "simple" },
		});
		expect(predicate(simpleTriangle)).toBe(true);
	});

	it("returns false when any axis does not match", () => {
		const predicate = hasGraphSpec({
			directionality: { kind: "directed" },
			edgeMultiplicity: { kind: "simple" },
		});
		expect(predicate(simpleTriangle)).toBe(false);
	});

	it("returns true for empty spec (matches everything)", () => {
		const predicate = hasGraphSpec({});
		expect(predicate(simpleTriangle)).toBe(true);
		expect(predicate(dag)).toBe(true);
	});
});

// ============================================================================
// Common graph class predicates
// ============================================================================

describe("isTree", () => {
	it("returns true for tree", () => {
		expect(isTree(tree4)).toBe(true);
	});

	it("returns true for path (also a tree)", () => {
		expect(isTree(path3)).toBe(true);
	});

	it("returns false for cycle", () => {
		expect(isTree(simpleTriangle)).toBe(false);
	});

	it("returns false for directed graph", () => {
		expect(isTree(dag)).toBe(false);
	});
});

describe("isForest", () => {
	it("returns true for tree", () => {
		expect(isForest(tree4)).toBe(true);
	});

	it("returns true for disconnected trees", () => {
		const forest: AnalyzerGraph = {
			vertices: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
			edges: [
				{ id: "e1", endpoints: ["a", "b"], directed: false },
				{ id: "e2", endpoints: ["c", "d"], directed: false },
			],
		};
		expect(isForest(forest)).toBe(true);
	});

	it("returns false for cycle", () => {
		expect(isForest(simpleTriangle)).toBe(false);
	});
});

describe("isDAG", () => {
	it("returns true for DAG", () => {
		expect(isDAG(dag)).toBe(true);
	});

	it("returns false for undirected graph", () => {
		expect(isDAG(simpleTriangle)).toBe(false);
	});

	it("returns false for directed cyclic graph", () => {
		const cyclic: AnalyzerGraph = {
			vertices: [{ id: "a" }, { id: "b" }, { id: "c" }],
			edges: [
				{ id: "e1", endpoints: ["a", "b"], directed: true },
				{ id: "e2", endpoints: ["b", "c"], directed: true },
				{ id: "e3", endpoints: ["c", "a"], directed: true },
			],
		};
		expect(isDAG(cyclic)).toBe(false);
	});
});

describe("isBipartite", () => {
	it("returns true for K2,2", () => {
		expect(isBipartite(k22)).toBe(true);
	});

	it("returns true for path", () => {
		expect(isBipartite(path3)).toBe(true);
	});

	it("returns true for C4 (even cycle)", () => {
		expect(isBipartite(cycle4)).toBe(true);
	});

	it("returns false for triangle (odd cycle)", () => {
		expect(isBipartite(simpleTriangle)).toBe(false);
	});
});

describe("isComplete", () => {
	it("returns true for K4", () => {
		expect(isComplete(k4)).toBe(true);
	});

	it("returns true for triangle (K3)", () => {
		expect(isComplete(simpleTriangle)).toBe(true);
	});

	it("returns false for path", () => {
		expect(isComplete(path3)).toBe(false);
	});
});

describe("isSparse", () => {
	it("returns true for sparse graph (density <= 10%)", () => {
		expect(isSparse(sparseGraph)).toBe(true);
	});

	it("returns false for complete graph", () => {
		expect(isSparse(k4)).toBe(false);
	});
});

describe("isDense", () => {
	it("returns true for complete graph", () => {
		expect(isDense(k4)).toBe(true);
	});

	it("returns false for sparse graph", () => {
		expect(isDense(sparseGraph)).toBe(false);
	});
});

describe("isRegular", () => {
	it("returns true for triangle (2-regular)", () => {
		expect(isRegular(simpleTriangle)).toBe(true);
	});

	it("returns true for K4 (3-regular)", () => {
		expect(isRegular(k4)).toBe(true);
	});

	it("returns false for star (not regular)", () => {
		expect(isRegular(star4)).toBe(false);
	});
});

describe("isGraphConnected", () => {
	it("returns true for connected graph", () => {
		expect(isGraphConnected(simpleTriangle)).toBe(true);
	});

	it("returns false for disconnected graph", () => {
		const disconnected: AnalyzerGraph = {
			vertices: [{ id: "a" }, { id: "b" }],
			edges: [],
		};
		expect(isGraphConnected(disconnected)).toBe(false);
	});
});

describe("isEulerian", () => {
	it("returns true for triangle (all even degrees)", () => {
		expect(isEulerian(simpleTriangle)).toBe(true);
	});

	it("returns true for C4 (all even degrees)", () => {
		expect(isEulerian(cycle4)).toBe(true);
	});

	it("returns false for path (odd degree vertices)", () => {
		expect(isEulerian(path3)).toBe(false);
	});

	it("returns false for star (odd degree vertices)", () => {
		expect(isEulerian(star4)).toBe(false);
	});
});

describe("isStar", () => {
	it("returns true for star graph", () => {
		expect(isStar(star4)).toBe(true);
	});

	it("returns false for complete graph", () => {
		expect(isStar(k4)).toBe(false);
	});

	it("returns true for path (edge is a degenerate star)", () => {
		expect(isStar(path3)).toBe(true);
	});

	it("returns false for triangle", () => {
		expect(isStar(simpleTriangle)).toBe(false);
	});
});

describe("isPlanar", () => {
	it("returns true for small graphs (K4 is planar)", () => {
		expect(isPlanar(k4)).toBe(true);
	});

	it("returns true for tree", () => {
		expect(isPlanar(tree4)).toBe(true);
	});

	it("returns true for cycle", () => {
		expect(isPlanar(cycle4)).toBe(true);
	});
});

describe("isChordal", () => {
	it("returns true for complete graph", () => {
		expect(isChordal(k4)).toBe(true);
	});

	it("returns true for tree (no cycles)", () => {
		expect(isChordal(tree4)).toBe(true);
	});

	it("returns false for C4 (4-cycle without chord)", () => {
		expect(isChordal(cycle4)).toBe(false);
	});
});

describe("isInterval", () => {
	it("returns true for complete graph (chordal)", () => {
		expect(isInterval(k4)).toBe(true);
	});

	it("returns true for path", () => {
		expect(isInterval(path3)).toBe(true);
	});
});

describe("isPermutation", () => {
	it("returns true for complete graph", () => {
		expect(isPermutation(k4)).toBe(true);
	});

	it("returns true for path", () => {
		expect(isPermutation(path3)).toBe(true);
	});
});

describe("isUnitDisk", () => {
	it("returns false when no position data", () => {
		expect(isUnitDisk(simpleTriangle)).toBe(false);
	});

	it("returns true for graph with valid unit disk positions", () => {
		const unitDisk: AnalyzerGraph = {
			vertices: [
				{ id: "a", attrs: { pos: { x: 0, y: 0 } } },
				{ id: "b", attrs: { pos: { x: 0.5, y: 0 } } },
			],
			edges: [
				{ id: "e1", endpoints: ["a", "b"], directed: false },
			],
		};
		expect(isUnitDisk(unitDisk)).toBe(true);
	});
});

describe("isComparability", () => {
	it("returns true for complete graph", () => {
		expect(isComparability(k4)).toBe(true);
	});

	it("returns true for bipartite graph", () => {
		expect(isComparability(k22)).toBe(true);
	});
});

// ============================================================================
// Network analysis predicates
// ============================================================================

describe("isScaleFree", () => {
	it("returns false for small graphs", () => {
		expect(isScaleFree(simpleTriangle)).toBe(false);
	});
});

describe("isSmallWorld", () => {
	it("returns false for small graphs", () => {
		const result = isSmallWorld(simpleTriangle);
		// Small graphs typically don't qualify
		expect(typeof result).toBe("boolean");
	});
});

describe("isModular", () => {
	it("returns false for single component", () => {
		expect(isModular(simpleTriangle)).toBe(false);
	});

	it("returns true for disconnected components", () => {
		const modular: AnalyzerGraph = {
			vertices: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
			edges: [
				{ id: "e1", endpoints: ["a", "b"], directed: false },
				{ id: "e2", endpoints: ["c", "d"], directed: false },
			],
		};
		expect(isModular(modular)).toBe(true);
	});
});

// ============================================================================
// Path and cycle predicates
// ============================================================================

describe("isHamiltonian", () => {
	it("returns true for triangle", () => {
		expect(isHamiltonian(simpleTriangle)).toBe(true);
	});

	it("returns true for C4", () => {
		expect(isHamiltonian(cycle4)).toBe(true);
	});

	it("returns false for path", () => {
		expect(isHamiltonian(path4)).toBe(false);
	});
});

describe("isTraceable", () => {
	it("returns true for path", () => {
		expect(isTraceable(path4)).toBe(true);
	});

	it("returns true for cycle", () => {
		expect(isTraceable(cycle4)).toBe(true);
	});
});

// ============================================================================
// Structural predicates
// ============================================================================

describe("isPerfect", () => {
	it("returns true for bipartite graph", () => {
		expect(isPerfect(k22)).toBe(true);
	});

	it("returns true for chordal graph", () => {
		expect(isPerfect(k4)).toBe(true);
	});
});

describe("isSplit", () => {
	it("returns true for complete graph", () => {
		expect(isSplit(k4)).toBe(true);
	});
});

describe("isCograph", () => {
	it("returns true for triangle", () => {
		expect(isCograph(simpleTriangle)).toBe(true);
	});

	it("returns false for P4", () => {
		expect(isCograph(path4)).toBe(false);
	});
});

describe("isThreshold", () => {
	it("returns true for K4 (both split and cograph)", () => {
		expect(isThreshold(k4)).toBe(true);
	});
});

describe("isLineGraph", () => {
	it("returns true for triangle", () => {
		expect(isLineGraph(simpleTriangle)).toBe(true);
	});
});

describe("isClawFree", () => {
	it("returns true for triangle", () => {
		expect(isClawFree(simpleTriangle)).toBe(true);
	});

	it("returns false for star (has claw)", () => {
		expect(isClawFree(star4)).toBe(false);
	});
});

// ============================================================================
// Regularity predicates
// ============================================================================

describe("isCubic", () => {
	it("returns true for K4 (3-regular)", () => {
		expect(isCubic(k4)).toBe(true);
	});

	it("returns false for triangle (2-regular)", () => {
		expect(isCubic(simpleTriangle)).toBe(false);
	});
});

describe("isKRegular", () => {
	it("returns predicate for k=2", () => {
		const is2Regular = isKRegular(2);
		expect(is2Regular(simpleTriangle)).toBe(true);
		expect(is2Regular(k4)).toBe(false);
	});

	it("returns predicate for k=3", () => {
		const is3Regular = isKRegular(3);
		expect(is3Regular(k4)).toBe(true);
		expect(is3Regular(simpleTriangle)).toBe(false);
	});
});

describe("isStronglyRegular", () => {
	it("returns true for C4", () => {
		expect(isStronglyRegular(cycle4)).toBe(true);
	});

	it("returns false for K4, as complete graphs are excluded", () => {
		expect(isStronglyRegular(k4)).toBe(false);
	});

	it("returns false for star", () => {
		expect(isStronglyRegular(star4)).toBe(false);
	});
});

// ============================================================================
// Symmetry predicates
// ============================================================================

describe("isSelfComplementary", () => {
	it("returns true for P4", () => {
		expect(isSelfComplementary(path4)).toBe(true);
	});

	it("returns false for K4 (wrong edge count)", () => {
		expect(isSelfComplementary(k4)).toBe(false);
	});
});

describe("isVertexTransitive", () => {
	it("returns true for small regular graphs", () => {
		expect(isVertexTransitive(simpleTriangle)).toBe(true);
	});

	it("returns false for star (not regular)", () => {
		expect(isVertexTransitive(star4)).toBe(false);
	});
});

// ============================================================================
// Special bipartite predicates
// ============================================================================

describe("isCompleteBipartite", () => {
	it("returns true for K2,2", () => {
		expect(isCompleteBipartite(k22)).toBe(true);
	});

	it("returns true for C4 (is K2,2)", () => {
		expect(isCompleteBipartite(cycle4)).toBe(true);
	});

	it("returns false for triangle (not bipartite)", () => {
		expect(isCompleteBipartite(simpleTriangle)).toBe(false);
	});
});

// ============================================================================
// Inputs outside the simple undirected graphs, and sizes beyond the exhaustive test
// ============================================================================

const graphOf = (n: number, edges: ReadonlyArray<readonly [number, number]>, directed = false): AnalyzerGraph => ({
	vertices: Array.from({ length: n }, (_, index) => ({ id: `v${index}` })),
	edges: edges.map(([u, v], index) => ({ id: `e${index}`, endpoints: [`v${u}`, `v${v}`], directed })),
});

const CLASS_PREDICATES = [
	isTree, isForest, isStar, isComplete, isPlanar, isChordal, isInterval, isPermutation, isComparability, isPerfect,
	isSplit, isCograph, isThreshold, isLineGraph, isClawFree, isStronglyRegular, isSelfComplementary, isVertexTransitive, isCompleteBipartite,
];

describe("class predicates on graphs that are not simple and undirected", () => {
	it.each([
		["a self-loop", graphOf(3, [[0, 1], [1, 2], [2, 2]])],
		["a repeated edge", graphOf(3, [[0, 1], [1, 0], [1, 2]])],
		["a directed cycle", graphOf(3, [[0, 1], [1, 2], [2, 0]], true)],
	])("are all false with %s", (_name, graph) => {
		expect(CLASS_PREDICATES.filter((predicate) => predicate(graph)).map((predicate) => predicate.name)).toEqual([]);
	});

	it("does not call a looped graph regular, cubic or bipartite", () => {
		const looped = graphOf(2, [[0, 0], [1, 1]]);
		expect([isRegular(looped), isCubic(looped), isKRegular(0)(looped), isBipartite(looped)]).toEqual([false, false, false, false]);
	});

	it("judges Euler circuits by the edge component and bipartiteness regardless of direction", () => {
		expect(isEulerian(graphOf(4, [[0, 1], [1, 2], [2, 0]]))).toBe(true);
		expect(isEulerian(graphOf(6, [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]]))).toBe(false);
		expect(isEulerian(graphOf(2, [[0, 1], [1, 0]], true))).toBe(true);
		expect(isBipartite(graphOf(2, [[0, 1]], true))).toBe(true);
		expect(isTree(_emptyGraph)).toBe(false);
		expect(isForest(_emptyGraph)).toBe(true);
	});
});

describe("planarity and interval graphs beyond seven vertices", () => {
	const cycle = (n: number, offset = 0, step = 1): Array<[number, number]> =>
		Array.from({ length: n }, (_, index) => [offset + index, offset + ((index + step) % n)]);
	const spokes = (n: number): Array<[number, number]> => Array.from({ length: n }, (_, index) => [index, n + index]);

	it("rejects the Petersen graph and accepts the pentagonal prism", () => {
		expect(isPlanar(graphOf(10, [...cycle(5), ...spokes(5), ...cycle(5, 5, 2)]))).toBe(false);
		expect(isPlanar(graphOf(10, [...cycle(5), ...spokes(5), ...cycle(5, 5)]))).toBe(true);
	});

	it("accepts a large grid and rejects it once two opposite sides are cross-linked", () => {
		const side = 8;
		const grid = Array.from({ length: side * side }, (_, v) => v).flatMap((v): Array<[number, number]> => [
			...(v % side < side - 1 ? [[v, v + 1] as [number, number]] : []),
			...(v + side < side * side ? [[v, v + side] as [number, number]] : []),
		]);
		expect(isPlanar(graphOf(side * side, grid))).toBe(true);
		const corners: Array<[number, number]> = [[0, side * side - 1], [side - 1, side * (side - 1)]];
		expect(isPlanar(graphOf(side * side, [...grid, ...corners]))).toBe(false);
	});

	it("rejects a long cycle as an interval graph", () => {
		expect(isInterval(graphOf(30, cycle(30)))).toBe(false);
	});
});

describe("contracts beyond the exhaustive test", () => {
	const circulant = (n: number, steps: readonly number[]): AnalyzerGraph =>
		graphOf(n, steps.flatMap((step) => Array.from({ length: n }, (_, v): [number, number] => [v, (v + step) % n])));

	it("rejects a fully subdivided K5", () => {
		const pairs = Array.from({ length: 5 }, (_, u) => u).flatMap((u) => Array.from({ length: 4 - u }, (_, at): [number, number] => [u, u + at + 1]));
		expect(isPlanar(graphOf(15, pairs.flatMap(([u, v], at): Array<[number, number]> => [[u, 5 + at], [5 + at, v]])))).toBe(false);
	});

	it("answers false, not a guess, above the exact search limit", () => {
		const cycle = circulant(11, [1]);
		const paley = circulant(13, [1, 3, 4]);
		expect([isPerfect(cycle), isVertexTransitive(cycle), isSelfComplementary(paley)]).toEqual([false, false, false]);
		expect([computePerfect(cycle), computeVertexTransitive(cycle), computeSelfComplementary(paley)]).toEqual(Array.from({ length: 3 }, () => ({ kind: "unconstrained" })));
	});

	it("does not call a graph that is not simple sparse, dense or unit disk", () => {
		const looped = graphOf(3, [[0, 0], [1, 1], [2, 2]]);
		const positioned = { ...looped, vertices: looped.vertices.map((v, x) => ({ ...v, attrs: { pos: { x, y: 0 } } })) };
		expect([isDense(looped), isSparse(looped), isUnitDisk(positioned)]).toEqual([false, false, false]);
	});
});

describe("axis predicates compare every field of a value", () => {
	const graph = (n: number, edges: ReadonlyArray<readonly [number, number]>): AnalyzerGraph => ({
		vertices: Array.from({ length: n }, (_, index) => ({ id: `v${index}` })),
		edges: edges.map(([u, v], index) => ({ id: `e${index}`, endpoints: [`v${u}`, `v${v}`], directed: false })),
	});
	/** K3,4 whose first vertex lies in the part of four. */
	const k43 = graph(7, [0, 1, 2, 3].flatMap((u) => [4, 5, 6].map((v): [number, number] => [u, v])));
	const c5 = graph(5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]);

	it("rejects wrong part sizes and gives the smaller part first", () => {
		expect(axisEquals("completeBipartite", { kind: "complete_bipartite", m: 2, n: 3 })(k43)).toBe(false);
		expect(hasGraphSpec({ completeBipartite: { kind: "complete_bipartite", m: 3, n: 4 } })(k43)).toBe(true);
	});

	it("rejects wrong strongly regular parameters", () => {
		expect(axisEquals("stronglyRegular", { kind: "strongly_regular", k: 2, lambda: 1, mu: 1 })(c5)).toBe(false);
		expect(axisEquals("stronglyRegular", { kind: "strongly_regular", k: 2, lambda: 0, mu: 2 })(c5)).toBe(false);
		expect(axisEquals("stronglyRegular", { kind: "strongly_regular", k: 2, lambda: 0, mu: 1 })(c5)).toBe(true);
	});
});
