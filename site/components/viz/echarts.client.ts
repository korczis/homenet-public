// ECharts itself, with exactly the charts and components the site uses. Nothing imports this
// module statically: layer.client.ts loads it with import() when the first chart mounts, so a
// page without a chart never downloads ECharts (the first-load budget in
// tests/e2e/budget.spec.mjs refuses a page that does). A page that needs another chart type adds
// it to the use([...]) list below, nowhere else. LabelLayout is what makes an option's
// labelLayout (hideOverlap) work: without it ECharts ignores that key without a word, and the
// graphs drew overlapping names (tests/unit/graph-labels.test.mjs renders through this list).
import * as echarts from 'echarts/core';
import { BarChart, GraphChart, LineChart, PieChart, SunburstChart } from 'echarts/charts';
import {
  AriaComponent, GridComponent, LegendComponent, TooltipComponent,
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([BarChart, GraphChart, LineChart, PieChart, SunburstChart, AriaComponent, GridComponent,
  LegendComponent, TooltipComponent, LabelLayout, CanvasRenderer]);

export { echarts };
