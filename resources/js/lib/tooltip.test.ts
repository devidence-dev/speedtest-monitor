import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildTooltip, itemsAtNearestTest, placeTooltip, sameTooltipState, TOOLTIP_GAP } from './tooltip.ts';

describe('buildTooltip', () => {
    it('returns null when there are no points or all values are unknown', () => {
        assert.equal(buildTooltip([]), null);
        assert.equal(
            buildTooltip([
                {
                    serverId: 10,
                    serverName: 'Netlife',
                    hue: 'download',
                    colorToken: '--series-download-1',
                    label: 'Download',
                    dashed: false,
                    value: null,
                },
                {
                    serverId: 10,
                    serverName: 'Netlife',
                    hue: 'upload',
                    colorToken: '--series-upload-1',
                    label: 'Upload',
                    dashed: false,
                    value: Number.NaN,
                },
            ]),
            null,
        );
    });

    it('pairs solid and dashed lines of the same hue in one column for one server', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download',
                dashed: false,
                value: 1431,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'upload',
                colorToken: '--series-upload-1',
                label: 'Upload',
                dashed: false,
                value: 732,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Avg. download',
                shortLabel: 'Avg.',
                dashed: true,
                value: 1374,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'upload',
                colorToken: '--series-upload-1',
                label: 'Avg. upload',
                shortLabel: 'Avg.',
                dashed: true,
                value: 702,
            },
        ]);

        assert.deepEqual(result, {
            groups: [
                {
                    serverId: 10,
                    serverName: 'Netlife',
                    columns: [
                        {
                            key: '10:download',
                            label: 'Download',
                            colorToken: '--series-download-1',
                            dashed: false,
                            value: 1431,
                            secondary: { label: 'Avg.', value: 1374 },
                        },
                        {
                            key: '10:upload',
                            label: 'Upload',
                            colorToken: '--series-upload-1',
                            dashed: false,
                            value: 732,
                            secondary: { label: 'Avg.', value: 702 },
                        },
                    ],
                },
            ],
        });
    });

    it('shows a dashed line as the primary column figure when its solid line is absent', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Avg. download',
                shortLabel: 'Avg.',
                dashed: true,
                value: 1374,
            },
        ]);

        assert.deepEqual(result, {
            groups: [
                {
                    serverId: 10,
                    serverName: 'Netlife',
                    columns: [
                        {
                            key: '10:download',
                            label: 'Avg. download',
                            colorToken: '--series-download-1',
                            dashed: true,
                            value: 1374,
                            secondary: null,
                        },
                    ],
                },
            ],
        });
    });

    it('promotes a dashed line when its solid line arrives first with an unknown value', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download',
                dashed: false,
                value: null,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Avg. download',
                shortLabel: 'Avg.',
                dashed: true,
                value: 1374,
            },
        ]);

        assert.deepEqual(result?.groups[0].columns, [
            {
                key: '10:download',
                label: 'Avg. download',
                colorToken: '--series-download-1',
                dashed: true,
                value: 1374,
                secondary: null,
            },
        ]);
    });

    it('groups by serverId even when two servers share the same name', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download',
                dashed: false,
                value: 1400,
            },
            {
                serverId: 20,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-2',
                label: 'Download',
                dashed: false,
                value: 950,
            },
        ]);

        assert.equal(result?.groups.length, 2);
        assert.equal(result?.groups[0].serverId, 10);
        assert.equal(result?.groups[0].columns[0].value, 1400);
        assert.equal(result?.groups[1].serverId, 20);
        assert.equal(result?.groups[1].columns[0].value, 950);
    });

    it('leaves out unknown values without showing zero', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download',
                dashed: false,
                value: 1431,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'upload',
                colorToken: '--series-upload-1',
                label: 'Upload',
                dashed: false,
                value: null,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Avg. download',
                shortLabel: 'Avg.',
                dashed: true,
                value: null,
            },
        ]);

        assert.deepEqual(result?.groups[0].columns, [
            {
                key: '10:download',
                label: 'Download',
                colorToken: '--series-download-1',
                dashed: false,
                value: 1431,
                secondary: null,
            },
        ]);
    });

    it('groups the six latency series into three columns with jitter below each value', () => {
        const result = buildTooltip([
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'ping',
                colorToken: '--series-ping-1',
                label: 'Ping',
                dashed: false,
                value: 4.2,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'ping',
                colorToken: '--series-ping-1',
                label: 'Ping jitter',
                shortLabel: 'Jitter',
                dashed: true,
                value: 0.4,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download latency',
                dashed: false,
                value: 18.5,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'download',
                colorToken: '--series-download-1',
                label: 'Download jitter',
                shortLabel: 'Jitter',
                dashed: true,
                value: 3.1,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'upload',
                colorToken: '--series-upload-1',
                label: 'Upload latency',
                dashed: false,
                value: 22.0,
            },
            {
                serverId: 10,
                serverName: 'Netlife',
                hue: 'upload',
                colorToken: '--series-upload-1',
                label: 'Upload jitter',
                shortLabel: 'Jitter',
                dashed: true,
                value: 4.8,
            },
        ]);

        assert.equal(result?.groups.length, 1);
        assert.deepEqual(
            result?.groups[0].columns.map((col) => ({
                label: col.label,
                value: col.value,
                secondary: col.secondary,
            })),
            [
                { label: 'Ping', value: 4.2, secondary: { label: 'Jitter', value: 0.4 } },
                { label: 'Download latency', value: 18.5, secondary: { label: 'Jitter', value: 3.1 } },
                { label: 'Upload latency', value: 22.0, secondary: { label: 'Jitter', value: 4.8 } },
            ],
        );
    });
});

describe('placeTooltip', () => {
    it('places the tooltip to the right when there is more room on the right', () => {
        assert.deepEqual(placeTooltip(100, 220, 800), { left: 100 + TOOLTIP_GAP, beside: true });
    });

    it('places the tooltip to the left when there is more room on the left', () => {
        assert.deepEqual(placeTooltip(700, 220, 800), { left: 700 - TOOLTIP_GAP - 220, beside: true });
    });

    it('keeps the tooltip inside the chart width when narrow', () => {
        assert.deepEqual(placeTooltip(160, 240, 300), { left: 0, beside: false });
        assert.deepEqual(placeTooltip(140, 240, 300), { left: 60, beside: false });
        assert.deepEqual(placeTooltip(150, 320, 300), { left: 0, beside: false });
    });

    it('reports beside when the box fits on the right with the gap, exactly at the edge', () => {
        assert.equal(placeTooltip(100, 220, 100 + TOOLTIP_GAP + 220).beside, true);
        assert.equal(placeTooltip(100, 220, 100 + TOOLTIP_GAP + 220 - 1).beside, false);
    });

    it('reports beside when the box fits on the left with the gap, exactly at the edge', () => {
        assert.equal(placeTooltip(220 + TOOLTIP_GAP, 220, 300).beside, true);
        assert.equal(placeTooltip(220 + TOOLTIP_GAP - 1, 220, 300).beside, false);
    });

    it('reports not beside when the box fits on neither side of the crosshair', () => {
        assert.equal(placeTooltip(160, 240, 300).beside, false);
    });
});

describe('itemsAtNearestTest', () => {
    const solid = [
        { x: 20, y: 1 },
        { x: 60, y: null },
    ];
    const average = [0, 20, 60, 100].map((x) => ({ x, y: 2 }));

    it('skips the end points of the averages', () => {
        assert.deepEqual(itemsAtNearestTest([solid, average], 2, 0, 100), [
            { line: 0, index: 0 },
            { line: 1, index: 1 },
        ]);
        assert.deepEqual(itemsAtNearestTest([average], 99, 0, 100), [{ line: 0, index: 2 }]);
    });

    it('leaves out a line without a value at that moment', () => {
        assert.deepEqual(itemsAtNearestTest([solid, average], 55, 0, 100), [{ line: 1, index: 2 }]);
    });

    it('returns nothing without tests', () => {
        assert.deepEqual(itemsAtNearestTest([[{ x: 0, y: 2 }]], 50, 0, 100), []);
    });
});

describe('sameTooltipState', () => {
    const state = { x: 1, chartWidth: 300, plotTop: 0, plotBottom: 200, timestampMs: 5, content: { groups: [] } };

    it('is true for equal content and false once something moves or changes', () => {
        assert.equal(sameTooltipState(state, { ...state }), true);
        assert.equal(sameTooltipState(null, null), true);
        assert.equal(sameTooltipState(state, null), false);
        assert.equal(sameTooltipState(state, { ...state, chartWidth: 280 }), false);
        assert.equal(sameTooltipState(state, { ...state, content: { groups: [{ serverId: 1, columns: [] }] } }), false);
    });
});
