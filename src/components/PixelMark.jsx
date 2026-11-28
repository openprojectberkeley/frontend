/*
 * The Open Project mark as pixel art, as logo-pixel.svg draws it - LogoMark's
 * disc, bar and arc on an 18x21 grid over its 896x1024 frame, a cell filled
 * where a shape covers half of it - but with each shape on its own layer, the
 * way LogoMark has them. That is what lets the pixel copy drift and lean with
 * the vector one shape by shape: given the same classes, the same frame and the
 * same data-part wrappers, the two stay in register wherever the shapes go.
 *
 * Each cell is [column, row, run length, colour], runs along a row. Generated
 * from the same geometry as LogoMark; redraw it if that is ever redrawn.
 */
const DISC = [
  [4, 0, 1, '#6e29c2'],
  [5, 0, 1, '#6e27c2'],
  [6, 0, 1, '#6e26c2'],
  [7, 0, 1, '#6e27c2'],
  [8, 0, 1, '#6e29c2'],
  [2, 1, 1, '#6d37c2'],
  [3, 1, 7, '#6d35c2'],
  [10, 1, 1, '#6d37c2'],
  [1, 2, 1, '#6d45c2'],
  [2, 2, 9, '#6d44c2'],
  [11, 2, 1, '#6d45c2'],
  [1, 3, 11, '#6c52c2'],
  [0, 4, 1, '#6c62c2'],
  [1, 4, 11, '#6c61c2'],
  [12, 4, 1, '#6c62c2'],
  [0, 5, 13, '#6c70c2'],
  [0, 6, 13, '#6b7ec2'],
  [0, 7, 13, '#6b8dc3'],
  [0, 8, 1, '#6a9bc3'],
  [1, 8, 11, '#6a9cc3'],
  [12, 8, 1, '#6a9bc3'],
  [1, 9, 11, '#6aaac3'],
  [1, 10, 1, '#69b8c3'],
  [2, 10, 9, '#69b9c3'],
  [11, 10, 1, '#69b8c3'],
  [2, 11, 1, '#69c7c3'],
  [3, 11, 7, '#69c8c3'],
  [10, 11, 1, '#69c7c3'],
  [3, 12, 1, '#68d3c3'],
  [4, 12, 5, '#68d6c3'],
  [9, 12, 1, '#68d3c3'],
];

const BAR = [
  [5, 10, 3, '#f4d95e'],
  [5, 11, 3, '#e9da60'],
  [5, 12, 3, '#dcdb63'],
  [5, 13, 3, '#cfdd65'],
  [5, 14, 3, '#c2df68'],
  [5, 15, 3, '#b5e06a'],
  [5, 16, 3, '#a8e26d'],
  [5, 17, 3, '#9be36f'],
  [5, 18, 3, '#8ee572'],
  [5, 19, 3, '#81e774'],
  [5, 20, 3, '#74e877'],
];

const ARC = [
  [9, 6, 1, '#ee5a8b'],
  [10, 6, 1, '#ed5694'],
  [11, 6, 1, '#eb519e'],
  [12, 6, 2, '#eb50a1'],
  [8, 7, 1, '#f16473'],
  [9, 7, 1, '#f0617b'],
  [10, 7, 1, '#ef5d84'],
  [11, 7, 1, '#ee598e'],
  [12, 7, 1, '#ec5497'],
  [13, 7, 3, '#eb50a1'],
  [9, 8, 1, '#f2676e'],
  [13, 8, 1, '#ed5791'],
  [14, 8, 1, '#ec539a'],
  [15, 8, 1, '#eb50a1'],
  [14, 9, 1, '#ee5a8b'],
  [15, 9, 1, '#ed5693'],
  [16, 9, 1, '#ec529c'],
  [14, 10, 1, '#f0607d'],
  [15, 10, 1, '#ef5d83'],
  [16, 10, 1, '#ee598d'],
  [15, 11, 1, '#f16473'],
  [16, 11, 1, '#f0607d'],
  [15, 12, 1, '#f36c63'],
  [16, 12, 1, '#f2676c'],
  [14, 13, 1, '#f77749'],
  [15, 13, 1, '#f67352'],
  [16, 13, 1, '#f46e5c'],
  [14, 14, 1, '#f97e39'],
  [15, 14, 1, '#f87a42'],
  [16, 14, 1, '#f7764b'],
  [12, 15, 1, '#fe8e14'],
  [13, 15, 1, '#fd8a1f'],
  [14, 15, 1, '#fb8528'],
  [15, 15, 1, '#fa8132'],
  [12, 16, 1, '#ff910e'],
  [13, 16, 1, '#ff910f'],
  [14, 16, 1, '#fe8c18'],
  [13, 17, 1, '#ff910e'],
];

const COLUMNS = 18;
const ROWS = 21;

/* A shape's cells, drawn in grid units and stretched to the 896x1024 frame, so
   the classes outside work in LogoMark's units. */
function Cells({ cells }) {
  return (
    <g transform={`scale(${896 / COLUMNS} ${1024 / ROWS})`}>
      {cells.map(([column, row, run, fill]) => (
        <rect key={`${column}-${row}`} x={column} y={row} width={run} height={1} fill={fill} />
      ))}
    </g>
  );
}

export default function PixelMark({ className, discClassName, barClassName, arcClassName }) {
  return (
    <svg
      className={className}
      viewBox="0 0 896 1024"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g data-part="disc">
        <g className={discClassName}>
          <Cells cells={DISC} />
        </g>
      </g>
      <g data-part="bar">
        <g className={barClassName}>
          <Cells cells={BAR} />
        </g>
      </g>
      <g data-part="arc">
        <g className={arcClassName}>
          <Cells cells={ARC} />
        </g>
      </g>
    </svg>
  );
}
