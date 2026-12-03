/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 4 - CROSS-CUTTING: PASTURE
 * STEP 01: REFERENCE AREAS
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Calculates the stable pasture pixels (Class 15) of the integration
 *                image and exports them as the reference mask used to draw training
 *                samples. Supports exclusion and inclusion areas.
 * @inputs        - Region vector (regiones_pastos)
 *                - Pasture integration image (integracion_pastos)
 *                - Previous collection (amazonia_coleccion)
 *                - Exclusion / inclusion polygons (Code Editor imports)
 * @outputs       - Earth Engine Asset: stable pixels image
 *                  saved to pixeles_estables
 * ==============================================================================
 */


/**
 * ==============================================================================================
 * PARÁMETROS DE USUARIO
 * Ajuste los parámetros a continuación para generar la imagen de píxeles estables
 * ==============================================================================================
 */
var param = {
  pais: 'COLOMBIA',
  regionId: 30112,
  cantPixeleEstables: 40,
  yearsPreview: [1985, 2021, 2022],
  versioinput: 1,
  versionoutput: 1,   // Versión de salida de píxeles estables

  exclusion: {
    years: [],
    classes: [],
    polygons: [Exc15],
    shape: ''
  },

  driveFolder: 'DRIVE-EXPORT-C4'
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
var regions             = paths_directory.regiones_pastos;
var previousCollection = paths_directory.amazonia_coleccion;
var integracion_pastos  = paths_directory.integracion_pastos;
var out_pixelesStables  = paths_directory.pixeles_estables;


/**
 * ==============================================================================================
 * DEFINICIÓN DE REGIÓN DE ANÁLISIS
 * ==============================================================================================
 */
regions = ee.FeatureCollection(regions)
  .filter(ee.Filter.eq('id_regionc', param.regionId));


/**
 * ==============================================================================================
 * PREPROCESAMIENTO DE LA CAPA DE PASTOS
 * ==============================================================================================
 */
integracion_pastos = ee.Image(integracion_pastos)
  .eq(15)
  .clip(regions);


/**
 * ==============================================================================================
 * CÁLCULO DE PÍXELES ESTABLES
 * ==============================================================================================
 */
var acumulado = integracion_pastos.reduce(ee.Reducer.sum());

var pixeles_estables = acumulado
  .eq(param.cantPixeleEstables)
  .selfMask();


/**
 * ==============================================================================================
 * EXCLUSIÓN MEDIANTE POLÍGONOS
 * ==============================================================================================
 */
var polygons = param.exclusion.polygons;

var stablePixels = remapWithPolygons(
  pixeles_estables,
  polygons
);


/**
 * ==============================================================================================
 * POSTPROCESAMIENTO DE CLASES
 * ==============================================================================================
 */
stablePixels = stablePixels
  .multiply(15)
  .unmask();
// .clip(regions)

stablePixels = stablePixels
  .where(stablePixels.eq(0), 27);


/**
 * ==============================================================================================
 * VISUALIZACIÓN EN MAPA
 * ==============================================================================================
 */
var mosaics = getMosaic(regions);

param.yearsPreview.forEach(function(year){
  var yearMosaic = mosaics.filter(ee.Filter.eq('year',year))
  
  Map.addLayer(yearMosaic, {
      bands: ['swir1_median', 'nir_median', 'red_median'],
      gain: [0.08, 0.06, 0.2]
    }, 
    'MosaicGreen ' + year, 
    false
  )
  
  Map.addLayer(
    yearMosaic,
    {
      bands: ['nir_median', 'swir1_median', 'red_median'],
      gain: [0.06, 0.08, 0.2]
    },
    'MosaicRed ' + year, false
  );
})
Map.addLayer(
  acumulado,
  {
    min: 0,
    max: 41,
    palette: ['#ffffff', '#edde8e', '#dcbe20', '#b39700']
  },
  'acumulado pastos'
);

// Map.addLayer(pixeles_estables, {palette: ['#ff9300']}, 'pixeles estables');

Map.addLayer(
  stablePixels.eq(15).selfMask(),
  { palette: '#edde8e' },
  'stablePixels'
);

Map.addLayer(
  regions.style({
    fillColor: '00000000',
    color: 'red'
  }),
  {},
  'region ' + param.regionId
);


/**
 * ==============================================================================================
 * CÁLCULO DE ÁREAS
 * ==============================================================================================
 */
var areas = getAreas(
  stablePixels,
  [15],
  regions
);

print('ha pixeles estables ', ee.Number(areas.first().get('ID15')).multiply(100));
print('integracion_pastos', integracion_pastos);


/**
 * ==============================================================================================
 * EXPORTACIÓN A ASSET
 * ==============================================================================================
 */
var countryRegion = param.pais + '-PASTOS-CICLO-1-' + param.regionId;
var imageName     = 'ME-' + countryRegion + '-' + param.versionoutput;
var assetId       = out_pixelesStables + imageName;

Export.image.toAsset({
  image: stablePixels.toInt8(),
  description: imageName,
  assetId: assetId,
  scale: 30,
  pyramidingPolicy: {
    '.default': 'mode'
  },
  maxPixels: 1e13,
  region: regions.geometry().bounds()
});


/**
 * ==============================================================================================
 * FUNCIÓN: REMAPEO INTERACTIVO CON POLÍGONOS
 *
 * Remapea valores de píxeles en zonas delimitadas por polígonos
 * dibujados con las herramientas de edición de GEE
 * ==============================================================================================
 */
function remapWithPolygons(stablePixels, polygons) {

  if (polygons.length > 0) {

    polygons.forEach(function (polygon) {

      var excluded = polygon.map(function (layer) {

        var area = stablePixels.clip(layer);

        var from = ee.String(layer.get('original')).split(',');
        var to   = ee.String(layer.get('new')).split(',');

        from = from.map(function (item) {
          return ee.Number.parse(item);
        });

        to = to.map(function (item) {
          return ee.Number.parse(item);
        });

        return area.remap(from, to);
      });

      excluded = ee.ImageCollection(excluded).mosaic();

      stablePixels = excluded
        .unmask(stablePixels)
        .rename('reference');

      // stablePixels = stablePixels.mask(stablePixels.neq(27));
    });

  } else {
    stablePixels = stablePixels;
  }

  return stablePixels.selfMask();
}
