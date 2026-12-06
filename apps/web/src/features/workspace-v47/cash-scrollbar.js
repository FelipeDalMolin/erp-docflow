import {dateStamp,DAY_MS} from './amchart-model.js';

// Shared native miniature and grips for Home and the cash-flow sheet.
export function createCashScrollbar(root,{range,specs,hidden=[],settings={},baseInterval={timeUnit:'day',count:1}},library){
  const {am5,am5xy}=library;
  const scrollbar=am5xy.XYChartScrollbar.new(root,{orientation:'horizontal',height:82,autoHide:0,...settings});
  scrollbar.startGrip.setAll({scale:1.1,ariaLabel:'Início do intervalo. Use as setas para ajustar.'});
  scrollbar.endGrip.setAll({scale:1.1,ariaLabel:'Fim do intervalo. Use as setas para ajustar.'});
  scrollbar.thumb.setAll({ariaLabel:'Mover o intervalo selecionado',fillOpacity:.12});
  const miniX=scrollbar.chart.xAxes.push(am5xy.DateAxis.new(root,{
    baseInterval,min:dateStamp(range.start),max:dateStamp(range.end)+DAY_MS,
    renderer:am5xy.AxisRendererX.new(root,{minGridDistance:80}),strictMinMax:true
  }));
  const miniSeries=[];
  const miniY=scrollbar.chart.yAxes.push(am5xy.ValueAxis.new(root,{renderer:am5xy.AxisRendererY.new(root,{})}));
  for(const spec of specs){
    const isBalance=spec.group==='balance';
    const series=scrollbar.chart.series.push((isBalance?am5xy.LineSeries:am5xy.ColumnSeries).new(root,{
      xAxis:miniX,yAxis:miniY,valueXField:'timestamp',valueYField:spec.field,connect:false,visible:!hidden.includes(spec.group),
      ...(isBalance?{}:{clustered:false}),...(spec.stacked!==undefined?{stacked:spec.stacked,stackToNegative:true}:{}),
      stroke:am5.color(spec.color),fill:am5.color(spec.color)
    }));
    if(isBalance){series.fills.template.setAll({visible:true,fillOpacity:.18});series.strokes.template.setAll({strokeWidth:1.2});}
    else series.columns.template.setAll({width:am5.percent(72),fillOpacity:.7,strokeOpacity:0,interactive:false});
    miniSeries.push(series);
  }
  return {scrollbar,series:miniSeries};
}
