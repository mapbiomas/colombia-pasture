/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 04: TEMPORAL FILTER
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Applies a temporal filter to the cycle 2 classification time series to
 *                remove isolated year-to-year class changes.
 * @inputs        - Classification image (clasificacion-ciclo2/ or clasificacion-ciclo2-ft/)
 *                - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Mosaic ImageCollections (mosaics_col)
 * @outputs       - Earth Engine Asset: filtered classification image
 *                  saved to PASTOS/clasificacion-ciclo2-ft/
 * ==============================================================================
 */

var param = {
  country: 'COLOMBIA',
  regionId: 30146,
  year: 2023,
  inputCollection: 'clasificacion-ciclo2-ft',  // Sólo 'clasificacion-ciclo2' 'clasificacion-ciclo2-ft'
  inputVersion: '23',
  outputVersion: '24',
  optionalFilters: {
    fourYears: true,    //  true, false,
    fiveYears: true,   //  true, false,
  }
};



// params
var country = param.country;
var regionId = param.regionId;
var cover = param.cover;
var inputCollection = param.inputCollection;
var inputVersion = param.inputVersion;
var outputVersion = param.outputVersion;
var year = param.year;
var optionalFilters = param.optionalFilters;
var first =  [15,];              //Filtro de primer año
var last =   [];              //Filtro de ultimo año // En el ejemplo no se aplica el filtro
var middle = [15,27,15];       //Filtro de años intermedios


/**
 * Imports
 */


// input collection
var paths =require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
// colors
var palette = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-5/modules/Palettes.js').get('ColombiaCol1');

//print(palette)
var path;

// regions
var regionsLayer =  ee.FeatureCollection('projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2')
                  .filterMetadata("id_regionc","equals",param.regionId)
                  .map(function(item) { return item.set('version', 1) });

var regionsRaster = regionsLayer
  .reduceToImage(['version'], ee.Reducer.first());


// input collection
var fullRegion = 'COLOMBIA-PASTOS-CICLO-2-'+ regionId+ '-' + inputVersion ;

if(inputCollection=='clasificacion-ciclo2-ft'){
  
  fullRegion = 'PASTOS-'+ country+'-'+regionId+ '-' + inputVersion ;
  
}
//clasificacion-ciclo2-ft/PASTOS-COLOMBIA-30112-24


var inputDir = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/' + inputCollection;
var classification = ee.Image(inputDir+'/'+fullRegion);


var image = classification;

print("classification",classification)

// mosaics
//// SE CARGAN LOS MOSAICOS 
var mosaicCollections = paths.mosaics_col.map(function(path){
return ee.ImageCollection(path)
})
var mosaicCollections = mosaicCollections[0]
                      .merge(mosaicCollections[1])
                      .merge(mosaicCollections[2])
                      .merge(mosaicCollections[3])
                      .filter(ee.Filter.eq('country','COLOMBIA'))

var mosaics = getMosaic(paths, mosaicCollections, regionsLayer)
            
var mosaic = mosaics
  .filterMetadata('year', 'equals', year);
  
print("mosaic",mosaic)

//Map.addLayer(mosaic)

var years = [
  1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993, 1994, 1995, 1996, 
  1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 
  2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020,
  2021, 2022, 2023, 2024, 2025
];



/**
 * Setup masked bands to original image
 */
var bandnameReg = image.bandNames();
var bands = bandnameReg.getInfo();
var classif = ee.Image(0);

var bandNames = ee.List(
  years.map(function (year) {
    return 'classification_' + String(year);
  })
);

if(bands[0] === 'constant') bands = bands.slice(1);

bands.forEach(
  function (bandName) {
    var year = parseInt(bandName.split('_')[1], 10);
    
    var nodata = ee.Image(27);
    
    var mosaic =  mosaics
      .filterMetadata('year', 'equals', year);
    
    var mosaicBand = mosaic
      .select('swir1_median')
      .mosaic()
      .updateMask(regionsRaster);
    
    nodata = nodata.updateMask(mosaicBand);

    var newImage = ee.Image(0)
      .updateMask(regionsRaster)
      .where(nodata.eq(27), 27)
      .where(
        image.select(bandName).eq(1), 1
      );
    
    var band0 = newImage.updateMask(newImage.unmask().neq(0));

    classif = classif.addBands(band0.rename(bandName));
  }
);

image = classif.select(bandnameReg);

// generate a histogram dictionary of [bandNames, image.bandNames()]
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);

// insert a masked band 
var bandsDictionary = bandsOccurrence
  .map( function (key, value) {
    return ee.Image(
      ee.Algorithms.If(
        ee.Number(value).eq(2),
        image.select([key]).byte(),
        ee.Image().rename([key]).byte().updateMask(image.select(0))
      )
  )}
);

// convert dictionary to image
var imageAllBands = ee.Image(
    bandNames.iterate(
        function (band, image) {
            return ee.Image(image).addBands(bandsDictionary.get(ee.String(band)));
        },
        ee.Image().select()
    )
);



// setup temporal masks 
var mask3 = function(valor, ano, imagem){
  var prev = 'classification_' + (parseInt(ano, 10) - 1);
  var curr = 'classification_' + (parseInt(ano, 10));
  var next = 'classification_' + (parseInt(ano, 10) + 1);
  
  var mask = imagem
    .select(prev).eq (valor)
      .and(imagem.select(curr).neq(valor))
      .and(imagem.select(next).eq (valor));
  
  var muda_img = imagem.select(curr)
    .mask(mask.eq(1)).where(mask.eq(1), valor);
    
  var img_out = imagem
    .select(curr).blend(muda_img);
  
  return img_out;
};


var mask4 = function(valor, ano, imagem){
  var prev = 'classification_' + (parseInt(ano, 10) - 1);
  var curr = 'classification_' + (parseInt(ano, 10));
  var next = 'classification_' + (parseInt(ano, 10) + 1);
  var nex2 = 'classification_' + (parseInt(ano, 10) + 2);
  
  var mask = imagem
    .select(prev).eq (valor)
      .and(imagem.select(curr).neq(valor))
      .and(imagem.select(next).neq(valor))
      .and(imagem.select(nex2).eq (valor));
  
  var muda_img  = imagem.select(curr)
    .mask(mask.eq(1)).where(mask.eq(1), valor);  
  
  var muda_img1 = imagem
    .select(next).mask(mask.eq(1)).where(mask.eq(1), valor); 

  var img_out = imagem.select(curr).blend(muda_img).blend(muda_img1);

  return img_out;
};

var mask5 = function(valor, ano, imagem){
  var prev = 'classification_' + (parseInt(ano, 10) - 1);
  var curr = 'classification_' + (parseInt(ano, 10));
  var next = 'classification_' + (parseInt(ano, 10) + 1);
  var nex2 = 'classification_' + (parseInt(ano, 10) + 2);
  var nex3 = 'classification_' + (parseInt(ano, 10) + 3);

  var mask = imagem
    .select(prev).eq (valor)
      .and(imagem.select(curr).neq(valor))
      .and(imagem.select(next).neq(valor))
      .and(imagem.select(nex2).neq(valor))
      .and(imagem.select(nex3).eq (valor));
  
  var muda_img  = imagem
    .select(curr).mask(mask.eq(1)).where(mask.eq(1), valor);  
  
  var muda_img1 = imagem
    .select(next).mask(mask.eq(1)).where(mask.eq(1), valor);  
  
  var muda_img2 = imagem
    .select(nex2).mask(mask.eq(1)).where(mask.eq(1), valor);  
  
  var img_out = imagem
    .select('classification_'+ano)
    .blend(muda_img).blend(muda_img1).blend(muda_img2);
  
  return img_out;
};


var anos3 = [
  '1986','1987','1988','1989','1990','1991','1992','1993','1994','1995',
  '1996','1997','1998','1999','2000','2001','2002','2003','2004','2005',
  '2006','2007','2008','2009','2010','2011','2012','2013','2014','2015',
  '2016','2017','2018','2019','2020','2021','2022','2023','2024'
];


var anos4 = anos3.slice(0, -1);

var anos5 = anos4.slice(0, -1);


var window5years = function(imagem, valor){
  var img_out = imagem.select('classification_1985');
   
  for (var i_ano=0;i_ano<anos5.length; i_ano++){  
    var ano = anos5[i_ano];  
    img_out = img_out.addBands(mask5(valor,ano, imagem));
  }
  img_out = img_out.addBands(imagem.select('classification_2023'));
  img_out = img_out.addBands(imagem.select('classification_2024'));
  img_out = img_out.addBands(imagem.select('classification_2025'));
     
  return img_out;
};

var window4years = function(imagem, valor){
  var img_out = imagem.select('classification_1985');
  
  for (var i_ano=0;i_ano<anos4.length; i_ano++){  
    var ano = anos4[i_ano];  
    img_out = img_out.addBands(mask4(valor,ano, imagem));
  }
  img_out = img_out.addBands(imagem.select('classification_2024'));
  img_out = img_out.addBands(imagem.select('classification_2025'));
  
  return img_out;
};

var window3years = function(imagem, valor){
  var img_out = imagem.select('classification_1985');
  
  for (var i_ano=0;i_ano<anos3.length; i_ano++) {  
    var ano = anos3[i_ano];   
    img_out = img_out.addBands(mask3(valor,ano, imagem));
  }
  
  img_out = img_out.addBands(imagem.select('classification_2025'));
  
  return img_out;
};




var filtered = imageAllBands;

var mask3first = function(valor, imagem){
  var mask = imagem.select('classification_1985').neq (valor)
        .and(imagem.select('classification_1986').eq(valor))
        .and(imagem.select('classification_1987').eq (valor));
        
  var muda_img = imagem.select('classification_1985').mask(mask.eq(1)).where(mask.eq(1), valor);
  
  var img_out = imagem.select('classification_1985').blend(muda_img);
  
  img_out = img_out.addBands([
    imagem.select('classification_1986'),
    imagem.select('classification_1987'),
    imagem.select('classification_1988'),
    imagem.select('classification_1989'),
    imagem.select('classification_1990'),
    imagem.select('classification_1991'),
    imagem.select('classification_1992'),
    imagem.select('classification_1993'),
    imagem.select('classification_1994'),
    imagem.select('classification_1995'),
    imagem.select('classification_1996'),
    imagem.select('classification_1997'),
    imagem.select('classification_1998'),
    imagem.select('classification_1999'),
    imagem.select('classification_2000'),
    imagem.select('classification_2001'),
    imagem.select('classification_2002'),
    imagem.select('classification_2003'),
    imagem.select('classification_2004'),
    imagem.select('classification_2005'),
    imagem.select('classification_2006'),
    imagem.select('classification_2007'),
    imagem.select('classification_2008'),
    imagem.select('classification_2009'),
    imagem.select('classification_2010'),
    imagem.select('classification_2011'),
    imagem.select('classification_2012'),
    imagem.select('classification_2013'),
    imagem.select('classification_2014'),
    imagem.select('classification_2015'),
    imagem.select('classification_2016'),
    imagem.select('classification_2017'),
    imagem.select('classification_2018'),
    imagem.select('classification_2019'),
    imagem.select('classification_2020'),
    imagem.select('classification_2021'),
    imagem.select('classification_2022'),
    imagem.select('classification_2023'),
    imagem.select('classification_2024'),
    imagem.select('classification_2025')
  ]);
  
  return img_out;
};

var mask3last = function(valor, imagem){
  var mask = imagem.select('classification_2022').eq (valor)
        .and(imagem.select('classification_2023').eq(valor))
        .and(imagem.select('classification_2024').neq (valor));
        
  var muda_img = imagem.select('classification_2025').mask(mask.eq(1)).where(mask.eq(1), valor);

  var img_out = imagem.select('classification_1985');

  img_out = img_out.addBands([
    imagem.select('classification_1986'),
    imagem.select('classification_1987'),
    imagem.select('classification_1988'),
    imagem.select('classification_1989'),
    imagem.select('classification_1990'),
    imagem.select('classification_1991'),
    imagem.select('classification_1992'),
    imagem.select('classification_1993'),
    imagem.select('classification_1994'),
    imagem.select('classification_1995'),
    imagem.select('classification_1996'),
    imagem.select('classification_1997'),
    imagem.select('classification_1998'),
    imagem.select('classification_1999'),
    imagem.select('classification_2000'),
    imagem.select('classification_2001'),
    imagem.select('classification_2002'),
    imagem.select('classification_2003'),
    imagem.select('classification_2004'),
    imagem.select('classification_2005'),
    imagem.select('classification_2006'),
    imagem.select('classification_2007'),
    imagem.select('classification_2008'),
    imagem.select('classification_2009'),
    imagem.select('classification_2010'),
    imagem.select('classification_2011'),
    imagem.select('classification_2012'),
    imagem.select('classification_2013'),
    imagem.select('classification_2014'),
    imagem.select('classification_2015'),
    imagem.select('classification_2016'),
    imagem.select('classification_2017'),
    imagem.select('classification_2018'),
    imagem.select('classification_2019'),
    imagem.select('classification_2020'),
    imagem.select('classification_2021'),
    imagem.select('classification_2022'),
    imagem.select('classification_2023'),
    imagem.select('classification_2024')
  ]);
  
  img_out = img_out
    .addBands(imagem.select('classification_2025').blend(muda_img));
  
  return img_out;
};




// implementation
var filtered, original;
if(inputVersion === 1) {
  filtered = imageAllBands;
  original = imageAllBands;
}
else {
  filtered = classification;
  original = classification;
}


for (var i_class=0;i_class<first.length; i_class++){  
   var id_class = first[i_class]; 
   filtered = mask3first(id_class, filtered);
}

for (var i_class=0;i_class<last.length; i_class++){  
   var id_class = last[i_class]; 
   filtered = mask3last(id_class, filtered);
}

for (var i_class=0;i_class<middle.length; i_class++){  
   var id_class = middle[i_class]; 
   filtered = window4years(filtered, id_class);
   filtered = window5years(filtered, id_class);
}

for (var i_class=0;i_class<middle.length; i_class++){  
   var id_class = middle[i_class]; 
   filtered = window3years(filtered, id_class);
}


for (var i_class=0;i_class<middle.length; i_class++){  
   var id_class = middle[i_class]; 
   filtered = window3years(filtered, id_class)
}





if(optionalFilters.fourYear && optionalFilters.fiveYears) {
  for (var i = 0; i < middle.length; i++){  
     var id_class = middle[i];
     filtered = window4years(filtered, id_class);
     filtered = window5years(filtered, id_class);
  }
}

if(optionalFilters.fourYear) {
  for (var i = 0; i < middle.length; i++){
     var id_class = middle[i];
     filtered = window4years(filtered, id_class);
  }
}

if(optionalFilters.fiveYear) {
  for (var i = 0; i < middle.length; i++){
     var id_class = middle[i];
     filtered = window5years(filtered, id_class);
  }
}

/**
 * Visualizations
 */
Map.setOptions('SATELLITE');
var palette1= require('users/mapbiomas/modules:Palettes.js').get('classification8');
var referenceVis = { min: 0, max: 50, palette: palette};
var vis = {
  'bands': ['classification_' + year],
  'min': 0,
  'max': 75,
  'palette': palette,
  'format': 'png'
};
print(mosaic.size().getInfo())
if(mosaic.size().getInfo() !== 0) {
  Map.addLayer(
    mosaic
      .mosaic()
      .updateMask(regionsRaster), 
      {
        'bands': ['nir_median', 'swir1_median', 'red_median'],
        'gain': [0.06, 0.08, 0.2]
        },
    'MOSAIC ' + year, false
  );
}

Map.addLayer(
  original,
  vis,
  'ORIGINAL ' + year,
  false
);

Map.addLayer(
  filtered,
  vis,
  'FILTERED ' + year,
  false
);

Map.addLayer(
  regionsLayer.style({
      "color": "ffffff",
      "fillColor": "ff000000"
  }),
  {},
  'EXPORT REGION'
);




/**
 * Export images to asset
 */
var outputAsset = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/clasificacion-ciclo2-ft/';
var imageName = 'PASTOS-'+ country+'-'+regionId+ '-' + outputVersion;
filtered = filtered.select(bandNames)
  .set({
    code_region: regionId,
    pais: country,
    version: outputVersion,
    descripcion: 'filtro temporal',
    cover: cover
  });
  
print('INPUT: ' + fullRegion + '-' + inputVersion, classification);
print('OUTPUT: ' + imageName, filtered);

Export.image.toAsset({
  image: filtered,
  description: imageName,
  assetId:  outputAsset + imageName,
  pyramidingPolicy: { '.default': 'mode' },
  region: regionsLayer.geometry().bounds(),
  scale: 30,
  maxPixels: 1e13
});


var Titulo = ui.Label('Pastos - ID 15 - Filtro Temporal cilo 2 - Región '+regionId, {
    stretch: 'horizontal',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: '10 px'});
    
Map.add(Titulo);


function getMosaic(paths, mosaicCollections, SelRegion) {
  // Importar datos de altitud
      var altitude = ee.Image('JAXA/ALOS/AW3D30_V1_1')
    .select('AVE')
    .rename('altitude');
      
  var slope = ee.Terrain.slope(altitude).int8()
    .rename('slope');
  
  var region_mosaics = ee.FeatureCollection(paths.regiones_mosaicos)
  
  
  var mosaics_filtered = mosaicCollections
                              .filterBounds(SelRegion)
                              .map(function(img){
                                return img.clip(region_mosaics.filter(ee.Filter.eq('id_region',img.get('region_code'))))
                                        .clip(SelRegion)
                                        .addBands([altitude])
                              })
                              //.filter(ee.Filter.eq('region_code', Number(mosaicRegion)))
                              
  return mosaics_filtered
  };