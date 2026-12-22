/**
 * Probe classes. Recognition is not implemented, so only members of the base class are classified and no graph is reported as a non-member.
 */

import type { ProbeChordal, ProbeInterval } from "../generation/spec/probe.js";
import { classify, isChordalGraph, isIntervalGraph } from "./recognition";
import type { AnalyzerGraph, ComputePolicy } from "./types.js";

/**
 * Probe chordal for chordal graphs, otherwise unconstrained. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeProbeChordal = (g: AnalyzerGraph, _policy?: ComputePolicy): ProbeChordal => classify(g, (graph) => isChordalGraph(graph) || undefined, "probe_chordal", "not_probe_chordal");

/**
 * Probe interval for interval graphs, otherwise unconstrained. Unconstrained for graphs that are not simple and undirected.
 * @param g - Analyzer graph
 * @param _policy - Computation policy (unused)
 */
export const computeProbeInterval = (g: AnalyzerGraph, _policy?: ComputePolicy): ProbeInterval => classify(g, (graph) => isIntervalGraph(graph) || undefined, "probe_interval", "not_probe_interval");
