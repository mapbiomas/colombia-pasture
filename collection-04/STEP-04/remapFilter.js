/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 4 - CROSS-CUTTING: PASTURE
 * STEP 04: REMAP FILTER
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Remaps pasture pixels (Class 15) to other classes using external
 *                reference geometries (period and change codes) and overlap with the
 *                reference collection classes in specific years.
 * @inputs        - Classification ImageCollection (pastos_class)
 *                - Region vector (regiones_pastos)
 *                - Reference polygons (sinchi_pastos_*)
 *                - Reference collection integration image
 * @outputs       - Earth Engine Asset: remapped classification image
 *                  saved to filtros_pastos_c1
 * ==============================================================================
 */

// ==============================================================================================
// 0. PREPARACIÓN DE INSITIOS (GEOMETRÍAS)
// ==============================================================================================

// Definición de geometrías externas para el remap
// Se define antes de param para poder ser incluido en la lista de configuración
var regionId_pre = 30112; 

var paths_directory_pre = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionDirectories.js').paths;
var paths_functions_pre = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionFunctions.js');
var getRegion_pre = paths_functions_pre.getRegion;

var regions_pre      = getRegion_pre(paths_directory_pre.regiones_pastos, '', regionId_pre);
var regionsLayer_pre = regions_pre.vector;

var corine = ee.FeatureCollection("projects/ee-nome-projeto-c/assets/sinchi_pastos_30103")
                .filterBounds(regionsLayer_pre);

var herb = corine.filter(ee.Filter.eq('codigo', 314))
                 .map(function(fea){
                    return fea.set('periodo','1985,2025').set('remap','15,27').set('value',1);
                 });

// ==============================================================================================
// 1. PARÁMETROS DE CONFIGURACIÓN
// ==============================================================================================

var param = {
  regionId: regionId_pre,
  country: 'COLOMBIA',
  year_view: [1996, 1997, 1998, 1999, 2022, 2023, 2024], // Años para visualización
  version_input: 5,
  version_output: 6,
  transversal_id: 15,
  
  // Lista de FeatureCollections con atributos 'periodo' y 'remap'
  remapGeometry: [ 
    // herb 
    //, palmaCorine // Agregar otras capas aquí si es necesario
  ],
  
  // Diccionario de Clases Generales a remapear a 27 (No Observado)
  // Formato: ID_CLASE: [AÑO_INICIO, AÑO_FIN]
  clasesGnral: {
      12: [1985, 2025],
      13: [2020, 2025],
      6:  [2020, 2025],
      29: [2020, 2025],
      68: [2020, 2025],
      11: [2020, 2025],
      23: [2020, 2025],
      33: [2020, 2025],
      // 25:[2020,2025],
  },
  
  exportOpcion: {
      DriveFolder: 'FILTROS-TRANSVERSALES',
      exportClasifToDrive: false,
      exportEstadistica: false,
  }
};

var transversales = {
  15: 'PASTOS',
  18: 'AGRICULTURA',
  24: 'URBANO',
  30: 'MINERIA',
  27: 'NO OBSERVADO'
};

// ==============================================================================================
// 2. IMPORTACIÓN DE MÓDULOS Y DEFINICIÓN DE VARIABLES
// ==============================================================================================

// Directorios y Funciones
var paths_directory = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionDirectories.js').paths;
var paths_functions = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionFunctions.js');
var palette = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/Palettes.js').get('colombiaCol4');

// Rutas de assets
var _regions        = paths_directory.regiones_pastos;
var result_class    = paths_directory.pastos_class;
var output_ciclo1   = paths_directory.filtros_pastos_c1;
var last_collection = paths_directory.last_collection;

// Funciones importadas generales
var getRegion = paths_functions.getRegion;
var getMosaic = paths_functions.getMosaic;
var all_years = paths_functions.all_years; 
var duplicateBands = paths_functions.duplicateBands;

// Variables Globales
var regionId         = param.regionId;
var transversal_id   = param.transversal_id;
var transversal_name = transversales[transversal_id];
var country          = param.country;
var yearsPreview     = param.year_view;
var years            = all_years; // Usamos todos los años por defecto

var regions          = getRegion(_regions, '', regionId);
var regionsLayer     = regions.vector;
var regionsRaster    = regions.rasterMask;

// Mosaicos para preprocesamiento y visualización
var mosaics = getMosaic(regionsLayer);

// Preparación de Colección de Referencia (Integración)
var integrate_col = ee.Image(last_collection).clip(regionsLayer);
var years_duplicate = 2;
integrate_col = duplicateBands(integrate_col, years_duplicate);

print('Colección Referencia (integrate_col):', integrate_col);

// ==============================================================================================
// 3. PROCESAMIENTO
// ==============================================================================================

// 3.1. Carga de la clasificación de entrada
// ----------------------------------------------------------------------------------------------
var image_transversal;

if (param.version_input == 1) { 
  image_transversal = ee.ImageCollection(result_class)
    .filter(ee.Filter.eq('region', regionId))
    .mosaic();
} else {
  image_transversal = ee.ImageCollection(output_ciclo1)
    .filter(ee.Filter.eq('code_region', regionId))
    .filter(ee.Filter.eq('version', param.version_input))
    .filter(ee.Filter.neq('descripcion', 'gapfill metadata'))
    .mosaic();
}

var image_FE = image_transversal;
print('INPUT (Imagen Original):', image_FE);


// 3.2. Preparación de Bandas y Normalización
// ----------------------------------------------------------------------------------------------
var bandNames = ee.List(
    years.map(function (year) {
        return 'classification_' + String(year);
    })
);

// Generar histograma y máscara para asegurar consistencia
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image_FE.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);

var bandsDictionary = bandsOccurrence.map(function (key, value) {
    return ee.Image(
        ee.Algorithms.If(
            ee.Number(value).eq(2),
            image_FE.select([key]).byte(),
            ee.Image().rename([key]).byte().updateMask(image_FE.select(0))
        )
    );
});

var imageAllBands = ee.Image(
    bandNames.iterate(function (band, image) {
        return ee.Image(image).addBands(bandsDictionary.get(ee.String(band)));
    },
    ee.Image().select()
    )
);

image_FE = imageAllBands;


// 3.3. Lógica de Remap 1: Por Geometría (Atributos)
// ----------------------------------------------------------------------------------------------
var filtered = ee.Image([]); // Iniciar imagen vacía para reconstruir
var temp1, temp2, prop, cont;
var atrib = [];

// Paso A: Obtener metadatos de las geometrías
param.remapGeometry.forEach(function(geo){
  // Se asume que todas las features de la colección tienen las mismas propiedades
  // y se lee la primera para configurar el remap global de esa capa.
  temp1 = geo.getInfo().features[0].properties;
  temp2 = temp1.periodo.split(',');
  temp1 = temp1.remap.split(',');
  
  atrib.push({
    from: parseInt(temp1[0]),
    to:   parseInt(temp1[1]),
    FIni: temp2[0],
    FFin: temp2[1],
  });
});

print('Atributos de Remap Geométrico:', atrib);

// Paso B: Aplicar remap año por año
var geom_remaps = param.remapGeometry;

years.forEach(function(y){
  temp1 = image_FE.select('classification_' + y);
  cont = 0;
  
  geom_remaps.forEach(function(geo){
    prop = atrib[cont];
    
    // Verificar si el año actual está dentro del rango del remap
    if ((prop.FIni <= y) && (y <= prop.FFin)){
      
      geo = geo.map(function(fea){ return fea.set('value', 1) });
      
      var geo_raster = geo
        .reduceToImage(['value'], ee.Reducer.first())
        .clipToBoundsAndScale({
          geometry: geo.geometry(),
          scale: 30
        });
      
      // Crear máscara donde coincide el valor 'from' dentro de la geometría
      geo_raster = geo_raster.where(temp1.eq(prop.from), prop.from)
                             .eq(prop.from).selfMask().multiply(prop.from);

      temp2 = geo_raster;
      
      // Aplicar el cambio al valor 'to'
      temp1 = temp1.where(temp2.eq(prop.from), prop.to);
    }
    cont = cont + 1;
  });
  
  // Reconstruir la imagen filtrada banda por banda
  filtered = filtered.addBands(temp1);
});

// 3.4. Lógica de Remap 2: Por Clases Generales (Referencia)
// ----------------------------------------------------------------------------------------------
print('Configuración Clases General:', param.clasesGnral);
var keys = Object.keys(param.clasesGnral);

function generateYearRange(start, end) {
  var years = [];
  for (var year = start; year <= end; year++) {
    years.push('classification_' + year);
  }
  return years;
}

keys.forEach(function(k){
  var years_remap = generateYearRange(param.clasesGnral[k][0], param.clasesGnral[k][1]);
  
  // Seleccionar bandas correspondientes en la imagen de referencia y en la filtrada
  var integration_remap = integrate_col.select(years_remap);
  var filtered2_remap   = filtered.select(years_remap);
  
  // Remapear a 27 si la referencia dice que es clase K pero la clasificación actual dice Pastos (15)
  var filtered_remaped = filtered2_remap.where(
      integration_remap.eq(ee.Number.parse(k)).and(filtered2_remap.eq(15)), 
      27
  );
  
  // Actualizar las bandas en la imagen principal
  filtered = filtered.addBands(filtered_remaped, years_remap, true);
});

// Finalizar imagen
filtered = filtered.select(bandNames).updateMask(regionsRaster);


// ==============================================================================================
// 4. VISUALIZACIÓN
// ==============================================================================================

Map.setOptions('SATELLITE');

var vis = {
    'min': 0,
    'max': palette.length -1,
    'palette': palette
};

yearsPreview.forEach(function(year){
  
  var year_mosaic = mosaics
                      .filter(ee.Filter.eq('year', year))
                      .mosaic();
 
  // Visualizaciones específicas de mosaicos (Green, Beta, Gamma, Phi, Red)
  Map.addLayer(year_mosaic,{
      'bands': ['swir1_median', 'nir_median', 'red_median'],
      'gain': [0.08, 0.06, 0.08],
      'gamma': 0.65
  }, 'Mosaic Green - ' + year, false); 
  
  Map.addLayer(year_mosaic, {
        'bands': [ 'swir2_median', 'swir1_median', 'red_median'],
        'gain': [0.1, 0.06, 0.1],
        //'gamma': 0.65
    }, 'Mosaic Beta - ' + year, false);

  Map.addLayer(year_mosaic, {
        'bands': [ 'nir_median', 'swir1_median', 'red_median'],
        'gain': [0.05, 0.04, 0.08],
        'gamma': 0.45
    }, 'Mosaic Gamma ɣ - ' + year, false);  
    
  Map.addLayer(year_mosaic, {
        'bands': [ 'swir2_median', 'nir_median', 'blue_median'],
        'gain': [0.05, 0.04, 0.08],
        //'gamma': 0.45
    }, 'Mosaic Phi φ - ' + year, false);
    
  Map.addLayer(year_mosaic, {
        'bands': [ 'nir_median','swir1_median', 'red_median'],
        'gain': [0.06, 0.08, 0.2],
        //'gamma': 0.65
    }, 'Mosaic Red - ' + year, false);  
    
  
  var select_band = 'classification_' + year;
  
  // Referencia
  Map.addLayer(integrate_col.select(select_band), vis, 'Coleccion Ref (' + year + ')', false);
  
  // Comparativa Input vs Output
  var image_FE_check = image_FE.select(select_band).eq(15).selfMask();
  var filtered_check = filtered.select(select_band).eq(15).selfMask();
  
  Map.addLayer(image_FE_check, {palette:['5d2e5e']}, 'Original (Pasto) ' + year, false);
  Map.addLayer(filtered_check, {palette:['5d2e5e']}, 'Filtrado (Pasto) ' + year, false);
});


// ==============================================================================================
// 5. EXPORTACIÓN
// ==============================================================================================

var name_output = transversal_name + '-' + country + '-' + regionId + '-' + param.version_output;

// Configurar metadatos
filtered = filtered
    .set({
      code_region: regionId,
      pais: country,
      version: param.version_output,
      descripcion: 'remap',
      cover: transversal_name
    }); 

print('OUTPUT (Remap Result): ', filtered);

// Exportar a Asset
Export.image.toAsset({
  image: filtered,
  description: name_output,
  assetId:  output_ciclo1 + '/' + name_output,
  pyramidingPolicy: { '.default': 'mode' },
  region: regionsLayer.geometry().bounds(),
  scale: 30,
  maxPixels: 1e13
});

// Exportar a Google Drive (Opcional)
if(param.exportOpcion.exportClasifToDrive){
  Export.image.toDrive({
    image: filtered.toInt8(),
    description: 'DRIVE-' + name_output,
    folder: param.exportOpcion.DriveFolder,
    scale: 30,
    maxPixels: 1e13,
    region: regionsLayer.geometry().bounds()
  });
}

// ----------------------------------------------------------------------------------------------
// Funciones Auxiliares de Exportación
// ----------------------------------------------------------------------------------------------

/**
 * Función para generar las estadísticas de cobertura por año y clase
 */
function getAreas(image, region) {

  var pixelArea = ee.Image.pixelArea();
  
  var reducer = {
    reducer: ee.Reducer.sum(),
    geometry: region.geometry(),
    scale: 30,
    maxPixels: 1e13
  };
  
  var bandNames = image.bandNames();
  var classIds = ee.List.sequence(0, 34);
  
  bandNames.evaluate( function(bands, error) {
    if(error) print(error.message);
    var yearsAreas = [];
  
    bands.forEach(function(band) {
      var year = ee.String(band).split('_').get(1),
          yearImage = image.select([band]);
      
      var covers = classIds.map(function(classId) {
        classId = ee.Number(classId).int8();
        var yearCoverImage = yearImage.eq(classId),
            coverArea = yearCoverImage.multiply(pixelArea).divide(1e6);
        return coverArea.reduceRegion(reducer).get(band);
      }).add(year);
  
      var keys = classIds.map(function(item) {
        item = ee.Number(item).int8();
        var stringItem = ee.String(item);
        stringItem = ee.Algorithms.If(
          item.lt(10),
          ee.String('ID0').cat(stringItem),
          ee.String('ID').cat(stringItem)
        );
        return ee.String(stringItem);
      }).add('year');
      
      var dict = ee.Dictionary.fromLists(keys, covers);
      yearsAreas.push( ee.Feature(null, dict) );
    });
    
    yearsAreas = ee.FeatureCollection(yearsAreas);
    
    Export.table.toDrive({
      collection: yearsAreas,
      description: 'ESTADISTICAS-' + name_output,
      fileFormat: 'CSV',
      folder: param.exportOpcion.DriveFolder
    });
  });
}

// Generar estadísticas de cobertura (Si está activo en param)
if(param.exportOpcion.exportEstadistica){
  getAreas(filtered, regionsLayer);
}