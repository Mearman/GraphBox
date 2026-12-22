/**
 * Perfect graph variants.
 */

import type { Modular, Ptolemaic, QuasiLine } from "../generation/spec/perfect-variants";
import { classify, isPrimeGraph, isPtolemaicGraph, isQuasiLineGraph } from "./recognition";
import type { AnalyzerGraph , ComputePolicy } from "./types.js";

/**
 * Every module is trivial (the graph is prime under modular decomposition). Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeModular = (g: AnalyzerGraph, _policy?: ComputePolicy): Modular => classify(g, isPrimeGraph, "modular", "not_modular");

/**
 * Chordal and distance-hereditary. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computePtolemaic = (g: AnalyzerGraph, _policy?: ComputePolicy): Ptolemaic => classify(g, isPtolemaicGraph, "ptolemaic", "not_ptolemaic");

/**
 * Every neighbourhood is covered by two cliques. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeQuasiLine = (g: AnalyzerGraph, _policy?: ComputePolicy): QuasiLine => classify(g, isQuasiLineGraph, "quasi_line", "not_quasi_line");
