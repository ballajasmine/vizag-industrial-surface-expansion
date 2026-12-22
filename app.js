// ============================================================
// Visakhapatnam Industrial Surface Expansion (2001-2026)
// GVMC Outer Boundary Only (No Internal Wards)
// ============================================================

// 1. Merge ward polygons into one GVMC outer boundary (no internal lines)
var gvmcAsset = ee.FeatureCollection('users/jasmineballa15/VISAKHAPATNAM');
var gvmcOuterGeom = gvmcAsset.geometry().dissolve(50);
var gvmcOuterFc = ee.FeatureCollection([ee.Feature(gvmcOuterGeom)]);

var ghsl = ee.ImageCollection('JRC/GHSL/P2023A/GHS_BUILT_S')
             .select('built_surface');
var dw = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
           .select(['built', 'trees', 'crops', 'bare', 'water']);
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
           .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 25));

var YEARS = [
  '2001','2002','2003','2004','2005','2006','2007','2008','2009',
  '2010','2011','2012','2013','2014','2015','2016','2017','2018','2019',
  '2020','2021','2022','2023','2024','2025','2026'
];

var LEGEND_PALETTE = ['#2b83ba', '#abdda4', '#ffffbf', '#fdae61', '#d7191c'];
var MAP_PALETTE = ['#abdda4', '#ffffbf', '#fdae61', '#d7191c'];
var CLASS_NAMES = ['Very Low', 'Low', 'Moderate', 'High', 'Very High'];

function makeRow(style) {
  return ui.Panel({
    layout: ui.Panel.Layout.flow('horizontal'),
    style: style || {stretch: 'horizontal'}
  });
}

function getSurfaceImage(yearStr) {
  var y = parseInt(yearStr, 10);

  if (y <= 2020) {
    var ghslYear = Math.max(2000, Math.min(2020, Math.round(y / 5) * 5));
    return ghsl
      .filterBounds(gvmcOuterGeom)
      .filter(ee.Filter.calendarRange(ghslYear, ghslYear, 'year'))
      .mosaic()
      .divide(10000)
      .clamp(0, 1)
      .clip(gvmcOuterGeom)
      .rename('surface');
  }

  var dwYear = Math.min(y, 2025);
  return dw
    .filterBounds(gvmcOuterGeom)
    .filterDate(ee.Date.fromYMD(dwYear, 1, 1), ee.Date.fromYMD(dwYear, 6, 30))
    .select('built')
    .median()
    .clamp(0, 1)
    .clip(gvmcOuterGeom)
    .rename('surface');
}

function classifySurface(img) {
  return img.expression(
    "(b('surface') <= 0.15) ? 2 : (b('surface') <= 0.35) ? 3 : (b('surface') <= 0.55) ? 4 : 5"
  ).rename('class');
}

// Green outer fill + single outer perimeter line (wards excluded)
var gvmcGreenFill = ee.Image.constant(1)
  .clip(gvmcOuterGeom)
  .visualize({palette: ['#1b7837'], opacity: 0.20});

var gvmcGreenEdge = ee.Image().byte().paint({
  featureCollection: gvmcOuterFc,
  color: 1,
  width: 2
}).visualize({palette: ['#006837']});

// 2. Split Maps
var leftMap = ui.Map();
var rightMap = ui.Map();
leftMap.centerObject(gvmcOuterGeom, 11);
rightMap.centerObject(gvmcOuterGeom, 11);
leftMap.setControlVisibility({all: false, zoomControl: true, scaleControl: true});
rightMap.setControlVisibility({all: false, mapTypeControl: true});
ui.Map.Linker([leftMap, rightMap]);

var splitPanel = ui.SplitPanel({
  firstPanel: leftMap,
  secondPanel: rightMap,
  wipe: true,
  style: {stretch: 'both'}
});

var leftBadge = ui.Label('2001 GVMC', {
  position: 'top-left', backgroundColor: '#006837', color: 'white',
  fontWeight: 'bold', padding: '6px 10px', fontSize: '12px'
});
var rightBadge = ui.Label('2026 GVMC', {
  position: 'top-right', backgroundColor: '#006837', color: 'white',
  fontWeight: 'bold', padding: '6px 10px', fontSize: '12px'
});
leftMap.add(leftBadge);
rightMap.add(rightBadge);

// 3. Sidebar
var sidePanel = ui.Panel({
  style: {width: '370px', padding: '12px', backgroundColor: '#ffffff'}
});

sidePanel.add(ui.Label('Visakhapatnam Industrial Surface Expansion (2001-2026)', {
  fontWeight: 'bold', fontSize: '17px', color: '#006837', margin: '0 0 2px 0'
}));
sidePanel.add(ui.Label('GVMC outer boundary built-up / impervious surface (2001-2026)', {
  fontSize: '11px', color: '#555555', margin: '0 0 10px 0'
}));

sidePanel.add(ui.Label('1. Layer Mode', {fontWeight: 'bold', fontSize: '12px', margin: '4px 0'}));
var modeSelect = ui.Select({
  items: ['5-Class Surface Zones', 'Continuous Intensity (0-1)'],
  value: '5-Class Surface Zones',
  style: {stretch: 'horizontal'}
});
sidePanel.add(modeSelect);

var leftYearSelect = ui.Select({items: YEARS, value: '2001', style: {width: '150px'}});
var rightYearSelect = ui.Select({items: YEARS, value: '2026', style: {width: '150px'}});

var yearRow = makeRow({margin: '8px 0'});
var leftBox = ui.Panel({style: {width: '158px'}});
leftBox.add(ui.Label('Left Year', {fontSize: '11px', fontWeight: 'bold', margin: '0 0 2px 0'}));
leftBox.add(leftYearSelect);

var rightBox = ui.Panel({style: {width: '158px', margin: '0 0 0 12px'}});
rightBox.add(ui.Label('Right Year', {fontSize: '11px', fontWeight: 'bold', margin: '0 0 2px 0'}));
rightBox.add(rightYearSelect);

yearRow.add(leftBox);
yearRow.add(rightBox);
sidePanel.add(yearRow);

sidePanel.add(ui.Label('Surface Intensity Classes', {fontWeight: 'bold', fontSize: '12px', margin: '8px 0 4px 0'}));
var legendBar = makeRow();
var legendLabels = makeRow();
for (var i = 0; i < 5; i++) {
  legendBar.add(ui.Label('', {
    backgroundColor: LEGEND_PALETTE[i], padding: '6px', margin: '0', width: '64px'
  }));
  legendLabels.add(ui.Label(CLASS_NAMES[i], {
    fontSize: '9px', textAlign: 'center', width: '64px', margin: '2px 0 0 0'
  }));
}
sidePanel.add(legendBar);
sidePanel.add(legendLabels);

var areaBtn = ui.Button({
  label: 'Calculate GVMC High Surface Area (Right Year)',
  style: {stretch: 'horizontal', margin: '10px 0 4px 0'}
});
var areaResult = ui.Label('', {fontSize: '11px', color: '#006837', margin: '2px 0 6px 0'});
sidePanel.add(areaBtn);
sidePanel.add(areaResult);

sidePanel.add(ui.Label('2. Pixel Diagnostics (Click Map)', {fontWeight: 'bold', fontSize: '12px', margin: '10px 0 2px 0'}));
var graphStatus = ui.Label('Click anywhere inside GVMC to load 3 graphs.', {
  fontSize: '11px', color: '#666666', fontStyle: 'italic', margin: '0 0 6px 0'
});
var graphPanel = ui.Panel({style: {stretch: 'horizontal'}});
sidePanel.add(graphStatus);
sidePanel.add(graphPanel);

// 4. Render Maps & Area
function renderMaps() {
  var lYear = leftYearSelect.getValue();
  var rYear = rightYearSelect.getValue();
  var mode = modeSelect.getValue();

  var lRaw = getSurfaceImage(lYear);
  var rRaw = getSurfaceImage(rYear);

  leftMap.layers().reset();
  rightMap.layers().reset();

  leftMap.addLayer(gvmcGreenFill, {}, 'GVMC Green Base', true, 1);
  rightMap.addLayer(gvmcGreenFill, {}, 'GVMC Green Base', true, 1);

  if (mode === '5-Class Surface Zones') {
    var vis5 = {min: 2, max: 5, palette: MAP_PALETTE};
    leftMap.addLayer(classifySurface(lRaw).updateMask(lRaw.gt(0.05)), vis5, lYear + ' GVMC Classes', true, 0.85);
    rightMap.addLayer(classifySurface(rRaw).updateMask(rRaw.gt(0.05)), vis5, rYear + ' GVMC Classes', true, 0.85);
  } else {
    var visCont = {min: 0.05, max: 0.75, palette: MAP_PALETTE};
    leftMap.addLayer(lRaw.updateMask(lRaw.gt(0.05)), visCont, lYear + ' Intensity', true, 0.85);
    rightMap.addLayer(rRaw.updateMask(rRaw.gt(0.05)), visCont, rYear + ' Intensity', true, 0.85);
  }

  leftMap.addLayer(gvmcGreenEdge, {}, 'GVMC Outer Boundary', true, 1);
  rightMap.addLayer(gvmcGreenEdge, {}, 'GVMC Outer Boundary', true, 1);

  leftBadge.setValue(lYear + ' GVMC');
  rightBadge.setValue(rYear + ' GVMC');
}

leftYearSelect.onChange(renderMaps);
rightYearSelect.onChange(renderMaps);
modeSelect.onChange(renderMaps);

areaBtn.onClick(function() {
  var rYear = rightYearSelect.getValue();
  areaResult.setValue('Calculating ' + rYear + ' GVMC high surface area...');
  var rRaw = getSurfaceImage(rYear);
  var areaImg = rRaw.gte(0.35).multiply(ee.Image.pixelArea()).divide(1e6).rename('area_km2');

  areaImg.reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: gvmcOuterGeom,
    scale: 250,
    maxPixels: 1e8,
    bestEffort: true
  }).evaluate(function(res, err) {
    if (err || !res || typeof res.area_km2 !== 'number') {
      areaResult.setValue('Could not compute right now. Try again.');
    } else {
      areaResult.setValue(rYear + ' GVMC High+Very High Area: ' + res.area_km2.toFixed(1) + ' sq. km');
    }
  });
});

// 5. Click-to-Load 3 Graphs
var clickToken = 0;

function updateCharts(coords) {
  clickToken++;
  var token = clickToken;
  var pt = ee.Geometry.Point([coords.lon, coords.lat]);

  graphPanel.clear();
  graphStatus.setValue('Loading 3 graphs for (' + coords.lat.toFixed(3) + ' N, ' + coords.lon.toFixed(3) + ' E)...');

  var ghslYears = [2000, 2005, 2010, 2015, 2020];
  var ghslSeries = ee.ImageCollection.fromImages(ghslYears.map(function(y) {
    return ghsl.filter(ee.Filter.calendarRange(y, y, 'year'))
               .mosaic()
               .divide(10000)
               .clamp(0, 1)
               .rename('surface')
               .set('system:time_start', ee.Date.fromYMD(y, 6, 1).millis());
  }));

  var chart1 = ui.Chart.image.series({
    imageCollection: ghslSeries,
    region: pt,
    reducer: ee.Reducer.mean(),
    scale: 250,
    xProperty: 'system:time_start'
  }).setChartType('LineChart').setOptions({
    title: '1. Built-Up Surface Trend (2000-2020)',
    hAxis: {title: 'Year', format: 'yyyy'},
    vAxis: {title: 'Intensity (0-1)', viewWindow: {min: 0, max: 1}},
    lineWidth: 2, pointSize: 4, colors: ['#d7191c'], legend: {position: 'none'},
    chartArea: {width: '78%', height: '65%'}
  });
  graphPanel.add(chart1);

  ui.util.setTimeout(function() {
    if (token !== clickToken) return;
    var dwImg = dw.filterBounds(pt)
                  .filterDate(ee.Date.fromYMD(2025, 1, 1), ee.Date.fromYMD(2025, 6, 30))
                  .median();

    var chart2 = ui.Chart.image.regions({
      image: dwImg,
      regions: ee.FeatureCollection([ee.Feature(pt, {label: 'Point'})]),
      reducer: ee.Reducer.mean(),
      scale: 250
    }).setChartType('ColumnChart').setOptions({
      title: '2. Surface Composition (2025)',
      vAxis: {title: 'Probability (0-1)', viewWindow: {min: 0, max: 1}},
      colors: ['#d7191c', '#1a9641', '#fdae61', '#a6611a', '#2b83ba'],
      legend: {position: 'none'},
      chartArea: {width: '78%', height: '65%'}
    });
    graphPanel.add(chart2);
  }, 500);

  ui.util.setTimeout(function() {
    if (token !== clickToken) return;
    var s2Years = ee.List.sequence(2020, 2025);
    var idxImages = s2Years.map(function(y) {
      y = ee.Number(y);
      var img = s2.filterBounds(pt)
                  .filter(ee.Filter.calendarRange(y, y, 'year'))
                  .select(['B4', 'B8', 'B11'])
                  .median();
      var ndvi = img.normalizedDifference(['B8', 'B4']).rename('NDVI');
      var ndbi = img.normalizedDifference(['B11', 'B8']).rename('NDBI');
      return ndvi.addBands(ndbi).set('system:time_start', ee.Date.fromYMD(y, 6, 1).millis());
    });

    var chart3 = ui.Chart.image.series({
      imageCollection: ee.ImageCollection.fromImages(idxImages),
      region: pt, reducer: ee.Reducer.mean(), scale: 250, xProperty: 'system:time_start'
    }).setChartType('LineChart').setOptions({
      title: '3. NDBI vs NDVI (2020-2025)',
      hAxis: {title: 'Year', format: 'yyyy'},
      vAxis: {title: 'Index'},
      lineWidth: 2, pointSize: 3, colors: ['#d7191c', '#1a9641'],
      chartArea: {width: '78%', height: '65%'}
    });
    graphPanel.add(chart3);
    graphStatus.setValue('Updated for ' + coords.lat.toFixed(3) + ' N, ' + coords.lon.toFixed(3) + ' E');
  }, 1100);
}

leftMap.onClick(updateCharts);
rightMap.onClick(updateCharts);

// 6. Initialize
ui.root.widgets().reset([sidePanel, splitPanel]);
renderMaps();
