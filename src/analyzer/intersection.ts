/**
 * Circular-arc classes. Recognition is not implemented, so only graphs in a subclass are classified and no graph is reported as a non-member.
 */

import type { CircularArc, ProperCircularArc } from "../generation/spec/intersection.js";
import { classify, isClawFreeGraph, isIntervalGraph } from "./recognition";
import type { AnalyzerGraph, ComputePolicy } from "./types.js";

/**
 * Circular-arc for interval graphs, otherwise unconstrained. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeCircularArc = (g: AnalyzerGraph, _policy?: ComputePolicy): CircularArc => classify(g, (graph) => isIntervalGraph(graph) || undefined, "circular_arc", "not_circular_arc");

/**
 * Proper circular-arc for proper interval (claw-free interval) graphs, otherwise unconstrained. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeProperCircularArc = (g: AnalyzerGraph, _policy?: ComputePolicy): ProperCircularArc => classify(g, (graph) => (isIntervalGraph(graph) && isClawFreeGraph(graph)) || undefined, "proper_circular_arc", "not_proper_circular_arc");
