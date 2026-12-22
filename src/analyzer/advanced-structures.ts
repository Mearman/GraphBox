/**
 * Graph Spec Analyzer - Advanced Structural Properties
 *
 * Compute perfect, split, cograph, threshold, line, claw-free properties,
 * regularity properties (cubic, k-regular, strongly regular),
 * symmetry properties (self-complementary, vertex-transitive),
 * and special bipartite properties (complete bipartite).
 */

import {
	asSimpleGraph,
	completeBipartiteParts,
	isClawFreeGraph,
	isCographGraph,
	isLineGraphGraph,
	isPerfectGraph,
	isSelfComplementaryGraph,
	isSplitGraph,
	isThresholdGraph,
	isVertexTransitiveGraph,
	type SimpleGraph,
	stronglyRegularParameters
} from "./recognition";
import type {
	AnalyzerGraph
} from "./types";
import {
	countSelfLoopsBinary,
	degreesUndirectedBinary
} from "./types";

type Undecided = { kind: "unconstrained" };

/**
 * Classify a simple undirected graph; anything else, or an undecided answer, is unconstrained.
 * @param g - Graph to classify
 * @param decide - Recognition, `undefined` when undecided
 * @param yes - Kind reported for members
 * @param no - Kind reported for non-members
 */
const classify = <Y extends string, N extends string>(g: AnalyzerGraph, decide: (graph: SimpleGraph) => boolean | undefined, yes: Y, no: N): { kind: Y } | { kind: N } | Undecided => {
	const graph = asSimpleGraph(g);
	const member = graph && decide(graph);
	if (member === undefined) return { kind: "unconstrained" };
	return member ? { kind: yes } : { kind: no };
};

/**
 * Perfect graph property. Unconstrained for graphs above the exact search limit that are in no known perfect class.
 * @param g
 */
export const computePerfect = (g: AnalyzerGraph) => classify(g, isPerfectGraph, "perfect", "imperfect");

/**
 * Split graph property (partition into clique + independent set).
 * @param g
 */
export const computeSplit = (g: AnalyzerGraph) => classify(g, isSplitGraph, "split", "non_split");

/**
 * Cograph property (no induced path on four vertices).
 * @param g
 */
export const computeCograph = (g: AnalyzerGraph) => classify(g, isCographGraph, "cograph", "non_cograph");

/**
 * Threshold graph property (split and cograph).
 * @param g
 */
export const computeThreshold = (g: AnalyzerGraph) => classify(g, isThresholdGraph, "threshold", "non_threshold");

/**
 * Line graph property.
 * @param g
 */
export const computeLine = (g: AnalyzerGraph) => classify(g, isLineGraphGraph, "line_graph", "non_line_graph");

/**
 * Claw-free property (no induced K1,3).
 * @param g
 */
export const computeClawFree = (g: AnalyzerGraph) => classify(g, isClawFreeGraph, "claw_free", "has_claw");

// ============================================================================
// REGULARITY PROPERTIES
// ============================================================================

/**
 * Compute cubic graph property (3-regular).
 * @param g
 */
export const computeCubic = (g: AnalyzerGraph): { kind: "cubic" } | { kind: "non_cubic" } | { kind: "unconstrained" } => {
	// Only valid for undirected binary graphs
	const isUndirected = g.edges.every(e => !e.directed);
	const isBinary = g.edges.every(e => e.endpoints.length === 2);
	if (!isUndirected || !isBinary || countSelfLoopsBinary(g) > 0) return { kind: "unconstrained" };

	const deg = degreesUndirectedBinary(g);
	const allDegree3 = deg.length > 0 && deg.every(d => d === 3);

	return allDegree3 ? { kind: "cubic" } : { kind: "non_cubic" };
};

/**
 * Compute specific k-regular property.
 * @param g
 * @param k
 */
export const computeSpecificRegular = (g: AnalyzerGraph, k: number): { kind: "k_regular"; k: number } | { kind: "not_k_regular" } | { kind: "unconstrained" } => {
	const isBinary = g.edges.every(e => e.endpoints.length === 2);
	if (!isBinary || countSelfLoopsBinary(g) > 0) return { kind: "unconstrained" };

	const deg = degreesUndirectedBinary(g);
	const allDegreeK = deg.length > 0 && deg.every(d => d === k);

	return allDegreeK ? { kind: "k_regular", k } : { kind: "not_k_regular" };
};

/**
 * Auto-detect k-regular property (find k if graph is regular).
 * @param g
 */
export const computeAutoRegular = (g: AnalyzerGraph): { kind: "k_regular"; k: number } | { kind: "not_k_regular" } | { kind: "unconstrained" } => {
	const isBinary = g.edges.every(e => e.endpoints.length === 2);
	if (!isBinary || countSelfLoopsBinary(g) > 0) return { kind: "unconstrained" };

	const deg = degreesUndirectedBinary(g);

	// Check if all vertices have same degree
	const allSame = deg.length > 0 && deg.every(d => d === deg[0]);

	return allSame ? { kind: "k_regular", k: deg[0] } : { kind: "not_k_regular" };
};

/**
 * Strongly regular (n, k, lambda, mu): k-regular, adjacent pairs share lambda neighbours and non-adjacent pairs mu. Complete and edgeless graphs are excluded.
 * @param g
 */
export const computeStronglyRegular = (g: AnalyzerGraph): { kind: "strongly_regular"; k: number; lambda: number; mu: number } | { kind: "not_strongly_regular" } | { kind: "unconstrained" } => {
	const graph = asSimpleGraph(g);
	if (!graph) return { kind: "unconstrained" };
	const parameters = stronglyRegularParameters(graph);
	return parameters ? { kind: "strongly_regular", ...parameters } : { kind: "not_strongly_regular" };
};

// ============================================================================
// SYMMETRY PROPERTIES
// ============================================================================

/**
 * Self-complementary property (isomorphic to its complement). Unconstrained when too large to search.
 * @param g
 */
export const computeSelfComplementary = (g: AnalyzerGraph) => classify(g, isSelfComplementaryGraph, "self_complementary", "not_self_complementary");

/**
 * Vertex-transitive property. Unconstrained when too large to search.
 * @param g
 */
export const computeVertexTransitive = (g: AnalyzerGraph) => classify(g, isVertexTransitiveGraph, "vertex_transitive", "not_vertex_transitive");

// ============================================================================
// SPECIAL BIPARTITE PROPERTIES
// ============================================================================

/**
 * Complete bipartite property K_{m,n} with non-empty parts.
 * @param g
 */
export const computeCompleteBipartite = (g: AnalyzerGraph): { kind: "complete_bipartite"; m: number; n: number } | { kind: "not_complete_bipartite" } | { kind: "unconstrained" } => {
	const graph = asSimpleGraph(g);
	if (!graph) return { kind: "unconstrained" };
	const parts = completeBipartiteParts(graph);
	return parts ? { kind: "complete_bipartite", ...parts } : { kind: "not_complete_bipartite" };
};
