import {
	computeClawFree,
	computeCograph,
	computePerfect,
	computeSplit
} from "../analyzer/advanced-structures.js";
import {
	classify,
	isChordalGraph,
	isComparabilityGraph,
	isIntervalGraph,
	isPermutationGraph
} from "../analyzer/recognition.js";
import type { TestGraph  } from "../generation/generators/types"
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types";

// ============================================================================
// STRUCTURAL CLASS VALIDATORS
// ============================================================================

/**
 * Validates split graph property.
 * Split graph = vertices can be partitioned into clique K and independent set I.
 *
 * @param graph - The graph to validate
 * @returns PropertyValidationResult with validation details
 */
export const validateSplit = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("split", graph, graph.spec.split?.kind, computeSplit);

/**
 * Validates cograph property (P4-free).
 * Cographs contain no induced path on 4 vertices (P4).
 *
 * @param graph - The graph to validate
 * @returns PropertyValidationResult with validation details
 */
export const validateCograph = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("cograph", graph, graph.spec.cograph?.kind, computeCograph);

/**
 * Validates claw-free property.
 * Claw-free = no induced K_{1,3} (star with 3 leaves).
 *
 * @param graph - The graph to validate
 * @returns PropertyValidationResult with validation details
 */
export const validateClawFree = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("clawFree", graph, graph.spec.clawFree?.kind, computeClawFree);

/**
 * Validates chordal graph property.
 * Chordal graphs have no induced cycles > 3 (all cycles have chords).
 * @param graph
 */
export const validateChordal = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("chordal", graph, graph.spec.chordal?.kind, (g) => classify(g, isChordalGraph, "chordal", "non_chordal"));

/**
 * Validates interval graph property.
 * Interval graphs = intersection graphs of intervals on real line.
 * @param graph
 */
export const validateInterval = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("interval", graph, graph.spec.interval?.kind, (g) => classify(g, isIntervalGraph, "interval", "non_interval"));

/**
 * Validates permutation graph property.
 * Permutation graphs = graphs from permutation π with edge (i,j) iff (i-j)(π(i)-π(j)) < 0.
 * @param graph
 */
export const validatePermutation = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("permutation", graph, graph.spec.permutation?.kind, (g) => classify(g, isPermutationGraph, "permutation", "non_permutation"));

/**
 * Validates comparability graph property.
 * Comparability graphs = transitively orientable graphs (from partial orders).
 * @param graph
 */
export const validateComparability = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("comparability", graph, graph.spec.comparability?.kind, (g) => classify(g, isComparabilityGraph, "comparability", "incomparability"));

/**
 * Validates perfect graph property.
 * Perfect graphs = ω(H) = χ(H) for all induced subgraphs H.
 * @param graph
 */
export const validatePerfect = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("perfect", graph, graph.spec.perfect?.kind, computePerfect);
