import {
	computeLine,
	computeSelfComplementary,
	computeStronglyRegular,
	computeThreshold,
	computeVertexTransitive
} from "../analyzer/advanced-structures.js";
import type { TestGraph } from "../generation/generators/types"
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types";

// ============================================================================
// SYMMETRY VALIDATORS
// ============================================================================

/**
 * Validate line graph property.
 * Line graph L(G) represents adjacency of edges in base graph G.
 * @param graph
 */
export const validateLine = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("line", graph, graph.spec.line?.kind, computeLine);

/**
 * Validate self-complementary property.
 * Self-complementary graph is isomorphic to its complement.
 * @param graph
 */
export const validateSelfComplementary = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("selfComplementary", graph, graph.spec.selfComplementary?.kind, computeSelfComplementary);

/**
 * Validate threshold graph property.
 * Threshold graphs are both split and cograph.
 * @param graph
 */
export const validateThreshold = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("threshold", graph, graph.spec.threshold?.kind, computeThreshold);

/**
 * Validate strongly regular graph property.
 * Strongly regular graphs have parameters (n, k, λ, μ).
 * @param graph
 */
export const validateStronglyRegular = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("stronglyRegular", graph, graph.spec.stronglyRegular?.kind, computeStronglyRegular);

/**
 * Validate vertex-transitive graph property.
 * Vertex-transitive graphs have automorphism group acting transitively on vertices.
 * @param graph
 */
export const validateVertexTransitive = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("vertexTransitive", graph, graph.spec.vertexTransitive?.kind, computeVertexTransitive);

/**
 * Validate edge-transitive graph property.
 * Edge-transitive graphs have automorphisms mapping any edge to any other.
 * @param graph
 */
export const validateEdgeTransitive = (graph: TestGraph): PropertyValidationResult => {
	const { spec, nodes, edges } = graph;

	if (spec.edgeTransitive?.kind !== "edge_transitive") {
		return {
			property: "edgeTransitive",
			expected: spec.edgeTransitive?.kind ?? "unconstrained",
			actual: spec.edgeTransitive?.kind ?? "unconstrained",
			valid: true,
		};
	}

	const n = nodes.length;

	if (n < 2) {
		return {
			property: "edgeTransitive",
			expected: "edge_transitive",
			actual: "trivial",
			valid: true,
		};
	}

	// Check for edge-transitive metadata
	const hasMetadata = nodes.some(n => n.data?.edgeTransitive !== undefined);

	if (hasMetadata) {
		return {
			property: "edgeTransitive",
			expected: "edge_transitive",
			actual: "edge_transitive",
			valid: true,
		};
	}

	// Fallback: complete graphs are edge-transitive
	const completeEdgeCount = (n * (n - 1)) / 2;
	if (edges.length === completeEdgeCount) {
		return {
			property: "edgeTransitive",
			expected: "edge_transitive",
			actual: "edge_transitive",
			valid: true,
			message: "Edge-transitive validation skipped (complete graph is edge-transitive)",
		};
	}

	return {
		property: "edgeTransitive",
		expected: "edge_transitive",
		actual: "unknown",
		valid: false,
		message: "Cannot verify edge-transitivity without metadata (non-complete graph)",
	};
};

/**
 * Validate arc-transitive (symmetric) graph property.
 * Arc-transitive graphs are both vertex-transitive AND edge-transitive.
 * @param graph
 *
 * Trusts generator metadata where it is present, or does not check the structure: a valid result is not proof that the graph has the property.
 */
export const validateArcTransitive = (graph: TestGraph): PropertyValidationResult => {
	const { spec, nodes } = graph;

	if (spec.arcTransitive?.kind !== "arc_transitive") {
		return {
			property: "arcTransitive",
			expected: spec.arcTransitive?.kind ?? "unconstrained",
			actual: spec.arcTransitive?.kind ?? "unconstrained",
			valid: true,
		};
	}

	const n = nodes.length;

	if (n < 3) {
		return {
			property: "arcTransitive",
			expected: "arc_transitive",
			actual: "trivial",
			valid: true,
		};
	}

	// Check for arc-transitive metadata
	const hasMetadata = nodes.some(n => n.data?.arcTransitive !== undefined);

	if (hasMetadata) {
		const allHaveMetadata = nodes.every(n => n.data?.arcTransitive !== undefined);

		if (!allHaveMetadata) {
			return {
				property: "arcTransitive",
				expected: "arc_transitive",
				actual: "incomplete_metadata",
				valid: false,
				message: "Not all vertices have arc-transitive metadata",
			};
		}

		return {
			property: "arcTransitive",
			expected: "arc_transitive",
			actual: "arc_transitive",
			valid: true,
		};
	}

	// Fallback: check if graph is regular (necessary but not sufficient)
	const degrees = new Map<string, number>();
	for (const node of nodes) degrees.set(node.id, 0);
	for (const edge of graph.edges) {
		degrees.set(edge.source, (degrees.get(edge.source) || 0) + 1);
		degrees.set(edge.target, (degrees.get(edge.target) || 0) + 1);
	}

	const degreeValues = [...degrees.values()];
	const allSameDegree = degreeValues.every(d => d === degreeValues[0]);

	if (!allSameDegree) {
		return {
			property: "arcTransitive",
			expected: "arc_transitive",
			actual: "irregular",
			valid: false,
			message: "Arc-transitive graphs must be regular",
		};
	}

	return {
		property: "arcTransitive",
		expected: "arc_transitive",
		actual: "unknown",
		valid: false,
		message: "Cannot verify arc-transitivity without metadata (regularity is necessary but not sufficient)",
	};
};
