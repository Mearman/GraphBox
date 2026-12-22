/**
 * Perfect graph variant validators.
 */

import {
	computeModular,
	computePtolemaic,
	computeQuasiLine
} from "../analyzer/perfect-variants.js";
import type { TestGraph } from "../generation/generators/types.js";
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Validate the Modular property.
 * @param graph - Test graph to validate
 */
export const validateModular = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("Modular", graph, graph.spec.modular?.kind, computeModular);

/**
 * Validate the Ptolemaic property.
 * @param graph - Test graph to validate
 */
export const validatePtolemaic = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("Ptolemaic", graph, graph.spec.ptolemaic?.kind, computePtolemaic);

/**
 * Validate the QuasiLine property.
 * @param graph - Test graph to validate
 */
export const validateQuasiLine = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("QuasiLine", graph, graph.spec.quasiLine?.kind, computeQuasiLine);
