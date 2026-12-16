/**
 * evolutionary-algorithm-lab — public library entry point (v6.1).
 * Generic seeded GA engine + NSGA-II + algorithm race + problem suite.
 * The browser demo (main.ts) is intentionally not exported.
 */
export { Rng } from "./rng.js";
export {
  GeneticAlgorithm, defaultConfig,
  type SelectionKind, type Individual, type GaConfig, type Problem,
  type GenerationStats, type HallEntry, type Snapshot, type RunExport,
} from "./ga.js";
export {
  creatureProblem, tspProblem, textProblem, knapsackProblem,
  rastriginProblem, makeLandscapeProblem, imageProblem, neuroProblem,
  carProblem, simulateLap, simulateNeuro, routeLength, knapsackTotals,
  landscapeValue, targetHue,
  CITIES, TARGET, ITEMS, KNAPSACK_CAPACITY, IMAGE_BLOBS, TRACK, TRACK_LENGTH,
  NEURO_INPUTS, NEURO_HIDDEN, NEURO_OUTPUTS, NEURO_GENES,
  type Creature, type City, type Item, type Blob, type Car, type TrackSector,
  type LandscapeKind,
} from "./problems.js";
export {
  runRace, type RacerKind, type RacePoint, type RacerResult, type RaceResult,
} from "./race.js";
export {
  Nsga2, dominates, nondominatedSort, crowdingDistance, objectivesOf,
  itemVolume, violation, PARETO_WEIGHT_CAP, PARETO_VOLUME_CAP,
  type Objectives, type ParetoIndividual,
} from "./pareto.js";
export {
  PRESENTATION_STEPS, PRESENTATION_TOTAL_SECONDS, type PresentationStep,
} from "./presentation.js";
export {
  optimizeSchedule, optimizeDelivery, optimizeMarketing, optimizeProduction,
  parseEmployeesCsv, parseStopsCsv, parseChannelsCsv, parseProductsCsv, parseCsv,
  scheduleToCsv, deliveryToCsv, marketingToCsv, productionToCsv,
  evaluateSchedule, evaluateDelivery, repairSchedule, repairAllocation,
  channelRevenue, productionProfit, savingsPercent, buildReportHtml,
  SAMPLE_EMPLOYEES, SAMPLE_STOPS, SAMPLE_FLEET, SAMPLE_CHANNELS, SAMPLE_BUDGET,
  SAMPLE_PRODUCTS, SAMPLE_CAPACITY, SAMPLE_CSVS,
  type Employee, type Stop, type Channel, type Product, type FleetConfig,
  type ScheduleResult, type DeliveryResult, type MarketingResult, type ProductionResult,
} from "./business.js";
export const VERSION = "6.2.0";
export * from "./company.js";
export * from "./api.js";
export {
  logoProblem, logoSvg, logoFitness, logoFitnessParts, evolveLogos, LOGO_GENES, LOGO_PATTERN_PRIORS,
  type LogoGenome, type LogoFitnessParts, type LogoCandidate, type LogoEvolutionResult,
} from "./logo.js";
