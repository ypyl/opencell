# Changelog

One entry per user-facing change, newest first, under `## Unreleased`.

## Unreleased

## opencell-v0.1.8

- **Cell text spills by its alignment and values align by type.** Right-aligned text spills left and centred text spills both ways, while unaligned booleans and errors draw centred and numbers stay right-aligned.

- **Cell text layout follows every alignment value the file names.** Justify, distributed, fill and centre-across alignment, indent, shrink-to-fit, vertical justify/distributed and stacked vertical text (rotation 255) now draw instead of being ignored.

- **Underline styles, rich-text runs and theme fonts are honoured.** Double and accounting underlines, run-level font family and superscript or subscript, and a font named only through the theme scheme now draw.

- **Diagonal cell borders draw.** Borders carrying an upward, downward or crossing diagonal line draw in their own colour and line style.

- **Cell gradient fills draw.** Linear and path gradients draw their colours and stops instead of falling back to no fill.

- **Sheet view flags hide zeros and headers.** A sheet that hides zeros draws numeric zeros blank, and a sheet that hides row and column headers draws the grid without them.

- **Right-to-left sheets mirror their columns.** Column A sits at the right with mirrored headers, frozen columns and anchored objects, and default alignment follows the sheet direction.

- **Sheets open on the saved active cell and scroll position.** The file's active cell is selected and its saved top-left cell scrolls into view.

- **Row and column styles format cells without a style of their own.** Whole-row and whole-column fill and borders draw across empty cells, with cell styles winning and row styles over column styles, and named base styles inherit correctly.

- **Number format colours draw.** Named and indexed colour brackets colour the displayed number, with conditional rules taking precedence.

- **Conditional formatting applies full styles and number formats.** Rules can change underline, strikethrough, font size and family, extended alignment, indent, diagonal borders, gradient fills and displayed number format.

- **Table style options are honoured.** Column stripes, first and last column emphasis, a table without a header row and built-in totals row styling now draw.

- **Threaded comments show.** A cell with a modern threaded comment shows its indicator, root text and author, with a reply count.

- **Read-only validation prompts and list constraints show.** Selecting a cell with an input message shows its prompt, and a cell constrained to a list is marked with its allowed values available without editing.

- **Already-shipped display rules are recorded in the spec.** The 1904 date system, theme colour tint, picture cropping, chart series colours and sheet default sizes now have requirements and tests.

## opencell-v0.1.7

- **Conditional formatting formulas can search, substitute and match text.** Formula rules now support `SEARCH`, `SUBSTITUTE`, `CHAR` and `REGEXMATCH`, so the tutorial's remaining eight conditional rules evaluate and highlight their cells.

- **Internal links that point at a defined name now work.** Hyperlinks whose location names a defined name or range open the first cell of that target, with a sheet-scoped name taking precedence over a workbook-wide one, so tutorial navigation links are clickable.

- **Unwrapped text with a stored line break spills across empty cells.** A cell with wrapping off keeps its stored line breaks without wrapping long lines inside a narrow column, so rows keep their normal height and the text runs across the empty cells beside it as it does in LibreOffice.

- **Workbooks with fixed-height wrapped rows keep their layout.** Rows whose height the file sets no longer grow when their wrapped text is longer than the row, and wrapped text in a merged range is measured across the whole range, so sheets exported from Google Sheets open with their content in the right place.

## opencell-v0.1.6

- **The GitHub repository carries only opencell product files.** Agent instructions, development scripts, change records and decision logs no longer appear in the public repository; the NAS keeps the full development history.

## opencell-v0.1.5

- **Workbooks with Zip64 package directories open.** Workbook archives that use Zip64 end-of-central-directory records or Zip64 entry extra fields now list and read their parts normally within the existing file and size limits, while malformed Zip64 records are still refused.

- **EMF+ extension pictures draw.** Enhanced Metafile pictures now read their EMF+ comment records and draw the shapes, paths, lines, text, bitmaps, transforms, saved states and clipping they describe once instead of leaving the drawing blank or duplicating the GDI fallback, while EMF+ setup-only records keep using the GDI picture.

- **Windows Metafile pictures draw.** WMF pictures anchored in modern or legacy VML drawings now draw their shapes, lines, text, colours, transforms, clipping and embedded bitmaps as SVG instead of being skipped, and an undecodable WMF stays counted as skipped.

- **Legacy extended data bars follow their saved direction.** A right-to-left data bar from a legacy `.xls` workbook now draws from the right edge with its file lengths and colour, while bars without the flag stay left-aligned.

- **Binary workbooks draw gradient data bars.** An extended binary data bar marked as a gradient now draws a gradient from its base toward its tip in its colour, while solid bars keep their flat fill, and a data bar rule that names the expression template now draws instead of being dropped.

- **Callout pointers draw as the line the file describes.** A callout's pointer now follows its three file-defined points in their correct horizontal and vertical axes, using the preset's defaults when adjustments are missing, and draws as an open two-segment line in the shape's line style instead of a filled wedge.

- **Legacy VML and EMF pictures draw.** Pictures anchored in legacy VML drawings now draw in the formats the viewer supports at their cell and pixel offsets, and Enhanced Metafile (EMF) pictures in modern or VML drawings draw their shapes, paths, lines, text, colours, clipping and bitmaps as SVG. An EMF that cannot be decoded or a picture in an unsupported format stays counted as skipped.

- **Host highlights resolve once instead of on every interaction.** The viewer now reuses the resolved host highlight ranges while their contents and the visible sheets stay the same, so selecting cells, zooming, searching or switching tabs no longer re-parses the list.

- **Search stays quick on large workbooks.** A workbook's visible cells are indexed once when it opens, so typing a query searches lowercased displayed text in order instead of walking every cell again on each keystroke.

- **Huge cells stay responsive while a modern workbook opens.** A cell whose value, inline string or shared string spans many bytes now has its text, entities, escapes and rich text validated and decoded between page turns instead of in one blocking task, and stops when another file replaces it.

- **Large HTML table exports stay responsive while opening.** An Excel HTML export now scans its markup between page turns instead of parsing the whole document in one blocking task, and stops when another file replaces it while keeping its styles, spans, links, hidden rows and AutoFilter metadata.

- **Large modern workbooks stay responsive while reading their shared strings.** A workbook whose shared-string table holds many entries now scans it between page turns instead of parsing the whole part in one blocking task, and stops when another file replaces it.

- **Binary workbooks draw extended data-bar colours and direction.** Extended `.xlsb` data bars now draw their border, negative-bar colour, negative-border colour and axis in the colours the file names, place negative bars on the negative side of the axis, and draw right-to-left bars from the right edge, while plain bars keep their existing appearance.

- **Legacy `.xls` shapes draw their stored pattern tiles.** Legacy shapes whose pattern fill carries its own one-bit tile now repeat that bitmap in the shape's foreground and background colours, including inline pattern data, and fall back to the shared pattern when the bitmap is unreadable.

- **Legacy `.xls` workbooks show theme tab colours.** Legacy sheets now use the optional tab colour from the workbook theme, RGB value or palette index, including its tint and the legacy precedence rule, and read a custom theme package from the workbook instead of ignoring it.

- **Common diagram shapes draw as their own outlines.** Modern workbooks now draw block arrows, chevrons, home plates, triangles, diamonds, parallelograms, trapezoids, pentagons, hexagons, octagons, plus signs and common flowchart symbols instead of leaving counted gaps, with their fills, text, rotation and adjustment values kept.

- **More workbook charts draw their data.** Area, scatter, radar and doughnut charts now draw from the values the file caches, 3D bar, line, area and pie charts draw as their flat kinds, area plots join combined charts, and legacy `.xls` area, scatter and radar charts draw from their linked cells instead of leaving an empty frame.

- **Conditional number formats choose their section.** Cells whose number formats test thresholds now draw the section that matches the value, use an unconditional fallback when none matches, keep the section's own sign and ignore colour names beside the condition, instead of showing the raw stored number.

- **Legacy `.xls` workbooks draw rich text runs.** Cells whose shared strings carry several formatting runs now keep each run's weight, italic, underline, strike, size and colour instead of joining the text into one plain string.

- **Legacy `.xls` workbooks show their sheet tab and view settings.** Legacy sheets now draw the tab colour, protection lock, hidden gridlines and saved zoom the file gives them instead of fixed defaults.

- **Binary and legacy workbooks draw pattern fills as patterns.** Cells and conditional rules in `.xlsb` and `.xls` workbooks now draw their hatch, stripe, grid, trellis and stipple patterns with the file's foreground and background colours, and legacy shapes draw a stipple in their two colours instead of a translucent tint.

- **Modern workbooks draw pattern fills as patterns.** Cells, conditional rules, merged and painted cells, and shapes in `.xlsx` workbooks now draw their hatch, stripe, grid, trellis and stipple patterns with the file's foreground and background colours instead of one flat fallback colour.

- **Binary workbooks apply conditional-formatting extensions.** Classic `.xlsb` data bars now take their extended lengths and show-value setting, classic and extended colour-scale, data-bar and icon-set rules honour active display formulas, and extended top and bottom filters are covered.

- **Legacy `.xls` workbooks apply extended conditional rules.** Legacy workbooks now apply text, top and bottom filter, blank, error, average, duplicate, unique and date conditional rules, let extension records replace a classic rule's format and carry its priority, stop flag and active state, and honour activity formulas on colour scales, data bars and icon sets.

- **Colour-scale formula thresholds use functions and ranges.** Colour scales now resolve stop formulas that apply `SUM`, `AVERAGE`, `MIN`, `MAX` or `COUNT` to cell ranges, or combine arithmetic and supported functions such as `IF` and `ROUND`, in modern, legacy and binary workbooks.

- **Binary workbooks apply extended conditional formatting.** Extended rule records in `.xlsb` workbooks now apply comparison, formula and template rules, colour scales and data bars, including automatic and formula thresholds, with their styles, gradients, bars, priority and stop flags; extended data-bar extension records and activity formulas remain unsupported.

- **Legacy `.xls` workbooks apply extended conditional formatting.** Colour scales, data bars, icon sets and extended cell-value or formula rules stored as x14-style extension records now draw or style their cells, including fills, fonts, borders, alignment, threshold formulas and priority or stop flags; filters and extensions of classic rules remain unsupported.

- **Binary workbooks draw custom conditional icon sets.** Extended icon-set rules in `.xlsb` workbooks now read per-band custom icons, no-icon bands, reverse and hidden-value flags and threshold formulas, and ignore custom sets whose icon count or icon choices are invalid.

- **The viewer is read-only and no longer saves or edits.** Cell editing, list-validation choosers, the workbook writer and the demo's Save a copy action are removed; typing leaves cells unchanged. Selection, the value bar, search, highlights, filters, tabs and zoom remain.

- **Legacy `.xls` workbooks apply their conditional formatting.** Cell-value comparisons and supported formula rules now style cells with the rule's font, fill and borders; legacy extension-only rules remain unsupported.

- **Fraction number formats show as fractions.** Numbers with fraction formats such as `# ?/?`, `# ??/??` and fixed denominators now show mixed or improper fractions instead of their raw decimals.

- **Custom icon sets draw in modern workbooks.** Icon-set conditional rules can now choose a different built-in icon for each band, including no icon for a band, and follow reverse and hidden-value flags; custom icon sets in binary workbooks remain unsupported.

- **Conditional text rules can exclude text.** Modern and binary workbooks now apply `notContainsText` styling to cells whose text does not contain the phrase, ignoring case.

- **Conditional rules follow priority and stop flags.** Modern and binary workbooks now apply the higher-priority style when rules overlap, keep file order for equal priorities, and let a matching stop-if-true rule block lower-priority rules.

- **Time-period conditional rules highlight dates.** Modern and binary workbooks now apply conditional styles to date cells in named periods such as today, the last seven days, this week or this month.

- **Formula conditional rules highlight cells.** Modern and binary workbooks can now apply per-cell formula conditional rules using relative and absolute cell references, arithmetic and comparison operators, and common logical, reference and text functions; unsupported formulas remain ignored.

- **Icon sets draw in cells.** Conditional icon-set rules from modern and binary workbooks now show a coloured icon for the cell's band beside the value, and support reversed icon order and hidden values; custom icon sets remain unsupported.

- **Data bars draw inside cells.** Data-bar conditional rules from modern and binary workbooks now draw a proportional coloured bar behind the cell value within the rule's length bounds, and can hide the value; icon sets remain unsupported.

- **More conditional formatting rules highlight cells.** Top and bottom count or percentage values, above/below average rules with optional equality and standard deviation, duplicate or unique values, and blank or error cells now take their differential styles in modern and binary workbooks; data bars and icon sets remain unsupported.

- **List validations can take their choices from cells.** A list validation that points at a cell range on its sheet now offers those cells' displayed values in the chooser, in row then column order without blanks or duplicates, in modern and binary workbooks.

- **Excel Binary Workbooks (`.xlsb`) open in the viewer.** A binary workbook now shows its sheets, cell values, cached formula results, styles, number formats, column widths, row heights, hidden rows and columns, merged ranges, frozen panes, hyperlinks, cell notes, auto-filter ranges, list validations, rich text, conditional formatting, tables, pictures, charts and shapes, and sheet tab colours; saving a copy is not offered for `.xlsb` yet.

## opencell-v0.1.4

- **HTML table exports are capped at 8 MB.** A larger HTML export is refused with the HTML file size limit before decoding and parsing, keeping the single-task HTML parser bounded.

- **Oversized files are refused before they are read into memory.** The viewer checks the file-size limit before loading a chosen file, so a very large file is rejected without first consuming its bytes.

- **Release and demo workflows run pinned GitHub Actions.** Publish and Pages workflows reference actions by full commit SHA, and a script test keeps them pinned.

- **Charts are limited to a sane number of series and points.** A chart with more than 100 series or more than 10,000 points in a series is refused with a named limit instead of crashing or hanging the renderer, and ordinary charts draw as before.

- **Auto-filter ranges are clamped to the sheet.** Filter ranges from modern, legacy and HTML workbooks now stop at the sheet's rows and columns, so an oversized range cannot drive long filter scans.

- **Every workbook XML part now refuses a document type.** Drawings, charts, sheet links and comments use the same external-entity refusal as the main workbook part, so a secondary part cannot bypass it.

- **Zip entries together stay inside the uncompressed-size limit.** Actual bytes returned by each archive entry are now counted against the workbook limit, so a file that understates its entry sizes cannot decompress past it.

- **Oversized merged ranges are refused instead of expanded.** A `.xlsx` or `.xls` merge covering more cells than the sheet limit now fails with the cell-limit message, and normal merges draw without building a per-cell set.

- **Legacy chart ranges resolve from populated cells.** A `.xls` chart whose linked range covers a large mostly empty grid now reads only the cells that exist instead of walking every position in the rectangle.

- **Legacy row default styles stay inside the sheet's cells.** A `.xls` row style spanning all columns now paints only the sheet's columns and counts toward the cell limit instead of building an unbounded map.

- **Invalid drawing and chart anchors are ignored.** A picture, chart or shape whose anchor points at an impossible row or column is skipped instead of making the workbook reader walk an unbounded grid range.

- **Malformed column ranges no longer stall a modern workbook.** A column definition with a negative or out-of-bounds index is clamped to the sheet's real columns instead of looping over an impossible range.

- **Malformed legacy `.xls` containers are refused safely.** A compound file that declares an impossible stream size or repeats sectors in its allocation table is now refused with a workbook error instead of exhausting memory.

## opencell-v0.1.3

- **Dependencies are pinned to exact versions.** `opencell` now requires the exact runtime and development dependency versions it was tested with instead of accepting newer minor and patch releases automatically; React peer ranges stay unchanged.

## opencell-v0.1.2

- **The npm package links to its GitHub source and publishes with provenance.** `opencell` now lists its repository, homepage and issue tracker, and releases are published from GitHub Actions with npm provenance.

## opencell-v0.1.1

- **Legacy `.xls` charts draw their linked data.** Bar, line and pie charts in a legacy workbook now appear in their anchored frame with series values, names and category labels from the cells they reference; unsupported chart kinds leave their space empty.

- **Tables without a style name use the workbook default table style.** A table whose style info omits a name now draws the workbook `defaultTableStyle` header fill, text colour, weight and row bands.

- **Conditional rules follow relative cell references per cell.** A cell-is rule whose formula names another cell now applies the relative offset to each cell in every range it covers, instead of freezing one referenced value.

## opencell-v0.1.0

- **Rotated shapes keep the frame the file stores.** A rotated shape now draws at its stored size and position even when its cell anchor disagrees, so its caption and rotation stay inside the intended bar.

- **Pie charts keep a visible legend inside their frame.** A pie chart now shows a legend for each slice inside its panel, numbered 1, 2, and so on when the file caches no category labels.

- **Shape text keeps per-paragraph alignment and run colours.** Multi-paragraph text in a shape draws each paragraph on its own line with its own alignment and run styling instead of one flattened block.

- **Combined charts draw every plot kind they contain.** A chart that combines bars and lines now shows both series sets in one chart frame instead of dropping the later plot kind.

- **Legacy patterned shapes no longer draw as solid black blocks.** Patterned `.xls` shape fills are approximated as translucent tints so their geometry, dimensions and text stay visible.

- **Conditional rules can compare a cell with another cell.** Cell-is rules whose formula names another cell resolve that cell?s value, including references to another sheet.

- **Conditional formatting stored in the x14 extension now applies.** Rules using the extended conditional-formattings block and an inline dxf style style their cells like standard rules.

- **Colour scales using theme colours now shade their cells.** Theme-based and tinted stops on a colour scale are resolved instead of dropping the whole rule.

- **Text on a rotated shape now rotates with the shape.** Captions stay positioned over the shape fill instead of falling outside it when the shape is turned.

- **Pictures and shapes now stack in the order the file lists them.** A picture listed after a shape draws over it, and a shape listed after a picture draws over the picture.

- **Charts now draw their titles.** A stored chart title appears above the plot; a chart with an empty title element shows the `Chart Title` placeholder, and a chart that deletes or omits its title draws none.

- **Legacy `.xls` pictures no longer trigger a false skipped-shape notice.** Picture-frame OfficeArt containers are left to the picture reader instead of being counted as shapes the viewer cannot draw.

- **Legacy VML buttons with loose HTML in captions no longer block a workbook.** Unclosed HTML line breaks in a VML text box are normalized before reading, and an unreadable VML part skips its controls instead of refusing the workbook.

- **Legacy `.xls` drawings now show their vector shapes and grouped form controls.** Ellipses, lines, rectangles, freeform outlines, grouped shapes and control panels draw where the legacy workbook anchors them, with palette colours and captions.

- **Legacy VML form controls in `.xlsx` sheets draw their button face, border and label at the cell anchor.** Hidden DrawingML fallback shapes no longer draw over or beside the control.

- **Grouped spreadsheet shapes draw each shape at its own position and size.** A grouped shape in an `.xlsx` drawing no longer collapses into one large rectangle around the whole group.

- **Legacy drawings with overlong container records keep their pictures.** An `.xls` picture stored inside a truncated Escher drawing container now draws instead of silently disappearing.

- **Pattern-filled cells keep a fill.** A cell with a non-solid Excel pattern fill now draws its foreground colour, or the standard grey fallback when the file gives no colour, instead of drawing white.

- **Snip-corner shapes draw again, with their style colours.** Shapes using the `snipRoundRect` preset now render with their fill, outline, text and rotation, and shape theme colour references resolve their light/dark colours correctly.

- **Colour scales use all their stops.** Conditional colour scales with `percent` or simple `formula` thresholds now shade every cell instead of dropping stops, and `percentile` stops use spreadsheet percentile rank.

- **Custom table styles keep their fills and borders.** A workbook table that names its own table style now draws its header weight/colour, striped rows and outer/inner borders instead of a plain white table.

- **Conditional formatting draws its fill and borders.** A rule whose dxf stores a pale fill in `bgColor` and a coloured border now draws both around matching cells.

- **Workbooks with their own indexed colour palette draw the right colours.** A file that overrides legacy indexed colours in its stylesheet now uses those colours for fills, fonts and borders instead of the built-in palette.

- **Elapsed-time cells show the time they format.** Times using `[h]:mm`, `[m]:ss` or similar elapsed formats now display total elapsed time (`36:00`, `0:00`) instead of a month fragment like `:01`.

- **Merged cells keep their fill.** A merged range whose style is painted without a value now keeps its fill and borders in the viewer instead of showing white.

- **Legacy Excel pictures appear again.** A `.xls` workbook with embedded PNG or JPEG pictures now draws them over the cells they are anchored to; a picture format the browser cannot draw is counted in the existing picture notice.

- **Legacy Excel dates use the same built-in formats as modern workbooks.** A `.xls` cell with built-in date format 14 now shows its date like an `.xlsx` file (`12/10/2008` instead of `12-10-08`).

- **Legacy workbooks with a custom palette draw the colours the file defines.** A `.xls` file that stores styles before its custom palette no longer shows the default red fill and green borders in place of its own colours.

- **Large legacy workbooks are no longer cut short.** A `.xls` workbook with more than 500,000 BIFF records now reads every sheet completely instead of silently stopping partway through.

- **HTML table exports keep their AutoFilter controls.** An `.xls` that is an Excel HTML table export now reads its AutoFilter range, so the existing filter controls work on its headers.

- **Workbooks open on the active sheet they name.** A workbook that marks a visible sheet active now opens on that sheet; a file that names no sheet, or names a hidden one, still opens on its first visible sheet.

- **Wrapped cells keep their first lines when the row is short.** A wrapped value that is taller than its fixed-height row now clips the lower lines instead of hiding the first line and leaving only the last line visible.

- **Legacy Excel cell notes show again.** A `.xls` cell comment now draws its note indicator and exposes the comment text and author on hover or focus.

- **Legacy Excel sheets keep their AutoFilter controls.** A `.xls` sheet whose file defines an AutoFilter now draws filter controls on its header row and filters values from that range, like an `.xlsx` sheet.

- **Accounting formats spread across the cell.** A currency format that uses a fill token now draws its symbol at the left edge and its amount at the right edge of the cell, instead of drawing them together.

- **Charts use the workbook's colours.** Chart series now draw in the colours the chart names or in the workbook's theme accents, instead of one fixed palette.

- **Stored line breaks show in full.** A cell whose text carries a line break now draws multiple lines and grows its row even when the file does not set wrapping.

- **Workbooks with external links say so.** A workbook carrying external references now shows a notice on every sheet that the linked values are shown as stored and are not updated, instead of letting cached data look freshly calculated.

- **Turned cell labels and shape text keep their ink.** A cell whose text is turned at an angle now draws the whole label instead of clipping it at the cell edge, and shape text draws in the colour the file gives it.

- **Excel table filters work like sheet filters.** A table's own auto-filter range now draws filter controls on its header row and hides non-matching rows, including when a sheet carries more than one table.

- **A workbook whose XML uses namespace prefixes saves its edits.** Editing a cell in a workbook written with prefixed worksheet tags now writes the new value into the saved copy instead of reporting the cell as skipped.

- **Search scrolls a match on another sheet with frozen panes into view.** Moving to a search match on a sheet that freezes rows or columns no longer leaves the grid at the top: the target cell is selected, scrolled into view and highlighted as the current match, including a match on a sheet with frozen columns and a header row.

- **Search opens from a floating action bar.** The sheet bar now ends with a search button after the zoom controls. It opens and closes a rounded Mantine action bar above the tabs with the Find field, a magnifier button that runs the query from the first match, the match count, previous/next arrows and a close button. Escape, the close button or the search button closes the bar and clears the query, count and highlights; opening another workbook also closes it.

- **Find sits in its own bar under the sheet tabs.** The search field, match count and previous/next buttons moved out of the cell value row into a separate bottom panel below the tabs and zoom controls. The top row belongs to the selected cell, and Find fills the width of its own bar; searching, highlights and match stepping are unchanged.

- **The top bar keeps the Find field in reach while a value bar grows.** The cell coordinate and Find bar stay at the top of the row, and the Find input stretches to fill the space beside the value.

- **The sheet tab bar is larger.** Sheet tabs, the tab bar and the zoom controls are about 1.3 times taller and easier to read and click.

- **Auto-filter controls filter data rows by a column value.** Header cells in an auto-filter range show a filter control listing the column's distinct values; choosing one hides non-matching data rows and All restores them.

- **Cells with a list validation offer an allowed value.** Selecting a validated cell shows a list of the file's allowed values and choosing one updates the cell in memory; a blank choice appears only when the file allows it.

- **Cells with comments show a note indicator.** Hovering or focusing the indicator shows the comment's text and author; a missing or unreadable comments part leaves the sheet intact.

- **Internal links open their target sheet and cell.** Clicking a cell that links to another cell in the same workbook switches to the linked sheet, selects the target cell and scrolls it into view; links to hidden or missing sheets or cells outside the sheet stay plain text.

- **The viewer matches spreadsheet formatting for conditional text, wrapped rows and links.** Rules that compare a cell's text for equality or inequality now draw their colour; wrapped rows measure and size their text by the cell's own font so nothing is clipped; wrapped links keep their cell colour and wrap instead of being cut off.

- **The viewer can find and highlight text.** Type into the Find field to highlight every matching cell on the visible sheets, see the match count, and step through matches across sheets. Matches cover displayed values and edits, ignore hidden sheets, rows and columns, and leave host highlights in place.

- **A host can highlight cell ranges in the viewer.** Passing sheet-qualified references such as `Sheet1!A1:A2` highlights those cells on their sheet and focuses the first valid range, switching sheet and scrolling it into view; values, styles and editing stay unchanged.

- **The viewer is published as an npm component.** Host apps can install `opencell`, supply a chosen file to the viewer component, and get the grid, sheet tabs, zoom controls, selected-cell bar and notices inside their own container. The component reads the file itself, keeps edits in memory, and has no open or save controls or save operation; the demo app keeps its own header and Save a copy.

- **Legacy formula records using older BIFF opcodes keep their results.** Workbooks that store formulas under the older `0x0206` or `0x0406` records, such as WrongFormulaRecordType.xls, now show all rows.

- **ISO date cells show as dates with their number format.** A modern workbook cell written with an ISO 8601 date now keeps its date serial and draws in the cell's date format, so SimpleStrict.xlsx shows `1/1/1990`.

- **Empty cell values stay empty instead of showing zero.** A modern workbook cell that stores an empty value element no longer becomes a `0` cell, so 56702.xlsx leaves its 25 empty cells blank.

- **Boolean cells written as `true` or `false` keep their value.** Modern workbooks that spell boolean cell text as a word instead of 1/0 no longer show `true` as `FALSE`.

- **Legacy shared strings split exactly at a record boundary read without a stray leading NUL.** An `.xls` string whose header ends one record and whose text starts the continuation now skips the continuation option byte, so 47245_test.xls shows the stored text intact.

- **Legacy formula cells that return text stay read-only.** A `.xls` formula whose stored result is a string is now marked as a formula, so the editor refuses to change it like any other formula cell.

- **Embedded chart data no longer appears as legacy worksheet cells.** A `.xls` sheet reader now skips nested chart substreams, so empty sheets stay empty and chart cached values stop overwriting real cells.

- **Legacy formula results keep their stored text, boolean, error or empty-string result.** A `.xls` formula that caches text, a boolean, an error or an empty string now shows that result instead of a number decoded from the marker bytes.

- **Legacy packed numeric ranges no longer add a bogus extra cell after their last column.** A `.xls` MULRK record now writes only the cells it holds, so cells after a packed range keep their own values and no stray zero appears.

- **Text and sheet names written with OOXML hex escapes decode to their characters.** A file that writes `_x000a_` or `_x000D_` now shows the line break or carriage return instead of the literal escape, including sheet names and cached formula text.

- **Hidden sheets stay out of legacy workbooks' sheet lists.** A sheet an `.xls` file marks hidden or very hidden no longer appears as a tab.

- **Legacy workbooks whose workbook stream differs only by letter case open again.** `.xls` files storing the stream as `WORKBOOK`, `Book` or `BOOK` are found like `Workbook`.

- **Legacy workbooks whose final compound-file sector is short open again.** Files not padded to a whole final sector now read their workbook streams instead of being refused with a sector-past-end error.

- **Cells with non-A1 references keep their own positions.** A workbook that writes references like `1_1` or `2_1` now falls back to the sequential column instead of overwriting column 1, so all headers and values appear.

- **Macro-enabled workbooks with macro-sheet placeholders open again.** A workbook listing a macro sheet with no worksheet part now skips that placeholder and opens its readable sheets.

- **Workbooks whose XML parts use namespace prefixes open again.** Files with `<x:workbook>`, `<x:worksheet>` and prefixed rows, cells, rich text or relationships now read their sheets, styles, links, charts and drawings instead of appearing to have no sheets.

- **Workbooks whose relationship files use in-package `../` paths open again.** Links such as `../customXml/item1.xml` now resolve inside the package instead of being refused as pointing outside the workbook; a sheet target that truly escapes the package is still refused.

- **Legacy workbooks with a non-finite number open instead of crashing.** A date-formatted cell holding `NaN` or an infinite value now shows that stored value rather than aborting the read.

- **Vertical turned labels draw in full.** Rotated headings such as the Visual tab of `forum-mso-en4-134670.xlsx` now show the whole label inside the row instead of only a clipped fragment.

- **Workbooks with a very large shared-string table stay responsive while opening and stop when another workbook is chosen.** Reading a large shared-string part yields to the page and checks the cancel signal before and while its strings are decoded.

- **Unusual worksheet XML opens as before instead of being refused or shown empty.** A quoted `>` in a sheet-data tag's attribute no longer splits the tag, and a sheet with no matching sheet-data tag falls back to reading its rows from the parsed document.

- **Malformed workbook sheets are refused instead of opening with blank or literal cells.** A sheet with an unknown XML entity, an invalid character reference, a malformed inline string or malformed cell attributes now reports that the file is not valid XML, as it did before the streaming reader.

- **Large legacy `.xls` and Excel HTML exports open without locking the page.** Their readers now yield between records, shared strings, tables and cells, and choosing another workbook cancels a read that is still running, so a newer choice wins in every format.

- **Opening a large workbook no longer freezes the page.** While a workbook is being read, the page shows an opening message with its file name and stays responsive instead of locking up. Worksheet rows and cells are read in chunks, decompression yields between pieces, and choosing another workbook cancels the older read so the newer choice wins. `a very large workbook` now opens and the page keeps responding instead of freezing for about 53 seconds.

- **Excel HTML table exports open as sheets.** A `.xls` file that is an Excel HTML table export, like `an HTML export`, now opens as a styled sheet instead of being refused. It keeps the worksheet name from the export, cell text and links, the fills, fonts, alignment and wrapping its CSS classes and inline styles state, merged spans, row heights, column widths, hidden rows and hidden gridlines. Scripts and VML drawings are ignored. Plain text and HTML without a table are still refused with a message saying what the file appears to be.

- **Legacy sheets stop scrolling into hundreds of empty columns.** The legacy reader caps BIFF8 COLINFO at column 256 and no longer counts a whole-sheet column-format record as used columns, so file_example_XLS_10.xls ends at the default sheet canvas instead of 257 columns.

- **Legacy sheets use the default row height the file sets.** The legacy reader now reads BIFF8's DEFAULTROWHEIGHT record, so rows without their own height draw at the workbook's 17px or 20px default instead of a fixed 24px — bringing textstat-test-matrix.xls, a legacy export template, a Mac-produced legacy workbook, a private legacy workbook and lower blank rows of file_example_XLS_10.xls in line with LibreOffice.

- **Frozen panes draw on the sheet's paper white.** Frozen rows and columns no longer let the dark application chrome show through unfilled cells; the frozen header row in a private legacy workbook (and any frozen pane on an unfilled cell) now sits on white like LibreOffice.

- **Legacy .xls cells draw the borders the file sets.** The legacy reader now reads border line styles and side colours from the BIFF8 XF fields, so a private legacy workbook draws thin black cell borders instead of missing sides and red, magenta or dotted navy lines, and the textstat-test-matrix.xls matrix draws its full thin box.

- **Legacy .xls cells draw the font weight and size the file sets.** The legacy reader now keeps BIFF8's reserved font slot, so cells using the fifth font onward draw bold, sized and coloured as the file says: the bold headers in file_example_XLS_10.xls and a legacy export template, and the title, headers and labels of textstat-test-matrix.xls, now match LibreOffice.

- **Legacy .xls cells draw the backgrounds the file sets.** The legacy reader now reads a cell style's fill from the right record fields and paints the empty cells in a banded row from MULBLANK and the row's default style, so grey bands like the Filters and header rows in a legacy export template draw across the sheet like LibreOffice.

- **A protected sheet's tab shows a lock.** A sheet whose protection is on now draws a lock beside its name in neutral tab chrome instead of its tab colour, matching LibreOffice; other coloured sheets keep their filled tabs.

- **The sheet tab strip is shorter.** Sheet tabs use compact padding and smaller type, bringing the bottom tab bar down to about 28 pixels so more of the sheet fits above it, like LibreOffice's thin tab strip.

- **Sheet tabs have square corners.** The tab strip no longer rounds the upper corners of tabs, so coloured tabs sit flush side by side like LibreOffice's sheet tabs.

- **The Open workbook picker accepts legacy .xls files.** The file dialog now offers both .xlsx and .xls workbooks, so a legacy workbook can be selected directly instead of being hidden by the .xlsx filter.

- **Coloured sheet tabs fill their background.** A sheet tab with a tab colour now paints that colour as its background with a readable label while it is not selected, matching LibreOffice's tab strip; the coloured underline style moves to the selected tab only.

- **Cells without wrapping stay on one line even with a stored line break.** A cell whose value contains a newline but whose style does not ask for wrapping now draws as a single line spilling across the empty cells beside it, like LibreOffice, instead of a tall wrapped block in its column.

- **Table cells take the alignment the table sets.** A table's data and header formatting now aligns its cells as the workbook asks, so centred table numbers and text draw centred instead of hugging the left edge. Horizontal alignment across the grid now fills the cell width so right-aligned numbers and centred cells sit where they should.

- **Tables in Excel's built-in styles draw their colours.** A table that names a built-in Light, Medium or Dark style now draws its header fill, header text colour and weight, and its alternating row bands from the workbook theme's accent colours, instead of showing as a plain grid when the file carries no per-cell fill. Styles with one band and styles that alternate two lighter tones are both drawn; custom table styles keep the header formatting the file records.

- **Charts draw their panel, axes, labels and legend.** Bar, line and pie charts now sit on a white bordered panel that hides the cells behind them, with a value axis and tick labels plus horizontal gridlines on bar and line charts, the cached category labels turned under the plot, a legend with a colour sample and the series name, and a hover tooltip. The chart reader now carries the cached series names and category labels, and no longer counts a numeric category cache as values.

- **Line charts draw their series.** A line chart the workbook carries, with its cached values, now draws one coloured line per series inside its frame instead of leaving an empty box. As with the bar and pie charts there are no axes, legends or titles, and area and other kinds still stay empty.

- **Zoom controls sit at the right end of the tab bar.** A minus, the percentage in effect and a plus step through the usual spreadsheet zoom levels from 25% to 400%, starting from the zoom the file saves. Sharing the bottom strip with the tabs at the same height, divided from them by one rule, they leave the tab scroller the rest of the width and nothing floats over the last rows of the sheet.

- **The sheet tabs stay on one line and scroll.** A workbook with many sheets no longer wraps its tab strip onto a second line; the tabs sit in a horizontal scroller with arrow controls, as they do in Excel and LibreOffice.

- **The value bar behaves like a formula bar.** It is one line tall by default; the up and down arrows walk through the lines of a multi-line value while it has focus, and a chevron on the right expands it into a wrapped, scrollable box and collapses it again.

- **A sheet opens at the zoom its file saves.** Sheets saved at 80% or 120% now draw at that size, including their text, pictures, charts and shapes, as Excel and LibreOffice open them. A sheet that saves no zoom opens at 100% as before.

- **A cell with no vertical alignment sits at the bottom of its row, as a spreadsheet puts it.** It was centred, which showed on any row taller than its text.

- **A sheet that hides its gridlines draws without them.** A form drawn with its own borders and boxes instead of the grid now looks as its author meant it, keeping the borders the file sets on cells.

- **An accounting format no longer leaves an extra space after its symbol.** The fill character `* `, which stretches to the column width, drew as a space; a text renderer has no width to fill, so it now draws nothing and `$ 2,000.00` reads as LibreOffice reads it.

- **A dashed, dotted or double border draws that way.** The reader already took a border's width and colour from the file; the line style is now drawn too, so a dashed rule means what it means on paper.

- **Emphasis inside a cell draws.** A string set in more than one typeface, with a word in bold, italic, another size or another colour, now draws each run as the file states it instead of the whole cell in one font, merged cells included.

- **A built-in short date draws the way the machine writes dates.** The format a workbook stores as built-in 14 drew `01-01-23` where Excel and LibreOffice draw `1/1/2023`; it now follows the English short date.

- **A number rounds the way a spreadsheet rounds it.** A value stored as `1.1499999999999999` with one decimal showed `1.1` where Excel and LibreOffice show `1.2`; halves now round on the fifteen digit decimal value instead of on the binary one.

- **A currency format written with a backslash draws the symbol, not the backslash.** A format that escapes its symbol as `\$` showed `\` where the file means ``; it now draws the character the backslash escapes.

- **Sheet tabs show the colour the workbook gives them.** A tab painted cyan or green in Excel now carries that colour on the tab strip, so the grouping a workbook draws with its tabs is visible.

- **An Excel table draws its header and its bands.** A workbook's tables name a style instead of painting cells, so the thirteen tables in the sample workbooks drew as white blocks. A table now draws the header fill, weight, colour and rule the file names, and the alternating row bands it asks for, with a cell's own fill still winning.

- **A cropped picture shows only the part the file keeps.** A workbook can crop a picture to a rectangle of its source, and the viewer used to stretch the whole image into the frame. Now a cropped photo, logo or banner draws as the file cut it.

- **A column the file does not size takes a spreadsheet's standard width.** It was drawn half again as wide, which stretched every picture anchored across two of them. A photo two columns wide now draws 128 pixels rather than 192, so a portrait keeps its proportions.

- **A number keeps the sign its own format writes.** A negative whose format uses brackets now draws `(324,324.00)` instead of `-(324,324.00)`, a scientific format draws `2.34E+02` instead of `234.0000`, and the padding a currency format asks for shows as a space, so `$ 2,000.00` no longer sits tight against its symbol. Every right-aligned number in such a column stopped shifting by a character.

- **A turned label draws turned.** A cell that asks for its text at an angle, which is how a worksheet names a narrow column, now draws at that angle in both formats, whole rather than clipped, and its fill and borders stay square.

- **The file's theme colours draw.** A workbook that names a colour as "accent 2, lightened" or "text 1, 25% darker" now shows that colour. Almost every cell colour, fill and border written by a modern Excel uses that form, and it was being dropped, so a tinted panel came out white and a red label came out black. The numbering is the file's own, counted from the background, so text written as "text 1" is black and not the white it was drawing.

- **The sheet looks like paper.** The grid draws on white with light gridlines and light headers, so the colours a workbook was written with land where they were meant to: black text reads black, a white panel reads as a panel, and a diagram's arrows and labels are legible without any colour being adjusted. The bar, the tabs and the buttons stay dark.

- **Callouts draw their pointer.** A label that points at something on a sheet, the way a Gantt explains its dates, now draws its wedge as well as its box, so the label sits where the diagram means it to. This is the only shape kind added beyond rectangles, ellipses, lines and connectors.

- **Painted bands draw.** A cell a workbook colours or outlines and leaves empty now draws that fill and border, so the band behind a heading, the box around an empty range and the alternating shade of a report all appear.

- **Diagrams draw.** The shapes a sheet carries are drawn where the file puts them: the bars, arrows, boxes and labels of a Gantt, the panel behind a title, and the text a shape carries. A shape the product cannot draw is skipped, and the sheet says how many it skipped.

- **Columns are as wide as the file says.** A workbook counts a column's width in characters of its own default font, and the grid now converts that count with that font instead of assuming Calibri. Text that fits in Excel no longer clips, which mostly affects files written with a default font such as Verdana or Arial.

- **A picture that cannot be drawn says so.** A sheet whose picture is stored in a format a browser cannot read, such as the EMF that Office writes, or anchored in the older form Office uses for a signature line, now says how many it skipped instead of leaving an empty area with no explanation.

- **The selected cell is named and its value is readable.** A bar above the sheet shows
  the reference of the selected cell, as B3, and its whole value however narrow the
  cell is, so a clipped cell can finally be read. The sheet tabs moved to the bottom,
  where a workbook keeps them.

- **An edited workbook can be saved.** The product writes a new file, never the
  original: only the cells you changed are rewritten, and every other part of the
  workbook travels through byte for byte, so charts, pictures, macros and settings
  survive. A cell the writer cannot find is named in the interface rather than quietly
  dropped. A formula cell keeps its cached value, because nothing here recalculates.
- **Bar and pie charts are drawn.** A chart of either kind draws from the values the
  file caches beside it, so no recalculation is needed: bars scaled to the largest
  value, slices sized by their share, inside the frame the file gives the chart. Line,
  area, scatter and the rest keep their space empty rather than drawing something
  wrong, and axes, legends and titles are not drawn.
- **Conditional formatting is drawn.** A rule that compares a value, a rule that
  matches text, and a colour scale now style the cells they apply to, in both the
  fill and the font. Data bars, icon sets, formula rules and the aggregate rules
  (top ten, above average, duplicates) are not drawn and change nothing, so a sheet
  carrying them looks as it did before rather than looking wrong.
- **A linked cell becomes a link.** A cell the workbook marks as a URL now draws as a
  link and opens in a new tab without an opener or a referrer. Only `http`, `https`
  and `mailto` targets become clickable: anything else, including `javascript:` and
  `data:`, draws as plain text so the cell keeps its value and nothing clickable is
  built from it.
- **Long text runs over the empty cells beside it.** A label or heading wider than
  its column now draws across the empty cells to its right, the way Excel does, and
  stops at the first cell that holds something. Numbers and errors stay inside their
  own cell.
- **A cell draws in the font the file names.** A workbook set in Calibri, in a
  monospaced face or in a display font now draws in it rather than in the interface
  font, in both formats. When the machine does not have that font it draws in a
  plain sans-serif instead, and nothing is downloaded.
- **Pictures appear.** A workbook's pictures are drawn where the file anchors them
  and at the size it gives them, above the cells they cover, including across a
  hidden column. A picture in a format the browser cannot draw, such as the EMF
  Office writes for some charts, is skipped and the sheet still opens with its
  cells intact.
- **Hidden rows and columns stay hidden.** A row or column the workbook marks
  hidden is no longer drawn, in either format. The rows and columns that remain
  keep their own numbers and letters, so the gap a hidden row leaves is visible in
  the row header, the way Excel shows it.
- **A cell can be edited.** Click it to select it, type to replace the value,
  Enter or Tab to commit and move on, Escape to cancel. The change lives in
  memory: nothing is written back to the file and there is no save yet. A cell
  whose value comes from a formula is read only, with a message saying why,
  because the product cannot recalculate it.
- **A legacy `.xls` workbook opens.** The format Excel used before 2007 now
  arrives with its values, appearance, number formats, merged ranges, column
  widths, row heights and frozen panes, in a compound file read from scratch. The
  format is decided by the first bytes of the file, not by its extension: an HTML
  table saved as `.xls` is refused with a message saying it is an HTML table, a
  password-protected workbook is refused as encrypted, and a workbook from Excel 95
  or older says which version it is. Workbook and cell values are still never
  uploaded and never written.
- **Frozen rows and columns stay in view.** The rows and columns a workbook
  freezes no longer scroll away, so a header row and a label column stay put while
  the rest of the sheet moves. The corner where a frozen row meets a frozen column
  is fixed in both directions, and the row numbers and column letters stay aligned
  with what they label across the frozen edge. A sheet that freezes nothing scrolls
  exactly as it did.
- **A merged range draws as one cell.** A heading merged across four columns, or a
  label merged down three rows, now spans them and shows the value its first cell
  holds, instead of filling one column and leaving the rest blank. The cells inside
  the range stop drawing separately, the neighbours keep their own positions, and
  a tall merge keeps drawing while its first row is scrolled out of view.
- **A sheet looks like the workbook it came from.** Cells keep the weight,
  italic, underline, colour, background fill, borders and alignment the file gives
  them. Numbers show in the file's own format: decimals, thousands separators,
  percentages, currency, and dates and times, including workbooks that count from
  1904. Columns and rows arrive at the file's sizes, and wrapped text wraps with a
  row tall enough to hold it. A format the product does not understand shows the
  value the file stores, and a workbook whose style part cannot be read still
  opens in the default appearance rather than being refused.
- **A workbook opens.** Choose a `.xlsx` and its cells appear in a virtualized
  grid: text, numbers, booleans and errors at their own row and column, the
  visible sheets listed and switchable. A formula shows the value the file stored
  rather than the formula itself. Nothing is uploaded; the file is read in the
  tab. A file over a documented limit is refused with a message naming the limit,
  and one unreadable sheet refuses the whole workbook rather than showing part of
  it. Cells draw in a single default style for now, so a date shows the serial
  number the file holds until the appearance change lands.
- **The project starts.** The repository holds the scaffold for a spreadsheet
  component that reads Excel files itself: Vite, React 19, TypeScript, Mantine for
  the chrome, TanStack Virtual for the grid. Nothing opens a file yet.
