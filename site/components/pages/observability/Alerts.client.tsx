'use client';
// The alert rules by group and severity, and the rules table they filter: the select, the
// address (?severity=) and a bar of the chart all choose one severity; the same bar again, or
// "all", clears it. The table carries every rule in the static markup.
import { useEffect, useRef, useState } from 'react';
import { DataTable, type TableSpec } from '../../sections/DataTable.client';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { alertsOption, type AlertMatrix } from './charts';

const DEFAULTS = { severity: '' };

export function Alerts({ matrix, table }: { matrix: AlertMatrix; table: TableSpec }) {
  const [severity, setSeverity] = useState('');
  const choose = (v: string) => { setSeverity(v); setState({ severity: v }, DEFAULTS); };
  useEffect(() => {
    const s = getState(DEFAULTS).severity;
    setSeverity(matrix.severities.includes(s) ? s : '');
  }, [matrix]);
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => alertsOption(matrix, severity, t), [matrix, severity], (d) => {
    const s = String(d.severity);
    setSeverity((now) => {
      const next = now === s ? '' : s;
      setState({ severity: next }, DEFAULTS);
      return next;
    });
  });
  const controls = <Select id="severity" label="Severity" value={severity} options={[['', 'all'], ...matrix.severities]} onChange={choose} />;
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Frame id="chart-alerts" title="Alert rules by group and severity" label="Stacked bars of alert rules per group, by severity; a bar filters the rules" height="h-80" boxRef={box}>
        <ul className="sr-only">{matrix.groups.map((g, j) => <li key={g}>{g}: {matrix.severities.map((s, i) => `${matrix.matrix[i][j]} ${s}`).join(', ')}</li>)}</ul>
      </Frame>
      <DataTable spec={table} controls={controls} keep={(i) => !severity || table.rowAttrs![i]['data-severity'] === severity} />
    </div>
  );
}
