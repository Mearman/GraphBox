/**
 * Probe class validators.
 */

import {
	computeProbeChordal,
	computeProbeInterval
} from "../analyzer/probe.js";
import type { TestGraph } from "../generation/generators/types.js";
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Validate the ProbeChordal property.
 * @param graph - Test graph to validate
 */
export const validateProbeChordal = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("ProbeChordal", graph, graph.spec.probeChordal?.kind, computeProbeChordal);

/**
 * Validate the ProbeInterval property.
 * @param graph - Test graph to validate
 */
export const validateProbeInterval = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("ProbeInterval", graph, graph.spec.probeInterval?.kind, computeProbeInterval);
