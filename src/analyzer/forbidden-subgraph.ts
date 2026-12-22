/**
 * Forbidden subgraph classes.
 */

import { hasInducedSubgraph, SUBGRAPH_PATTERNS } from "../algorithms/extraction/forbidden-subgraphs.js";
import type {
	ATFree,
	BullFree,
	C5Free,
	DistanceHereditary,
	GemFree,
	HHFree,
	P5Free,
	WeaklyChordal
} from "../generation/spec/forbidden-subgraph.js";
import {
	classify,
	hasAsteroidalTripleGraph,
	isDistanceHereditaryGraph,
	isHouseHoleFreeGraph,
	isWeaklyChordalGraph
} from "./recognition";
import type { AnalyzerGraph , ComputePolicy } from "./types.js";

/**
 * No induced path on five vertices. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeP5Free = (g: AnalyzerGraph, _policy?: ComputePolicy): P5Free => classify(g, (graph) => !hasInducedSubgraph(new Map(graph.entries()), SUBGRAPH_PATTERNS.P5), "p5_free", "has_p5");

/**
 * No induced cycle on five vertices. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeC5Free = (g: AnalyzerGraph, _policy?: ComputePolicy): C5Free => classify(g, (graph) => !hasInducedSubgraph(new Map(graph.entries()), SUBGRAPH_PATTERNS.C5), "c5_free", "has_c5");

/**
 * No induced bull. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeBullFree = (g: AnalyzerGraph, _policy?: ComputePolicy): BullFree => classify(g, (graph) => !hasInducedSubgraph(new Map(graph.entries()), SUBGRAPH_PATTERNS.bull), "bull_free", "has_bull");

/**
 * No induced gem. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeGemFree = (g: AnalyzerGraph, _policy?: ComputePolicy): GemFree => classify(g, (graph) => !hasInducedSubgraph(new Map(graph.entries()), SUBGRAPH_PATTERNS.gem), "gem_free", "has_gem");

/**
 * No asteroidal triple. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeATFree = (g: AnalyzerGraph, _policy?: ComputePolicy): ATFree => classify(g, (graph) => !hasAsteroidalTripleGraph(graph), "at_free", "has_asteroidal_triple");

/**
 * No induced house or cycle of length five or more. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeHHFree = (g: AnalyzerGraph, _policy?: ComputePolicy): HHFree => classify(g, isHouseHoleFreeGraph, "hh_free", "has_house_or_hole");

/**
 * Every connected induced subgraph keeps its distances. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeDistanceHereditary = (g: AnalyzerGraph, _policy?: ComputePolicy): DistanceHereditary => classify(g, isDistanceHereditaryGraph, "distance_hereditary", "not_distance_hereditary");

/**
 * No induced cycle of length five or more in the graph or its complement. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeWeaklyChordal = (g: AnalyzerGraph, _policy?: ComputePolicy): WeaklyChordal => classify(g, isWeaklyChordalGraph, "weakly_chordal", "has_hole_or_antihole");
