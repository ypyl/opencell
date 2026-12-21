# workbook-viewing Specification

## Purpose

TBD - created by archiving change open-a-workbook. Update Purpose after archive.

## Requirements

### Requirement: A workbook is opened from the user's device

The product SHALL let a user choose a workbook from their device and display the
sheet the workbook marks as active, falling back to its first visible sheet when
the file names none or names a hidden sheet. It SHALL NOT send the file, or
anything read from it, over the network.

#### Scenario: shows the active sheet a workbook names
- **WHEN** the user chooses a workbook whose file marks a visible sheet as active
- **THEN** that sheet's cells appear in the grid

#### Scenario: falls back to the first visible sheet when the active sheet is hidden
- **WHEN** a workbook's file marks a hidden sheet as active
- **THEN** the first visible sheet's cells appear in the grid

#### Scenario: shows the first sheet of a chosen workbook
- **WHEN** the user chooses a workbook with one visible sheet
- **THEN** that sheet's cells appear in the grid

#### Scenario: reports a file that is not a workbook
- **WHEN** the user chooses a file the product cannot read as a workbook
- **THEN** the product shows a message and no grid

#### Scenario: sends no part of the workbook over the network
- **WHEN** a workbook is opened
- **THEN** no network request carries its name, its bytes, or a cell value

### Requirement: Every value appears at its own row and column

The product SHALL show the value of every populated cell at the row and column
the file gives it, for text, numbers, booleans and error values. A value the file
formats SHALL show in that format, and the underlying value SHALL remain
available.

#### Scenario: shows text, numbers, booleans and errors where they belong
- **WHEN** a sheet holds each of the four value types
- **THEN** each value appears at its stored row and column with its own type

#### Scenario: shows nothing in a cell the file leaves empty
- **WHEN** a sheet has a gap between populated cells
- **THEN** the gap is empty and the cells after it keep their own positions

#### Scenario: shows a formula's stored result rather than its formula
- **WHEN** a sheet holds a cell with a formula and a stored result
- **THEN** the grid shows the stored result

### Requirement: The sheets are listed and can be switched

The product SHALL list the sheets the file marks visible, in the file's order,
and SHALL show the sheet the user selects.

#### Scenario: lists the visible sheets in the file's order
- **WHEN** a workbook holds three visible sheets
- **THEN** all three are listed in the order the file gives

#### Scenario: omits a hidden sheet from the list
- **WHEN** a workbook holds a sheet the file marks hidden
- **THEN** the hidden sheet is not listed

#### Scenario: shows the sheet the user selects
- **WHEN** the user selects another sheet
- **THEN** the grid shows that sheet's cells

### Requirement: A large sheet stays usable

The product SHALL open a sheet of one hundred thousand populated cells without
drawing every cell, and the row and column headers SHALL stay in view while the
sheet scrolls.

#### Scenario: opens a sheet of a hundred thousand cells without drawing every cell
- **WHEN** a workbook with a hundred thousand populated cells is opened
- **THEN** the number of cells in the page stays close to the number visible on screen

#### Scenario: keeps the row and column headers in view while scrolling
- **WHEN** the user scrolls a sheet away from its origin
- **THEN** the row and column headers stay visible and name the row and column at the edge

### Requirement: A file beyond the limits is refused, never shown in part

The product SHALL refuse a workbook that exceeds a documented limit, SHALL name
the limit in the message, and SHALL NOT show a partial sheet.

#### Scenario: refuses a workbook beyond a size or cell limit
- **WHEN** a workbook exceeds the size or cell limit
- **THEN** the product shows a message naming the limit and no grid

#### Scenario: refuses a part that declares an external entity
- **WHEN** a workbook part declares a document type with an external entity
- **THEN** the workbook is refused and no part of it is displayed

#### Scenario: shows no partial sheet when a part cannot be read
- **WHEN** one sheet of a multi-sheet workbook cannot be read
- **THEN** no sheet is shown and the message names the failure

### Requirement: A cell keeps the appearance the file gives it

The product SHALL draw each cell with the appearance the file assigns: the font
family, font weight, italic, underline, strikethrough, font size, text colour,
background fill, the borders the file sets and not the ones it does not,
horizontal and vertical alignment, and the angle of its text, and SHALL apply the
table's own formatting where a cell carries none of its own. When the machine does
not have the named font, the cell SHALL draw in a fallback rather than not at all.

#### Scenario: draws a bold filled cell the way the file describes it
- **WHEN** a cell carries a bold font and a solid background
- **THEN** it draws bold on that background

#### Scenario: draws only the borders the file sets
- **WHEN** a cell carries a bottom border and no other
- **THEN** it draws a bottom border and no other side

#### Scenario: keeps a cell readable when a colour cannot be resolved
- **WHEN** a cell carries a colour the product cannot resolve
- **THEN** the cell still draws, in the default colour

#### Scenario: draws a cell in the font the file names
- **WHEN** a cell names a font family
- **THEN** the cell asks for that family, with a fallback beside it

### Requirement: A number shows the way the file formats it

The product SHALL show a formatted number as the file's format describes:
decimals, thousands separators, percentages, currency, scientific notation, and
dates and times. A format the product does not understand SHALL show the value the
file stores rather than showing nothing.

#### Scenario: shows a date as a date rather than its serial number
- **WHEN** a cell holds a date and the file gives it a date format
- **THEN** the grid shows that date, not the number the file stores

#### Scenario: shows a percentage and a currency amount
- **WHEN** a cell holds a formatted percentage and another holds a currency
- **THEN** each shows with its sign and its symbol

#### Scenario: shows the stored value when the format cannot be read
- **WHEN** a cell carries a format the product does not understand
- **THEN** the grid shows the value the file stores

#### Scenario: shows a negative the way its own section writes it
- **WHEN** a format gives negative numbers a section of their own, such as brackets
- **THEN** the number draws that section, with no minus added on top of it

#### Scenario: shows a number in scientific notation
- **WHEN** a format asks for scientific notation
- **THEN** the number draws as a mantissa and an exponent

### Requirement: Columns and rows are sized by the file

The product SHALL size each column and row from the file, and SHALL use its own
default where the file states none.

#### Scenario: draws a column at the width the file gives it
- **WHEN** a column carries a width the file sets
- **THEN** the grid draws it at that width

#### Scenario: falls back to the default width for a column the file does not size
- **WHEN** a sheet holds more columns than the file sizes
- **THEN** every unsized column draws at the default width

### Requirement: Wrapped text wraps and its row grows

The product SHALL wrap a cell whose file asks for wrapping, and SHALL also wrap a
cell whose text carries a stored line break, inside the width of its column, and
SHALL draw all of the text by growing the row. A cell with wrapping off whose
text carries no stored line break SHALL keep its text on one line.

#### Scenario: wraps text inside its cell and grows the row
- **WHEN** a wrapped cell holds more text than fits on one line
- **THEN** the text continues on the next line and the row is tall enough to show it

#### Scenario: wraps text at a stored line break and grows the row
- **WHEN** a cell with wrapping off holds text with a stored line break
- **THEN** the text starts a new line at the break and the row is tall enough to show all of it

#### Scenario: cuts text that does not wrap at the cell edge
- **WHEN** an unwrapped cell holds more text than fits and the cell beside it holds a value
- **THEN** it draws on one line, cut at its own edge

### Requirement: An unreadable appearance never hides data

A workbook whose style part cannot be read SHALL still open, with every cell drawn
in the default appearance. Appearance is not data, so losing it is recoverable
where refusing the file is not.

#### Scenario: opens a workbook with no style part at all
- **WHEN** a workbook carries no style part
- **THEN** it opens and every cell draws in the default appearance

#### Scenario: opens a workbook whose style part cannot be read
- **WHEN** the style part is present but cannot be parsed
- **THEN** the workbook opens, every cell draws in the default appearance, and the values are unchanged

### Requirement: A merged range draws as one cell

The product SHALL draw a range the file merges as one cell spanning those rows
and columns, showing the value held by the first cell of the range, and SHALL NOT
draw the cells inside the range separately.

#### Scenario: draws a merged range as one cell showing its first value
- **WHEN** a sheet merges four cells and the first holds text
- **THEN** one cell spans all four and shows that text

#### Scenario: draws the cells around a merged range at their own place
- **WHEN** a sheet merges a range and holds values beside and below it
- **THEN** each of those values appears at its own row and column

#### Scenario: keeps showing a merged range while its first cell is out of view
- **WHEN** a tall merged range is scrolled so that its first row is above the window
- **THEN** the part of the merge still in the window draws with its value

### Requirement: Frozen rows and columns stay in view

The product SHALL keep the rows and columns the file freezes in view while the
rest of the sheet scrolls, SHALL keep the row numbers and column letters aligned
with the cells they label across a frozen edge, and SHALL scroll the whole sheet
when the file freezes nothing.

#### Scenario: keeps frozen rows in view while scrolling down
- **WHEN** a sheet freezes its first row and the user scrolls far down
- **THEN** the first row is still drawn

#### Scenario: keeps frozen columns in view while scrolling right
- **WHEN** a sheet freezes its first column and the user scrolls far right
- **THEN** the first column is still drawn

#### Scenario: scrolls the whole sheet when the file freezes nothing
- **WHEN** a sheet freezes no row and the user scrolls far down
- **THEN** the first row is no longer drawn

### Requirement: A legacy workbook opens like a modern one

The product SHALL open a workbook in the legacy format and show its sheets, cell
values, appearance, number formats, merged ranges, column widths, row heights and
frozen panes, as it does for the modern format. It SHALL tell the two formats
apart by reading the file rather than by trusting its extension.

#### Scenario: shows the cells of a legacy workbook
- **WHEN** a legacy workbook is opened
- **THEN** its sheets are listed and each value appears at its own row and column

#### Scenario: shows a legacy workbook's number formats
- **WHEN** a legacy cell holds a date the file formats as a date
- **THEN** the grid shows that date, not the number the file stores

#### Scenario: shows a legacy workbook's merged range and frozen rows
- **WHEN** a legacy workbook merges a range and freezes its first rows
- **THEN** the range draws as one cell and those rows stay in view while the sheet scrolls

### Requirement: An unreadable legacy workbook says why

The product SHALL refuse an encrypted legacy workbook with a message saying it is
encrypted, and SHALL refuse one older than Excel 97 with a message naming that
version.

#### Scenario: refuses an encrypted legacy workbook
- **WHEN** a legacy workbook is password protected
- **THEN** it is refused and the message says the workbook is encrypted

#### Scenario: refuses a workbook older than Excel 97
- **WHEN** a legacy workbook declares a version before Excel 97
- **THEN** it is refused and the message names the version

### Requirement: Hidden rows and columns are not drawn

The product SHALL leave out a row or a column the file marks hidden, and SHALL NOT
draw any cell inside it.

#### Scenario: keeps a hidden row out of the grid
- **WHEN** a sheet hides a row that holds values
- **THEN** none of that row's cells is drawn

#### Scenario: keeps a hidden column out of the grid
- **WHEN** a sheet hides a column that holds values
- **THEN** none of that column's cells is drawn

### Requirement: The rows and columns that remain keep their own numbers

The product SHALL draw each remaining row and column with the number or letter the
file gives it, so the gap a hidden row leaves stays visible.

#### Scenario: numbers the rows after a hidden one as the file does
- **WHEN** a sheet hides its second row
- **THEN** the rows drawn are numbered 1, 3 and 4, and the third row sits where the second would have been

### Requirement: A picture the workbook carries is drawn where the file puts it

The product SHALL draw each picture the workbook anchors to a cell at that anchor,
at the size the file gives it, above the cells it covers.

#### Scenario: draws a picture where the file anchors it
- **WHEN** a workbook anchors a picture to a cell
- **THEN** the picture is drawn over that cell

#### Scenario: draws a picture at the size the file gives it
- **WHEN** a picture spans a known number of columns and rows
- **THEN** it is drawn at the width and height those columns and rows give it

### Requirement: A picture that cannot be drawn does not damage the sheet

The product SHALL skip a picture whose format it cannot draw, SHALL draw the rest of the
sheet as if that picture were not there, and SHALL tell the user how many pictures it
skipped on a sheet so that an empty area has an explanation.

#### Scenario: skips a picture in a format the browser cannot draw
- **WHEN** a workbook carries a picture in a format the browser cannot render
- **THEN** the sheet opens with its cells and its other pictures intact

#### Scenario: says how many pictures it could not draw
- **WHEN** a sheet carries a picture the browser cannot render
- **THEN** the interface names the count rather than leaving the area unexplained

### Requirement: Long text runs over the empty cells beside it

The product SHALL draw an unwrapped text cell across the cells to its right while
they hold nothing, SHALL stop at the first cell that holds a value or at the edge of
the sheet, and SHALL keep a number or an error inside its own cell.

#### Scenario: runs a long text over the empty cells beside it
- **WHEN** a text cell holds more than its column shows and the cells to its right are empty
- **THEN** the text draws across those cells

#### Scenario: stops at the first cell that holds something
- **WHEN** the cell to the right of a long text holds a value
- **THEN** the text stops at that cell and is cut there

#### Scenario: leaves a number in its own cell
- **WHEN** a number is wider than its column and the cells to its right are empty
- **THEN** the number does not draw outside its own cell

### Requirement: A linked cell draws as a link

The product SHALL draw a cell the file marks as a link in a way that shows it can be
followed, and SHALL open the target in a new tab when it is followed.

#### Scenario: draws a linked cell as a link
- **WHEN** a cell carries an `https` target
- **THEN** it draws as a link that opens in a new tab

#### Scenario: opens the target in a new tab
- **WHEN** the user follows a link
- **THEN** the tab it opens cannot reach back through the opener

### Requirement: Only a safe scheme becomes a link

The product SHALL make a cell clickable only when its target uses `http`, `https` or
`mailto`, and SHALL draw any other target as plain text so the cell keeps its value.

#### Scenario: refuses a target with another scheme
- **WHEN** a cell carries a `javascript:` target
- **THEN** the cell draws as plain text and nothing is clickable

### Requirement: A rule that compares a value styles the cells it matches

The product SHALL apply a rule that compares a cell's value against a number, another
cell's value, or its displayed text against a text value for equality or inequality,
to the cells in the rule's range that satisfy the comparison, and SHALL leave every
other cell unchanged.

#### Scenario: styles a cell whose value is above the rule's threshold
- **WHEN** a rule marks cells greater than ten with a red fill
- **THEN** a cell holding twenty draws with that fill

#### Scenario: leaves a cell whose value does not satisfy the rule unchanged
- **WHEN** the same rule applies to a cell holding five
- **THEN** that cell draws as it would without the rule

#### Scenario: styles a cell whose text equals the rule's text
- **WHEN** a rule marks cells equal to "Use" with a green fill
- **THEN** a cell holding "Use" draws with that fill

#### Scenario: styles a cell whose text does not equal the rule's text
- **WHEN** a rule marks cells not equal to "Use" with a yellow fill
- **THEN** a cell holding "Don't Use" draws with that fill

#### Scenario: styles a cell compared with another cell
- **WHEN** a rule marks a cell equal to a referenced cell with a green fill
- **THEN** a cell whose value equals the referenced cell draws with that fill

### Requirement: A rule that matches text styles the cells it matches

The product SHALL apply a rule that matches text to the cells in its range whose text
contains, begins with or ends with the given phrase.

#### Scenario: styles a cell that contains the rule's text
- **WHEN** a rule marks cells containing "overdue" with bold text
- **THEN** a cell holding "Invoice overdue" draws bold

### Requirement: A colour scale shades a value between its ends

The product SHALL shade each value in a colour-scaled range between the scale's first
colour at the lowest value and its last colour at the highest.

#### Scenario: gives the lowest value the scale's first colour
- **WHEN** a two-colour scale runs from white to red over a range
- **THEN** the smallest value in the range draws in white

#### Scenario: gives a value between them a shade between the two
- **WHEN** a value sits halfway between the smallest and the largest
- **THEN** its fill is a colour between the scale's two ends

### Requirement: A rule the product does not understand changes nothing

The product SHALL ignore a rule it cannot read, and SHALL draw the cells in its range
exactly as it would without it.

#### Scenario: leaves a cell alone under a rule it cannot read
- **WHEN** a range carries a data bar, which this product does not draw
- **THEN** its cells draw as they would with no rule at all

### Requirement: A bar chart draws a bar for each value it holds

The product SHALL draw a bar chart from the values the file caches for it, one bar per
value, scaled so the largest value is the tallest bar, inside the frame the file gives
the chart.

#### Scenario: draws a bar for each cached value
- **WHEN** a bar chart caches three values
- **THEN** three bars are drawn, the tallest being the largest value

### Requirement: A pie chart draws a slice for each value it holds

The product SHALL draw a pie chart from the values the file caches for it, one slice
per value, each sized by its share of their total.

#### Scenario: draws a slice for each cached value
- **WHEN** a pie chart caches three values
- **THEN** three slices are drawn

### Requirement: A shape the workbook draws is drawn where the file puts it

The product SHALL draw the shape a sheet anchors to cells, at the position and size those
rows and columns give it, with the fill, line, arrowheads, text and rotation the file
sets, above the cells it covers, and in the order the file stacks shapes and pictures
with each other.

#### Scenario: draws a filled shape over the cells it covers
- **WHEN** a sheet carries a shape with a solid fill anchored over a block of cells
- **THEN** the block draws with that fill

#### Scenario: draws a shape at the size of the rows and columns it spans
- **WHEN** a shape is anchored from one cell to another
- **THEN** it is drawn at the width and height those columns and rows give it

#### Scenario: moves a shape with the cells it is anchored to
- **WHEN** the reader scrolls a sheet that carries an anchored shape
- **THEN** the shape moves with the rows and columns it is anchored to

#### Scenario: draws the text a shape carries
- **WHEN** a shape carries text of its own
- **THEN** that text is drawn inside the shape

#### Scenario: draws a shape above the cells it covers
- **WHEN** a shape and a cell occupy the same area
- **THEN** the shape is drawn over the cell

#### Scenario: draws a line with an arrowhead at the end the file names
- **WHEN** a connector carries an arrowhead at its end
- **THEN** the arrowhead is drawn at that end of the line

#### Scenario: draws a picture above an earlier shape
- **WHEN** a shape and a picture share the same area and the file lists the picture after the shape
- **THEN** the picture is drawn over the shape

#### Scenario: draws a shape above an earlier picture
- **WHEN** a shape and a picture share the same area and the file lists the shape after the picture
- **THEN** the shape is drawn over the picture

### Requirement: A shape the product cannot draw does not damage the sheet

The product SHALL skip a shape whose geometry or effect it does not draw, SHALL draw the
rest of the sheet as if that shape were not there, and SHALL tell the user how many shapes
it skipped on a sheet.

#### Scenario: skips a shape it cannot draw and draws the rest
- **WHEN** a sheet carries a shape the product does not draw
- **THEN** the sheet opens with its cells, its other shapes and its pictures intact

#### Scenario: says how many shapes it could not draw
- **WHEN** a sheet carries a shape the product does not draw
- **THEN** the interface names the count rather than leaving the area unexplained

### Requirement: A cell whose text is turned draws it at that angle

The product SHALL draw the text of a cell at the angle the file gives it, measured the way
the file measures it, and SHALL leave the cell's fill and borders unrotated.

#### Scenario: draws a turned label at the angle the file gives it
- **WHEN** a cell asks for its text to be turned a quarter turn to the left
- **THEN** the text draws at that angle and the cell's fill stays in place

#### Scenario: draws a cell with no turn flat
- **WHEN** a cell asks for no turn
- **THEN** its text draws flat, as it did before

### Requirement: A table draws its header and its bands

The product SHALL draw the header of a table an Excel table defines, with the fill, the font
weight, the font colour and the rule the file names for it, and SHALL draw the alternating
row bands a table that asks for them describes.

#### Scenario: draws a table header from the colours the file names
- **WHEN** a table names a header row style
- **THEN** the header row draws with that fill and that font

#### Scenario: draws the bands a table asks for
- **WHEN** a table asks for row stripes
- **THEN** every other data row draws with a band colour and the rest with none

### Requirement: A sheet tab shows the colour the file gives it

The product SHALL draw on a sheet's tab the colour the file assigns to that sheet, unless
the sheet is protected: a protected sheet's tab SHALL draw in neutral chrome with a lock
beside its name. It SHALL draw a tab with no colour from the file as it draws the rest of
its chrome.

#### Scenario: draws the colour the file gives a sheet tab
- **WHEN** a sheet names a tab colour
- **THEN** its tab draws that colour

#### Scenario: draws no colour for a tab the file leaves uncoloured
- **WHEN** a sheet names no tab colour
- **THEN** its tab draws with no colour of its own

#### Scenario: draws a lock on a protected sheet tab
- **WHEN** a sheet's protection is on
- **THEN** its tab draws a lock beside its name in neutral chrome instead of its tab colour

### Requirement: A cell of several runs draws each run as the file states it

The product SHALL draw a cell whose string is made of several runs with the weight, slant,
underline, strike, size and colour each run states, on top of the cell's own style, and
SHALL draw a cell of one run as a single piece of text.

#### Scenario: draws each run of a cell in the font that run states
- **WHEN** a cell's string holds one bold red run and one plain run
- **THEN** the first part draws bold and red and the second draws plain

#### Scenario: draws a plain string as one piece of text
- **WHEN** a cell's string has one run
- **THEN** it draws as it did before, in the cell's own style

### Requirement: A sheet draws gridlines only when its file shows them

The product SHALL draw the grid ruling between cells of a sheet whose view shows gridlines,
and SHALL draw a sheet whose view hides them without that ruling, leaving the borders the
file sets on its cells in place.

#### Scenario: draws a sheet with hidden gridlines without them
- **WHEN** a sheet's view hides its gridlines
- **THEN** its cells draw without the grid ruling

#### Scenario: keeps the gridlines a sheet shows
- **WHEN** a sheet's view leaves gridlines shown
- **THEN** its cells draw with the grid ruling

### Requirement: A sheet draws at the zoom its file saves

The product SHALL draw a sheet at the zoom its view saves, so that cells, text, pictures,
charts and shapes are as large as the file asks, and SHALL draw a sheet that saves no zoom
at its natural size.

#### Scenario: draws a sheet at the zoom its file saves
- **WHEN** a sheet's view saves a zoom above 100%
- **THEN** its cells and text draw that much larger

#### Scenario: draws a sheet that saves no zoom at full size
- **WHEN** a sheet's view saves no zoom
- **THEN** it draws at its natural size

### Requirement: The reader can zoom the sheet in and out

The product SHALL offer controls in the bottom right corner of the sheet to zoom out and in
and SHALL show the percentage in effect; activating one SHALL redraw the sheet at the next
level in that direction, starting from the zoom the file saves.

#### Scenario: zooms the sheet in and out from the corner controls
- **WHEN** the user presses the zoom-in control and then the zoom-out control
- **THEN** the percentage shown rises and falls, and the cells draw larger and then smaller

#### Scenario: shows the zoom percentage in effect
- **WHEN** a sheet is open
- **THEN** the corner shows the percentage the sheet is drawn at

### Requirement: A line chart draws a line for each series it holds

The product SHALL draw a line chart from the values the file caches for it, one line per
series through its values in order, scaled so the largest value reaches the top of the frame
the file gives the chart.

#### Scenario: draws a line through each cached value
- **WHEN** a line chart caches three values in one series
- **THEN** one line is drawn through three points

### Requirement: A chart of a kind the product does not draw leaves its space empty

The product SHALL leave the space of a chart it does not draw empty, and SHALL draw the
rest of the sheet as if the chart were not there.

#### Scenario: leaves an area chart's space empty
- **WHEN** a sheet holds an area chart
- **THEN** nothing is drawn there and the sheet's cells are unchanged

### Requirement: A chart draws its panel, axes, labels and legend

The product SHALL draw a chart on a white panel of its own frame that covers the cells behind
it, SHALL draw the value axis with horizontal gridlines and a tick label for each, SHALL draw
the category labels the file caches under the plot, and SHALL draw a legend with a colour
sample and the name of each series the file names.

#### Scenario: draws a chart on a panel covering the cells behind it
- **WHEN** a sheet carries a chart of a drawn kind
- **THEN** the chart's frame is filled by a bordered panel above the cells

#### Scenario: draws the value axis with gridlines and tick labels
- **WHEN** a line or bar chart caches values
- **THEN** horizontal gridlines with a tick label at each are drawn, scaled to those values

#### Scenario: draws the category labels under the plot
- **WHEN** a chart's cache carries category labels
- **THEN** one label is drawn under the plot for each category

#### Scenario: draws a legend naming each series
- **WHEN** a chart's series carry names
- **THEN** a legend item with a colour sample and that name is drawn for each series

### Requirement: A built-in table style draws its colours from the theme

The product SHALL draw a table that names a built-in table style with that
style's header fill, header text colour and weight, and its row bands, taken
from the workbook's theme colours. Where a built-in style alternates two band
tones, the product SHALL draw both. A header fill, colour or weight the table
states itself SHALL win over the style's.

#### Scenario: draws a built-in table style's header and bands
- **WHEN** a table names the built-in Medium 3 style and its cells carry no fill
- **THEN** the header draws in the style's accent fill with white bold text and alternate data rows draw the style's light band and no fill

#### Scenario: takes a built-in table style's colours from the workbook theme
- **WHEN** the workbook theme changes the accent colour the built-in style uses
- **THEN** the header and band draws follow the changed theme accent

#### Scenario: draws two lighter tones where a built-in style alternates its bands
- **WHEN** a table names the built-in Medium 9 style
- **THEN** the data rows alternate the style's two lighter band tones

#### Scenario: keeps a header fill the table states itself
- **WHEN** a table names a built-in style and also states a header fill of its own
- **THEN** the header uses that stated fill and the row bands still follow the style

### Requirement: A file that is not a workbook is refused

The product SHALL refuse a file that carries a spreadsheet extension and holds neither a
workbook nor an Excel HTML table export, and the message SHALL say what the file appears to
be.

#### Scenario: refuses a text file that is not a workbook
- **WHEN** a file carries a spreadsheet extension and holds plain text
- **THEN** it is refused with a message saying the file is not a workbook

### Requirement: An Excel HTML table export opens as a sheet

The product SHALL open an Excel HTML table export as a sheet with the worksheet name the
export records, its cell text and links, the fills, fonts and alignment its styles state,
its merged spans, its row heights and column widths, and its gridline visibility.

#### Scenario: opens an HTML table export as a sheet
- **WHEN** a file holds an Excel HTML table export
- **THEN** a sheet opens with the export's sheet name and its cell text

#### Scenario: draws the fills, fonts and links the HTML table states
- **WHEN** cells in the HTML table carry style rules and anchors
- **THEN** each cell draws its fill, font, alignment and link

#### Scenario: draws the spans and sizes the HTML table states
- **WHEN** cells carry colspan or rowspan and the table states row heights and column
  widths
- **THEN** the merged range draws and the rows and columns take those sizes

#### Scenario: hides the gridlines an HTML export hides
- **WHEN** the HTML export says gridlines are not displayed
- **THEN** the sheet draws without its own grid ruling

### Requirement: Opening a workbook keeps the page responsive

While the product reads a chosen workbook, it SHALL keep the page interactive and SHALL show
that the workbook is opening. A workbook within the product's limits SHALL open without
freezing the page, and choosing another workbook before the first finishes SHALL open the
newer choice.

#### Scenario: shows that a workbook is opening while it reads
- **WHEN** the user chooses a workbook whose read takes noticeable time
- **THEN** the page shows that the workbook is opening while it is read

#### Scenario: keeps the page interactive while a large workbook opens
- **WHEN** the user chooses a large workbook within the product's limits
- **THEN** the page stays interactive while the workbook is read and shows the active sheet, or the first visible sheet when none is named, when the read finishes

#### Scenario: opens the newer workbook when another is still opening
- **WHEN** the user chooses another workbook before the first one finishes opening
- **THEN** the newer workbook opens and the first one does not replace it

### Requirement: A host application can embed the workbook viewer

The product SHALL be usable inside a host application as a viewer that accepts a workbook
file supplied by the host. The viewer SHALL read that file itself and SHALL display the
sheet the workbook marks as active, falling back to its first visible sheet when the file
names none or names a hidden sheet. The viewer SHALL show its opening state, error
messages and notices, the selected-cell name and value bar, the grid, and the bottom bar
with sheet tabs and zoom controls.

#### Scenario: shows the active sheet of a file supplied by the host
- **WHEN** a host supplies a workbook file whose file marks a visible sheet as active
- **THEN** that sheet's cells appear in the grid

#### Scenario: shows the first sheet of a file supplied by the host
- **WHEN** a host supplies a workbook file with one visible sheet
- **THEN** the first visible sheet's cells appear in the grid

#### Scenario: shows the sheet tabs and zoom controls inside the embedded viewer
- **WHEN** a host supplies a workbook file to the embedded viewer
- **THEN** the bottom bar shows the sheet tabs and the zoom controls

#### Scenario: shows an error inside the embedded viewer when the supplied file cannot be read
- **WHEN** the host supplies a file that is not a workbook
- **THEN** the viewer shows its error message and no grid

#### Scenario: shows that the supplied file is opening while it is read
- **WHEN** the host supplies a workbook whose read takes noticeable time
- **THEN** the viewer shows that the file is opening while it is read

### Requirement: The embedded viewer follows the file its host supplies

The embedded viewer SHALL reset to the file its host supplies when that file changes or is
removed, SHALL ignore a read whose file has been replaced, and SHALL show an empty state
while no file is supplied.

#### Scenario: opens the newer file when the host supplies another before the first is read
- **WHEN** the host supplies another file before the first file finishes opening
- **THEN** the newer file opens and the first one does not replace it

#### Scenario: shows the empty state when the host supplies no file
- **WHEN** the host supplies no file to the embedded viewer
- **THEN** the viewer shows its empty state and no grid

#### Scenario: resets edits and zoom when the host supplies another file
- **WHEN** the host supplies a second file after an edit and a zoom change in the first
- **THEN** the viewer shows the second file's active sheet, or its first visible sheet when it names none, at its own zoom with no edit carried over

### Requirement: The embedded viewer carries no open or save controls

The embedded viewer SHALL NOT contain a control to choose a file or save a workbook, SHALL
NOT expose a save operation, and SHALL keep cell edits in memory only.

#### Scenario: draws no open or save controls in the embedded viewer
- **WHEN** the host supplies a workbook to the embedded viewer
- **THEN** no control for choosing or saving a file is drawn

#### Scenario: keeps a cell edit in memory without a save control
- **WHEN** the user edits a cell in the embedded viewer
- **THEN** the cell shows the new value and no save control appears

### Requirement: The embedded viewer carries its own appearance

The embedded viewer SHALL draw its appearance and its charts when the host supplies no
theme, and SHALL use the host's theme when the host supplies one.

#### Scenario: draws the viewer and its charts without a surrounding theme provider
- **WHEN** the host renders the embedded viewer in a plain React tree with no theme provider
- **THEN** the viewer draws its grid and its chart

### Requirement: The viewer is available as an installable package with its styles

The product SHALL be installable as a package that provides the viewer component, its type
declarations and the styles the viewer needs, and SHALL NOT export a save operation.

#### Scenario: provides the viewer and its styles from the package
- **WHEN** the package entry and its style entry are inspected
- **THEN** the package provides the viewer component, its declarations and its stylesheet

#### Scenario: exposes no save operation from the package
- **WHEN** the package entry is imported
- **THEN** it exports no function or method that saves a workbook

### Requirement: A host can highlight sheet-qualified cell ranges

The viewer SHALL accept an optional list of sheet-qualified A1 cell or range references from
its host. The viewer SHALL visibly highlight every cell in each valid range on that range's
sheet, SHALL show each highlight only on the sheet it names, SHALL leave cell values, styles
and editability unchanged, and SHALL clear the highlights when the list is missing or empty.

#### Scenario: highlights the cells of a sheet-qualified range
- **WHEN** the host supplies `Sheet1!A1:A2` and the cell holds a value
- **THEN** both cells of that range draw with the highlight

#### Scenario: highlights ranges on different sheets on their own sheets
- **WHEN** the host supplies ranges naming two different visible sheets
- **THEN** each sheet draws only the cells highlighted for that sheet

#### Scenario: accepts a quoted sheet name with a space
- **WHEN** the host supplies `'My Sheet'!B3:B6` for a sheet named `My Sheet`
- **THEN** the cells in that range draw with the highlight

#### Scenario: clears the highlights when the range list is empty
- **WHEN** the host replaces a highlighted list with an empty list
- **THEN** no cell remains highlighted

#### Scenario: keeps a highlighted cell editable
- **WHEN** the user edits a highlighted cell
- **THEN** the cell accepts the edit and keeps its highlight

### Requirement: Invalid highlight references are ignored

The viewer SHALL ignore a reference with no sheet qualifier, a malformed cell reference, or
a sheet the workbook does not show, and SHALL clip a valid range to the sheet's used bounds.

#### Scenario: ignores a range that names no sheet
- **WHEN** the host supplies `A1:A2` without a sheet qualifier
- **THEN** no cell is highlighted and the grid keeps working

#### Scenario: ignores a range that names a sheet the workbook does not show
- **WHEN** the host supplies a range for a missing or hidden sheet
- **THEN** no cell is highlighted

### Requirement: The viewer focuses the first highlighted range

When the host supplies a range list, or a workbook finishes loading while a list is supplied,
the viewer SHALL focus the first valid range in the list: it SHALL switch to that range's
sheet, SHALL make the range's top-left cell the selected cell, and SHALL scroll the first
range into view. Supplying the same range list contents again SHALL NOT move the focus again,
and clearing the list SHALL NOT move the selection.

#### Scenario: switches to the first range's sheet and selects its top-left cell
- **WHEN** the host supplies `Second!B3:B6` while the first sheet is showing
- **THEN** the viewer selects the `Second` tab and names `B3` as the selected cell

#### Scenario: scrolls the first highlighted range into view
- **WHEN** the host supplies a range far below and to the right of the visible area
- **THEN** the grid scrolls so the range's top-left cell is in view

#### Scenario: focuses the first range again only when the range list changes
- **WHEN** the same range list contents are supplied again after the user selects another cell
- **THEN** the selection stays on the cell the user chose

#### Scenario: does not move the selection when the range list is cleared
- **WHEN** the host clears a range list after the user selected another cell
- **THEN** the selected cell stays where it was and the highlights disappear

### Requirement: Highlights belong to their sheets when tabs switch

The viewer SHALL show a sheet's highlights only while that sheet is displayed, and switching
tabs SHALL NOT move the selected cell by itself.

#### Scenario: shows highlights only on their own sheet when the user switches tabs
- **WHEN** the host highlights `First!A1` and the user switches to the `Second` tab
- **THEN** the `Second` sheet draws no highlight and the selection is unchanged by the switch; switching back shows the highlight again

### Requirement: Search finds cells by their displayed text

The product SHALL let a user enter a search query in the viewer and SHALL find
every cell on the visible sheets whose displayed text contains the query,
ignoring case. It SHALL search the values from the file and edits made in the
viewer, SHALL match a formula cell by its displayed result rather than its
formula, and SHALL leave hidden sheets, hidden rows and hidden columns out of
the results.

#### Scenario: finds every cell whose text contains the query
- **WHEN** the user enters a query that appears inside the text of several cells
- **THEN** every one of those cells is found

#### Scenario: ignores the case of the query and the cell
- **WHEN** the user enters a query in different letter case from the cell's text
- **THEN** the cell is still found

#### Scenario: finds a cell by the number or date it displays
- **WHEN** the user enters a query that appears in the formatted text of a number or date cell
- **THEN** that cell is found

#### Scenario: finds an edited cell by its new value
- **WHEN** the user edits a cell and then searches for text in the new value
- **THEN** the edited cell is found

#### Scenario: finds a formula cell by its displayed result
- **WHEN** the user searches for text shown as a formula cell's stored result
- **THEN** the formula cell is found, and searching for the formula text does not find it

#### Scenario: leaves hidden sheets rows and columns out of the matches
- **WHEN** matching text sits on a hidden sheet or in a hidden row or column
- **THEN** those cells are not found

### Requirement: Search highlights its matches

The product SHALL highlight every match on the active sheet and SHALL mark the
current match differently from the other matches. It SHALL show the active
sheet's matches when the user switches sheets, and host-specified highlights
SHALL stay drawn alongside search highlights.

#### Scenario: highlights every match on the active sheet
- **WHEN** the query matches several cells on the active sheet
- **THEN** every matching cell is highlighted

#### Scenario: marks the current match differently from the other matches
- **WHEN** the query matches several cells and one is current
- **THEN** the current match is marked differently from the other matches

#### Scenario: shows the active sheet's matches after switching sheets
- **WHEN** matches exist on two sheets and the user switches to the second sheet
- **THEN** only the second sheet's matches are highlighted

#### Scenario: keeps host highlights while a search is active
- **WHEN** the host highlights cells and the user searches for something else
- **THEN** the host-highlighted cells stay highlighted while the search matches are also highlighted

### Requirement: Search navigates its matches

The product SHALL make the first match current as soon as a query matches,
SHALL show which match is current and how many matches exist, and SHALL step to
the next or previous match, wrapping at the ends. It SHALL select each current
match and bring it into view, switching to its sheet when the match lives on
another sheet, and SHALL report when a query matches no cell.

#### Scenario: starts at the first match and shows its position
- **WHEN** the user enters a query that matches several cells across sheets
- **THEN** the first match is current, selected and reported as the first of the total

#### Scenario: moves to the next and previous matches
- **WHEN** the user moves to the next match and then to the previous one
- **THEN** the current match moves forward and then back to where it started

#### Scenario: wraps from the last match to the first
- **WHEN** the last match is current and the user moves to the next match
- **THEN** the first match becomes current

#### Scenario: switches sheets to reveal a match on another sheet
- **WHEN** the next match lives on another sheet
- **THEN** the viewer switches to that sheet and makes the match current there

#### Scenario: scrolls the current match into view
- **WHEN** the current match is a cell outside the visible part of the sheet
- **THEN** the sheet scrolls until that cell is in view

#### Scenario: reports a query that matches no cell
- **WHEN** the user enters a query that matches no cell
- **THEN** the viewer reports that there are no matches and highlights nothing

### Requirement: Search ends cleanly

The product SHALL clear search highlights, the match count and the current
match when the user clears the query or opens another workbook, and SHALL
restore host highlights unchanged when search highlights go away.

#### Scenario: clears the search highlights when the query is cleared
- **WHEN** the user clears the query after seeing matches
- **THEN** search highlights, the current match and the count are gone

#### Scenario: clears the search when another workbook is opened
- **WHEN** a search is active and the user opens another workbook
- **THEN** the query is cleared and no matches remain

#### Scenario: restores host highlights when the search is cleared
- **WHEN** host highlights were present during a search and the user clears the query
- **THEN** only the host highlights remain

### Requirement: An internal link opens the sheet and cell it names

The product SHALL draw a cell whose hyperlink points to a cell in the same
workbook as a link, and when followed SHALL switch to the named visible sheet,
select the named cell and bring it into view. It SHALL accept a quoted sheet
name in the target and SHALL draw a link that names an unknown or hidden
sheet, or a cell outside the sheet, as plain text.

#### Scenario: follows a link to another sheet
- **WHEN** a cell carries an internal link to a cell on another visible sheet
- **THEN** following it switches to that sheet, selects that cell and brings it into view

#### Scenario: follows a link on the same sheet
- **WHEN** a cell carries an internal link to another cell on the same sheet
- **THEN** following it selects that cell and brings it into view without leaving the sheet

#### Scenario: accepts a quoted sheet name in an internal link
- **WHEN** an internal link names a sheet with spaces using a quoted name
- **THEN** following it opens that sheet's cell

#### Scenario: leaves a link to an unknown or hidden sheet as plain text
- **WHEN** an internal link names a sheet that does not exist or is hidden
- **THEN** the cell draws as plain text and following it changes nothing

#### Scenario: leaves a link to a cell outside the sheet as plain text
- **WHEN** an internal link names a row or column beyond the sheet's grid
- **THEN** the cell draws as plain text

### Requirement: A cell with a comment shows it

The product SHALL mark a cell that carries a comment with a visible indicator
and SHALL make the comment's text, and its author when the file names one,
available when the user points at or focuses the indicator. A cell with no
comment SHALL draw unchanged.

#### Scenario: marks a cell that carries a comment
- **WHEN** a sheet cell carries a comment
- **THEN** that cell draws a note indicator while its value and style stay unchanged

#### Scenario: shows the comment text and author on the indicator
- **WHEN** the user points at or focuses a note indicator
- **THEN** the note's text and named author are shown

#### Scenario: opens a sheet whose comments part cannot be read
- **WHEN** a sheet's comments part is malformed or missing
- **THEN** the sheet still opens with its cells intact

### Requirement: A cell with a list validation can be set to an allowed value

The product SHALL let a user choose from the list of allowed values a file
gives for the selected cell and SHALL apply the chosen value to that cell. A
cell outside the validation's range, or a cell without a list validation, SHALL
NOT show the list control. The list SHALL offer a blank choice only when the
file allows a blank.

#### Scenario: chooses one of the allowed values
- **WHEN** the selected cell carries a list validation
- **THEN** the viewer offers its allowed values and choosing one replaces the cell's value

#### Scenario: keeps a list matched to its range
- **WHEN** a list validation applies to several cells
- **THEN** each cell in the range offers the list and a cell outside the range does not

#### Scenario: offers a blank only when the file allows it
- **WHEN** one list validation allows a blank and another does not
- **THEN** only the first offers a blank choice

### Requirement: An auto-filter lets the user hide rows by a column value

The product SHALL mark each header cell of a sheet's auto-filter range with a
filter control. The control SHALL list the distinct values in that column's
data rows, choosing a value SHALL hide the data rows whose cell in that column
does not equal the choice, and choosing All SHALL restore every row. Rows
outside the range and the header row SHALL stay visible.

#### Scenario: marks the headers an auto-filter covers
- **WHEN** a sheet defines an auto-filter over a header row and data rows
- **THEN** each header cell in the range draws a filter control

#### Scenario: hides rows that do not match the chosen value
- **WHEN** the user chooses a value from a column's filter control
- **THEN** only data rows holding that value in that column stay visible

#### Scenario: restores every row when the filter is cleared
- **WHEN** the user chooses All after filtering a column
- **THEN** every data row is visible again

#### Scenario: leaves a sheet without an auto-filter unchanged
- **WHEN** a sheet defines no auto-filter
- **THEN** no filter control is drawn and every row draws as before

### Requirement: Search opens from a floating action bar

The product SHALL keep search controls out of the cell and sheet bars until a search button
beside the zoom controls toggles a floating search bar. The bar SHALL contain a query field,
a magnifier button that runs the query from its first match, previous and next match buttons,
the match count and a close control.

#### Scenario: hides the search controls until the search button opens them
- **WHEN** a workbook is open and the user has not pressed the search button
- **THEN** no search query field, match count or match arrows are shown

#### Scenario: opens the search bar from the button beside the zoom controls
- **WHEN** the user presses the search button beside the zoom controls
- **THEN** a floating search bar opens with the query field, magnifier button, previous and next match buttons and close control

#### Scenario: runs the query from the magnifier button
- **WHEN** a query has matches and the user has moved to a later match, then presses the magnifier button
- **THEN** the first match becomes current and the count reports the first match

### Requirement: Closing the search bar clears the search

The product SHALL clear the query, current match, count and highlights when the search bar
is closed by its toggle button, close control or Escape, and SHALL close and clear it when
another workbook opens.

#### Scenario: closes the search bar and clears its search
- **WHEN** a search is active and the user closes the search bar with the search button, close control or Escape
- **THEN** the bar disappears and the query, current match, count and highlights are gone

#### Scenario: closes and clears the search bar when another workbook opens
- **WHEN** the search bar is open with a query and the user opens another workbook
- **THEN** the search bar closes and the query, count and highlights are gone

### Requirement: A workbook with external links says they are not updated

The product SHALL tell the user when a workbook carries external links, and SHALL
say that the linked values are shown as stored rather than updated.

#### Scenario: tells the user when a workbook carries external links
- **WHEN** a workbook carries external references
- **THEN** the viewer shows a notice that external links are not updated

#### Scenario: keeps the notice on every sheet
- **WHEN** the user switches sheets in a workbook with external references
- **THEN** the external-link notice remains shown

#### Scenario: shows no external-link notice without external references
- **WHEN** a workbook carries no external references
- **THEN** the viewer shows no external-link notice

### Requirement: A chart draws the title text the file stores

The product SHALL draw a chart title above the chart's plotted data when the chart
part stores title text.

#### Scenario: draws the title text the file stores
- **WHEN** a chart part stores the title text "Quarterly Sales"
- **THEN** "Quarterly Sales" is drawn as the chart's title above the plot

### Requirement: A chart with an empty title draws the fallback title

The product SHALL draw the title `Chart Title` when a chart declares a title element
that carries no title text.

#### Scenario: draws the fallback title when the title element is empty
- **WHEN** a chart declares a title element with formatting but no title text
- **THEN** `Chart Title` is drawn as the chart's title above the plot

### Requirement: A chart without a title draws none

The product SHALL draw no title when the chart deletes its title or carries no title
element.

#### Scenario: draws no title when the chart deletes its title
- **WHEN** a chart marks its title as deleted
- **THEN** no title is drawn for that chart

#### Scenario: draws no title when the chart has no title element
- **WHEN** a chart part carries no title element
- **THEN** no title is drawn for that chart

### Requirement: A chart that combines plot kinds draws each kind

The product SHALL draw every plot kind a chart combines, so a bar-and-line chart
draws its bars and its lines in the same chart frame.

#### Scenario: draws bars and lines in a combined chart
- **WHEN** a chart combines a bar plot with a line plot
- **THEN** its frame draws a bar for each bar value and a line through each line value

### Requirement: A shape's paragraphs keep their own alignment and run style

The product SHALL draw each paragraph of a shape's text with the alignment and font
colour the paragraph and its runs state, and SHALL draw multiple paragraphs on
separate lines inside the shape.

#### Scenario: draws a shape's paragraphs with their own alignment and colour
- **WHEN** a shape carries three paragraphs with left, centre and right alignment and red, green and blue runs
- **THEN** each paragraph draws on its own line at its alignment and colour inside the shape
