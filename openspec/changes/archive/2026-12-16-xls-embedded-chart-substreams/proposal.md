# Embedded chart substreams are not read as worksheet cells (L0)

## Why

A BIFF8 worksheet substream can carry an embedded chart substream with its own BOF and
EOF records. The chart's cached data uses the same cell record IDs as a worksheet but
records values in different places. The legacy sheet reader treated those records as
worksheet cells, overwriting real cells and adding chart data as sheet cells:
`15573.xls` Feuil1 gained three cells of value 55 from its chart, `44861.xls` reporting
lost its formula text to a chart number and gained extra rows, and `26100.xls`
gained cells at columns C, D, G and H.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: worksheet cells must keep their own positions and values.

## What Changes

- Read only records at the worksheet substream's top level and skip any nested BOF to
  EOF substream such as an embedded chart.
- Add a legacy reader test with an embedded chart substream carrying cell records.

## Routing

0. **Does observable behavior change?** It restores the cells and positions the file
   stores in the worksheet.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and the corpus files.
3. **Does anything outside the change depend on it?** No.
