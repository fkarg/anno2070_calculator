import type { BuildingId } from './building-data';
import type { UnlockPopulations } from './island-balance';
import type { Faction } from './population';

// Keep the starter list usable before population is entered. Include both
// starting factions because the calculator does not track the faction choice.
const STARTER_BUILDINGS: readonly BuildingId[] = [
  'fishery', 'basaltExtraction', 'basaltCrusher', 'smelter', 'depot1',
  'ecoCityCenter', 'tycoonCityCenter',
];

type PopulationGate = readonly [
  faction: Faction,
  tier: number,
  count: number,
  buildings: readonly BuildingId[],
];

// Build-menu rules, separate from the thresholds for consuming a good.
// Sources: the Wiki residence unlock tables and building infoboxes
// (anno2070.fandom.com), mission walkthroughs, and
// docs/research/2026-08-31-power-eco-materials.md. Every production-chain
// building must be gated here or listed in UNGATED_BUILDINGS (tested).
const POPULATION_GATES: readonly PopulationGate[] = [
  ['eco', 0, 1, ['windPark']],
  ['eco', 0, 60, ['teaPlantation']],
  ['eco', 0, 144, ['concertHall']],
  ['eco', 1, 1, ['ironOreMine', 'coalMine', 'ironSmeltery', 'toolsWorkshop', 'treeNursery', 'sawmill', 'portAuthority', 'repairDock']],
  ['eco', 1, 360, ['farmhouse', 'riceFarm', 'healthFoodFactory', 'ecoShipyard', 'weatherControlStation']],
  ['eco', 1, 600, ['sandExtractor', 'copperMine', 'chipFactory', 'electronicsFactory', 'fireStation']],
  ['eco', 1, 750, ['educationNetwork', 'thermalPowerStation', 'munitionsFactory']],
  ['eco', 2, 1, ['limestoneQuarry', 'glassworks', 'hospital', 'harborDepot']],
  ['eco', 2, 250, ['pastaProduction', 'flourMill', 'grainFarm']],
  ['eco', 2, 950, ['offshoreWindPark', 'healthDrinkFactory', 'fruitPlantation', 'dairyFarm']],
  ['eco', 2, 1200, ['congressCenter', 'monitoringStation']],
  ['eco', 3, 1, ['ozoneMakerStation', 'policeStation', 'projectorPlant', 'rareEarthBorer', 'manganeseExcavationRobot', 'diamondHarvestingStation', 'clearanceTerminal']],
  ['eco', 3, 600, ['solarTowerGenerator']],
  ['eco', 3, 1200, ['robotFactory', 'biopolymerFactory', 'cornFarm', 'leisureCenter']],
  ['eco', 3, 1400, ['riverSewageTreatmentPlant']],
  ['tycoon', 0, 1, ['coalPowerStation', 'rotaryExcavator']],
  ['tycoon', 0, 60, ['distillery']],
  ['tycoon', 0, 144, ['casino']],
  ['tycoon', 1, 1, ['ironOreMine', 'coalMine', 'ironSmeltery', 'toolsWorkshop', 'sandExtractor', 'limestoneQuarry', 'concreteFactory', 'portAuthority', 'repairDock']],
  ['tycoon', 1, 360, ['foodSupplyFactory', 'meatFactory', 'flavorLab', 'tycoonShipyard']],
  ['tycoon', 1, 600, ['plasticsFactory', 'oilRefinery', 'oilDriller', 'fireStation']],
  ['tycoon', 1, 750, ['ministryOfTruth', 'wasteCompactor', 'munitionsFactory']],
  ['tycoon', 2, 1, ['steelworks', 'deacidificationStation', 'hospital', 'harborDepot']],
  ['tycoon', 2, 250, ['gourmetFactory', 'lobsterFarm', 'truffleFarm']],
  ['tycoon', 2, 950, ['champagneCellar', 'vineyard', 'sugarBeetPlantation']],
  ['tycoon', 2, 250, ['nuclearPowerPlant', 'uraniumMine', 'fuelElementFactory']],
  ['tycoon', 2, 1200, ['financialCenter', 'explosivesFactory', 'arsenal']],
  ['tycoon', 3, 1, ['goldRefinery', 'goldSmeltery', 'diamondHarvestingStation', 'jeweleryManufactory', 'clearanceTerminal', 'policeStation']],
  ['tycoon', 3, 600, ['co2Reservoir']],
  ['tycoon', 3, 1200, ['fatFactory', 'chemicalPlant', 'healthcareOffice', 'manganeseExcavationRobot', 'rareEarthBorer']],
  ['tycoon', 3, 1400, ['corporateHq', 'missileLaunchPad']],
  // Depot upgrades: a single forum source naming the tier, no count.
  ['eco', 1, 1, ['depot2']],
  ['tycoon', 1, 1, ['depot2']],
  ['eco', 2, 1, ['depot3']],
  ['tycoon', 2, 1, ['depot3']],
  // Tech residents imply that Tech rights have already been purchased.
  ['tech', 0, 1, ['techCityCenter', 'carbonFactory', 'marineCurrentPowerPlant', 'underwaterWarehouse', 'oilRefinery', 'oilRig']],
  ['tech', 0, 50, ['aquafarm', 'functionalFoodFactory', 'submarineBase']],
  ['tech', 0, 100, ['sugarBeetPlantation', 'coffeePlantation', 'energyDrinkFactory', 'airport', 'fuelFactory']],
  ['tech', 0, 150, ['laboratory']],
  ['tech', 1, 1, ['academy', 'copperMine', 'chipFactory', 'genFarmingLaboratory', 'coralBreeder', 'immunityDrugManufacturers', 'highTechWeaponsFactory']],
  ['tech', 1, 600, ['electronicsRecycler', 'spongeFarm', 'cyberneticFactory']],
  ['tech', 1, 750, ['underwaterRecyclingStation', 'ironMetalConverter', 'goldMetalConverter']],
  ['tech', 1, 1200, ['geothermicPowerPlant', 'informationCenter']],
  ['tech', 2, 1, ['energyTransmitter', 'laboratoryOutfitter', 'platinumMetalConverter', 'underwaterReceivingDock']],
  ['tech', 2, 600, ['bionicsFactory', 'hydraulicPlant', 'lithiumProductionFacility', 'oxidationFacility']],
  ['tech', 2, 1250, ['scienceForum']],
];

// Unlocked by research, blueprints, or events rather than population; only
// the full catalog ("Include locked or unverified") offers them.
export const UNGATED_BUILDINGS: ReadonlySet<BuildingId> = new Set<BuildingId>([
  'hydroelectricPowerPlant', // Tech blueprint
  'guardian', // event/DLC
]);

const ARRC_GATES: readonly PopulationGate[] = [
  // ARRC 2.11 SortedLevels. canBuildOn also checks the game's mod and placement.
  ['eco', 1, 1, ['sandProcessingPlant', 'woodCoalFactory']],
  ['tycoon', 1, 1, ['sandProcessingPlant', 'woodCoalFactory']],
  ['eco', 2, 1, ['fishFarm']],
  ['tycoon', 2, 1, ['fishFarm']],
  ['eco', 2, 250, ['landFlourMill']],
  ['tech', 0, 1, ['deepFishery', 'fishFarm', 'sandProcessingPlant', 'woodCoalFactory']],
  ['tech', 0, 50, ['landFunctionalFoodFactory', 'landAquafarm', 'syntheticCoalFactory']],
  ['tech', 1, 1, ['deepImmunityDrugs', 'landGeneLab', 'landCoralBreeder', 'limestoneFactory', 'deepLimestoneFactory']],
  ['tech', 1, 600, ['landCyberneticFactory', 'landSpongeFarm']],
  ['tech', 2, 1, ['landLaboratoryOutfitter']],
  ['tech', 2, 600, ['landOxidationFacility', 'landLithiumFacility', 'deepHydraulicPlant', 'deepBionicsFactory']],
];
const ALL_GATES = [...POPULATION_GATES, ...ARRC_GATES];

export function estimatedAvailableBuildings(populations: UnlockPopulations, arrc = false): ReadonlySet<BuildingId> {
  const available = new Set(STARTER_BUILDINGS);
  for (const [faction, tier, count, buildings] of arrc ? ALL_GATES : POPULATION_GATES) {
    if ((populations[faction]?.[tier] ?? 0) >= count) {
      for (const building of buildings) available.add(building);
    }
  }
  return available;
}
