/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 4 - CROSS-CUTTING: PASTURE
 * STEP 02: CLASS AREAS FOR SAMPLING
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Calculates the area per class (Classes 15 and 27) used to size the
 *                training sample draw of the next script. Uses the stable pixels or a
 *                reference year.
 * @inputs        - Region vector (regiones_pastos)
 *                - Pasture integration image (integracion_pastos)
 *                - Step 1 stable pixels (pixeles_estables)
 * @outputs       - Earth Engine Asset: FeatureCollection of class areas
 *                  saved to step_02
 * ==============================================================================
 */


/**
 * ==============================================================================================
 * PARÁMETROS DE USUARIO
 * Ajuste los parámetros según la región y fuente de referencia
 * ==============================================================================================
 */
var param = {
  pais: 'COLOMBIA',
  regionId: 30112,

  clases: [15, 27],

  referenceYear: '',
  estable: true,                 // true = usa píxeles estables | false = año de referencia

  versionInputME: 1,             // versión de entrada de muestras estables
  driveFolder: 'RAISG-EXPORT-C8',

  ciclo: 'ciclo-1'
};


/**
 * ==============================================================================================
 * IMPORTACIÓN DE MÓDULOS Y UTILIDADES
 * ==============================================================================================
 */
var paths_directory = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionDirectories.js'
).paths;

var paths_functions = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionFunctions.js'
);

var leyendaPanel = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/utils/leyendaC4'
);

var palette = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/Palettes.js'
).get('colombiaCol4');


/**
 * ==============================================================================================
 * VARIABLES GLOBALES Y PATHS
 * ==============================================================================================
 */
var getAreas            = paths_functions.getAreas;
var getMosaic           = paths_functions.getMosaic;
var exportFeaturesAreas = paths_functions.exportFeaturesAreas;
var getRegion           = paths_functions.getRegion;

var regions             = paths_directory.regiones_pastos;
var previousCollection = paths_directory.amazonia_coleccion;
var integracion_pastos  = paths_directory.integracion_pastos;

var basePath            = paths_directory.step_02;
var referenceImage      = integracion_pastos;
var stablePixels        = paths_directory.pixeles_estables;


/**
 * ==============================================================================================
 * DEFINICIÓN DE REGIÓN DE ANÁLISIS
 * ==============================================================================================
 */
var version    = getVersion(param.ciclo);
var region     = getRegion(regions, '', param.regionId);

var rasterMask = region.rasterMask;
var country    = param.pais;

var classes    = param.clases;


/**
 * ==============================================================================================
 * CONSTRUCCIÓN DE NOMBRES BASE
 * ==============================================================================================
 */
var baseName = country +
  '-PASTOS-' + param.ciclo.toUpperCase() +
  '-' + param.regionId +
  '-' + param.versionInputME.toString();

var CampoPais = 'Pais';


/**
 * ==============================================================================================
 * DEFINICIÓN DE IMAGEN DE REFERENCIA
 *  - Usa píxeles estables o
 *  - Clasificación de un año específico
 * ==============================================================================================
 */
var reference;

if (param.estable) {

  reference = ee.Image(stablePixels + 'ME-' + baseName);

} else {

  reference = ee.Image(areferenceImage)
    .select('classification_' + param.referenceYear.toString())
    .updateMask(rasterMask);

  reference = reference
    .eq(15)
    .selfMask()
    .multiply(15);
    // .remap(originalClasses,newClasses)
}

reference = reference.clip(region.vector);


/**
 * ==============================================================================================
 * CÁLCULO DE ÁREAS POR CLASE
 * ==============================================================================================
 */
var areas = getAreas(reference, classes, region.vector);

print('Capa de áreas por clase', areas);


/**
 * ==============================================================================================
 * VISUALIZACIÓN
 * ==============================================================================================
 */
Map.addLayer(
  reference,
  {
    min: 0,
    max: palette.length - 1,
    palette: palette
  },
  'reference'
);


/**
 * ==============================================================================================
 * EXPORTACIÓN DE ESTADÍSTICAS A GOOGLE DRIVE
 * ==============================================================================================
 */
var tableName =
  'ACR-' + country +
  '-PASTOS-' + param.ciclo.toUpperCase() +
  '-' + param.regionId +
  '-' + version.outputVCalcArea.toString();

exportFeaturesAreas(
  areas,
  tableName,
  basePath + tableName,
  param.driveFolder
);


/**
 * ==============================================================================================
 * FUNCIÓN: ASIGNACIÓN DE VERSIONES POR CICLO
 * ==============================================================================================
 */
function getVersion(cicle) {

  var version = {

    'ciclo-1': {
      inputVPixelesEstables: 1,
      outputVCalcArea: 1
    },

    'ciclo-2': {
      inputVPixelesEstables: 2,
      outputVCalcArea: 2
    }

  };

  return version[cicle];
}
