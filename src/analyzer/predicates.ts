/**
 * Graph Spec Analyzer - Predicates
 *
 * Type-safe predicate functions for checking graph properties.
 * Convenience predicates for common graph classes.
 */

import {
	computeClawFree,
	computeCograph,
	computeCompleteBipartite,
	computeCubic,
	computeLine,
	computeSelfComplementary,
	computeSpecificRegular,
	computeSplit,
	computeStronglyRegular,
	computeThreshold,
	computeVertexTransitive} from "./advanced-structures";
import {
	computeConnectivity,
	computeDegreeConstraint
} from "./connectivity";
import { computeEdgeMultiplicity } from "./core-props";
import {
	computeGraphSpecFromGraph,
	type InferredGraphSpec
} from "./main";
import {
	computeHamiltonian,
	computeTraceable
} from "./path-props";
import {
	asSimpleGraph,
	isChordalGraph,
	isComparabilityGraph,
	isConnectedGraph,
	isForestGraph,
	isIntervalGraph,
	isPerfectGraph,
	isPermutationGraph,
	isPlanarGraph
} from "./recognition";
import {
	computeCompleteness,
	computeDensity,
	computePartiteness
} from "./structure";
import type {
	AnalyzerGraph,
	AnalyzerVertexId
} from "./types";
import {
	countSelfLoopsBinary,
	defaultComputePolicy,
	isAcyclicDirectedBinary,
	isConnectedUndirectedBinary} from "./types";

// ============================================================================
// Type-safe predicates
// ============================================================================

export type AnalyzerGraphPredicate = (g: AnalyzerGraph) => boolean;

/**
 * Create a predicate that checks if an axis equals a specific value.
 *
 * Only the axes that also back a named predicate in this module are verified against their class definitions. The analysers behind other axes may be heuristic, so a true result on those is not proof of the property. The same applies to {@link axisKindIs} and {@link hasGraphSpec}.
 * Example: axisEquals("directionality", { kind: "undirected" })
 * @param key
 * @param expected
 * @param policy
 */
export const axisEquals = <K extends keyof InferredGraphSpec>(key: K, expected: InferredGraphSpec[K], policy: Partial<import("./types").ComputePolicy> = {}): AnalyzerGraphPredicate => {
	const p: import("./types").ComputePolicy = { ...defaultComputePolicy, ...policy };
	return (g) => {
		const spec = computeGraphSpecFromGraph(g, p);
		return compareAxisValues(spec[key], expected);
	};
};

/**
 * Create a predicate that checks if an axis has a specific kind.
 * Example: axisKindIs("cycles", "acyclic")
 * @param key
 * @param kind
 * @param policy
 */
export const axisKindIs = <K extends keyof InferredGraphSpec, KK extends string>(key: K, kind: KK, policy: Partial<import("./types").ComputePolicy> = {}): AnalyzerGraphPredicate => {
	const p: import("./types").ComputePolicy = { ...defaultComputePolicy, ...policy };
	return (g) => {
		const spec = computeGraphSpecFromGraph(g, p);
		const value = spec[key] as unknown as { kind: string };
		return value.kind === kind;
	};
};

/**
 * Create a predicate that checks if graph matches a partial GraphSpec.
 * Only checks the axes specified in the expected partial spec.
 * @param expected
 * @param policy
 */
export const hasGraphSpec = (expected: Partial<InferredGraphSpec>, policy: Partial<import("./types").ComputePolicy> = {}): AnalyzerGraphPredicate => {
	const p: import("./types").ComputePolicy = { ...defaultComputePolicy, ...policy };

	return (g) => {
		const spec = computeGraphSpecFromGraph(g, p);

		for (const k of Object.keys(expected) as Array<keyof InferredGraphSpec>) {
			const got = spec[k];
			const want = expected[k] as InferredGraphSpec[typeof k];
			// Compare values - need to cast to satisfy generic constraint
			if (!compareAxisValues(got as never as { kind: string }, want as never as { kind: string })) return false;
		}
		return true;
	};
};

/**
 * Compare two axis values for equality.
 * Handles kind-based comparison and field-level comparison.
 * @param a
 * @param b
 */
const compareAxisValues = <T extends { kind: string }>(a: T, b: T): boolean => {
	if (a.kind !== b.kind) return false;

	// For discriminated unions with payloads, compare fields
	if ("k" in a && "k" in b && a.k !== b.k) return false;
	if ("n" in a && "n" in b && a.n !== b.n) return false;
	if ("degree" in a && "degree" in b && a.degree !== b.degree) return false;
	if ("dims" in a && "dims" in b && a.dims !== b.dims) return false;

	// For arrays (degree_sequence), compare element-wise
	if ("sequence" in a && "sequence" in b) {
		const seqA = a as { kind: string; sequence: readonly number[] };
		const seqB = b as { kind: string; sequence: readonly number[] };
		if (seqA.sequence.length !== seqB.sequence.length) return false;
		for (let index = 0; index < seqA.sequence.length; index++) {
			if (seqA.sequence[index] !== seqB.sequence[index]) return false;
		}
	}

	return true;
};

/**
 * Test if graph is a unit disk graph.
 * Requires spatial embedding information in vertex attributes.
 * @param g
 * @param policy
 */
const isUnitDiskGraph = (g: AnalyzerGraph, policy: import("./types").ComputePolicy): boolean => {
	// Check if vertices have position information
	for (const v of g.vertices) {
		const pos = v.attrs?.[policy.posKey] as { x: number; y: number } | undefined;
		if (!pos || typeof pos.x !== "number" || typeof pos.y !== "number") {
			return false; // No position information
		}
	}

	// Unit disk graph: edge exists iff distance <= some threshold
	// This is a conservative check
	const positions = new Map<AnalyzerVertexId, { x: number; y: number }>();
	for (const v of g.vertices) {
		const pos = v.attrs?.[policy.posKey] as { x: number; y: number } | undefined;
		if (!pos) return false;
		positions.set(v.id, pos);
	}

	// Find maximum edge length
	let maxDistribution = 0;
	for (const e of g.edges) {
		if (e.endpoints.length !== 2) continue;
		const [u, v] = e.endpoints;
		const pu = positions.get(u);
		const pv = positions.get(v);
		if (!pu || !pv) continue;

		const distribution = Math.hypot((pu.x - pv.x), (pu.y - pv.y));
		maxDistribution = Math.max(maxDistribution, distribution);
	}

	// Check if all non-edges have distance > maxDist
	const threshold = maxDistribution;
	for (let index = 0; index < g.vertices.length; index++) {
		for (let index_ = index + 1; index_ < g.vertices.length; index_++) {
			const u = g.vertices[index].id;
			const v = g.vertices[index_].id;

			// Check if edge exists
			const hasEdge = g.edges.some(e => {
				if (e.endpoints.length !== 2) return false;
				const [eu, event] = e.endpoints;
				return (eu === u && event === v) || (eu === v && event === u);
			});

			const pu = positions.get(u);
			const pv = positions.get(v);
			if (!pu || !pv) continue;
			const distribution = Math.hypot((pu.x - pv.x), (pu.y - pv.y));

			if (hasEdge && distribution > threshold) return false;
			if (!hasEdge && distribution <= threshold) return false;
		}
	}

	return true;
};

// ============================================================================
// Convenience predicates for common graph classes
// ============================================================================

/**
 * A tree: connected and acyclic, with at least one vertex.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isTree = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && graph.length > 0 && isConnectedGraph(graph) && isForestGraph(graph);
};

/**
 * A forest: acyclic. The empty graph is a forest.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isForest = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isForestGraph(graph);
};

/**
 * Check if graph is a DAG (directed, acyclic).
 *
 * Optimised O(V+E) implementation that avoids computing the full graph spec.
 * Uses Kahn's algorithm for cycle detection.
 *
 * @param g - Graph to check
 * @returns true if graph is a DAG
 */
export const isDAG = (g: AnalyzerGraph): boolean => {
	// All edges must be binary and directed
	if (!g.edges.every(e => e.directed && e.endpoints.length === 2)) return false;

	// No self-loops
	if (countSelfLoopsBinary(g) > 0) return false;

	// Simple graph (no multi-edges)
	if (computeEdgeMultiplicity(g).kind !== "simple") return false;

	// Check acyclicity using Kahn's algorithm
	return isAcyclicDirectedBinary(g);
};

/**
 * Bipartite: the vertices split into two independent sets. Direction is ignored; false for hypergraphs.
 * @param g - Graph to check
 */
export const isBipartite = (g: AnalyzerGraph): boolean => computePartiteness(g).kind === "bipartite";

/**
 * Every possible edge is present once, with no self-loops.
 * @param g - Graph to check
 */
export const isComplete = (g: AnalyzerGraph): boolean => computeCompleteness(g).kind === "complete";

/**
 * Simple undirected graph with density <= 10%.
 * @param g - Graph to check
 */
export const isSparse = (g: AnalyzerGraph): boolean => computeDensity(g).kind === "sparse";

/**
 * Simple undirected graph with density >= 90%, or with at most one vertex.
 * @param g - Graph to check
 */
export const isDense = (g: AnalyzerGraph): boolean => computeDensity(g).kind === "dense";

/**
 * All vertices have the same degree (in plus out for directed edges). False for graphs with self-loops and for the empty graph.
 * @param g - Graph to check
 */
export const isRegular = (g: AnalyzerGraph): boolean => countSelfLoopsBinary(g) === 0 && computeDegreeConstraint(g).kind === "regular";

/**
 * Connected, for undirected binary graphs; false for any other. Differs from graph-spec.isConnected, a type guard for GraphSpec.
 * @param g - Graph to check
 */
export const isGraphConnected = (g: AnalyzerGraph): boolean => computeConnectivity(g).kind === "connected";

/**
 * Eulerian: a closed walk uses every edge exactly once. Holds for a graph with no edges. False for mixed graphs and hypergraphs.
 * @param g - Graph to check
 */
export const isEulerian = (g: AnalyzerGraph): boolean => {
	if (!g.edges.every(e => e.endpoints.length === 2)) return false;
	const directed = g.edges.some(e => e.directed);
	if (directed && !g.edges.every(e => e.directed)) return false;

	const balance = new Map<AnalyzerVertexId, number>();
	for (const e of g.edges) {
		const [u, v] = e.endpoints;
		balance.set(u, (balance.get(u) ?? 0) + 1);
		balance.set(v, (balance.get(v) ?? 0) + (directed ? -1 : 1));
	}
	if (![...balance.values()].every(b => (directed ? b === 0 : b % 2 === 0))) return false;

	// Isolated vertices do not matter; with balanced degrees, weak connectivity of the rest is enough.
	return isConnectedUndirectedBinary({
		vertices: g.vertices.filter(v => balance.has(v.id)),
		edges: g.edges.map(e => ({ ...e, directed: false })),
	});
};

/**
 * A star K1,k for k >= 0: a tree with a vertex adjacent to every other.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isStar = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && graph.length > 0 && isForestGraph(graph) && graph.some(neighbours => neighbours.size === graph.length - 1);
};

/**
 * Planar: can be drawn without edge crossings (Demoucron's algorithm).
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isPlanar = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isPlanarGraph(graph);
};

/**
 * Chordal: every cycle of length >= 4 has a chord.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isChordal = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isChordalGraph(graph);
};

/**
 * Interval graph: the intersection graph of intervals on a line.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isInterval = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isIntervalGraph(graph);
};

/**
 * Permutation graph: the inversion graph of some permutation.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isPermutation = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isPermutationGraph(graph);
};

/**
 * Whether the supplied positions ({x, y} vertex attributes) realise the graph: adjacent pairs are exactly those no further apart than the longest edge.
 * False says nothing about other embeddings; recognising unit disk graphs without one is NP-hard.
 * @param g - Graph to check
 */
export const isUnitDisk = (g: AnalyzerGraph): boolean => {
	const p = { ...defaultComputePolicy };

	// Only simple undirected graphs can be unit disk graphs
	if (!asSimpleGraph(g)) return false;

	return isUnitDiskGraph(g, p);
};

/**
 * Comparability graph: has a transitive orientation.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isComparability = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isComparabilityGraph(graph);
};

// ============================================================================
// Network analysis predicates
// ============================================================================

/**
 * Heuristic, not a graph-class test: a power-law fit to the degree distribution. True means the heuristic matched, not that any property is proven.
 * @param g - Graph to check
 */
export const isScaleFree = (g: AnalyzerGraph): boolean => axisKindIs("scaleFree", "scale_free")(g);

/**
 * Heuristic, not a graph-class test: clustering and path-length thresholds. True means the heuristic matched, not that any property is proven.
 * @param g - Graph to check
 */
export const isSmallWorld = (g: AnalyzerGraph): boolean => axisKindIs("smallWorld", "small_world")(g);

/**
 * Heuristic, not a graph-class test: a community-structure estimate. True means the heuristic matched, not that any property is proven.
 * @param g - Graph to check
 */
export const isModular = (g: AnalyzerGraph): boolean => axisKindIs("communityStructure", "modular")(g);

// ============================================================================
// Path and cycle predicates
// ============================================================================

/**
 * Has a cycle through every vertex exactly once, using undirected edges.
 * False also for purely directed graphs and graphs of more than 10 vertices, which are not searched.
 * @param g - Graph to check
 */
export const isHamiltonian = (g: AnalyzerGraph): boolean => computeHamiltonian(g).kind === "hamiltonian";

/**
 * Has a path through every vertex exactly once, using undirected edges.
 * False also for purely directed graphs and graphs of more than 10 vertices, which are not searched.
 * @param g - Graph to check
 */
export const isTraceable = (g: AnalyzerGraph): boolean => computeTraceable(g).kind === "traceable";

// ============================================================================
// Structural predicates
// ============================================================================

/**
 * Perfect: clique number equals chromatic number in every induced subgraph.
 * False for anything that is not a simple undirected graph.
 * False also when the graph is too large to decide.
 * @param g - Graph to check
 */
export const isPerfect = (g: AnalyzerGraph): boolean => {
	const graph = asSimpleGraph(g);
	return graph !== undefined && isPerfectGraph(graph) === true;
};

/**
 * Split graph: the vertices split into a clique and an independent set.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isSplit = (g: AnalyzerGraph): boolean => computeSplit(g).kind === "split";

/**
 * Cograph: no induced path on four vertices.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isCograph = (g: AnalyzerGraph): boolean => computeCograph(g).kind === "cograph";

/**
 * Threshold graph: both split and a cograph, and free of an induced 2K2, P4 or C4.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isThreshold = (g: AnalyzerGraph): boolean => computeThreshold(g).kind === "threshold";

/**
 * The line graph of some simple graph.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isLineGraph = (g: AnalyzerGraph): boolean => computeLine(g).kind === "line_graph";

/**
 * No induced K1,3.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isClawFree = (g: AnalyzerGraph): boolean => computeClawFree(g).kind === "claw_free";

// ============================================================================
// Regularity predicates
// ============================================================================

/**
 * 3-regular. False for graphs with directed edges or self-loops.
 * @param g - Graph to check
 */
export const isCubic = (g: AnalyzerGraph): boolean => computeCubic(g).kind === "cubic";

/**
 * Check if graph is k-regular for a specific k.
 * @param k
 */
export const isKRegular = (k: number): (g: AnalyzerGraph) => boolean => (g: AnalyzerGraph): boolean => {
	const result = computeSpecificRegular(g, k);
	return result.kind === "k_regular";
};

/**
 * Strongly regular, excluding complete and edgeless graphs.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isStronglyRegular = (g: AnalyzerGraph): boolean => computeStronglyRegular(g).kind === "strongly_regular";

// ============================================================================
// Symmetry predicates
// ============================================================================

/**
 * Isomorphic to its complement.
 * False for anything that is not a simple undirected graph.
 * False also when the graph is too large to decide.
 * @param g - Graph to check
 */
export const isSelfComplementary = (g: AnalyzerGraph): boolean => computeSelfComplementary(g).kind === "self_complementary";

/**
 * Its automorphism group maps any vertex to any other.
 * False for anything that is not a simple undirected graph.
 * False also when the graph is too large to decide.
 * @param g - Graph to check
 */
export const isVertexTransitive = (g: AnalyzerGraph): boolean => computeVertexTransitive(g).kind === "vertex_transitive";

// ============================================================================
// Special bipartite predicates
// ============================================================================

/**
 * K_{m,n} with non-empty parts.
 * False for anything that is not a simple undirected graph.
 * @param g - Graph to check
 */
export const isCompleteBipartite = (g: AnalyzerGraph): boolean => computeCompleteBipartite(g).kind === "complete_bipartite";

